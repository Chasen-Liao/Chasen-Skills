import fs from "node:fs";
import net from "node:net";
import os from "node:os";
import path from "node:path";
import { spawn } from "node:child_process";
import { pathToFileURL } from "node:url";
import { findBrowser } from "./browser.mjs";

function getFreePort() {
  return new Promise((resolve, reject) => {
    const server = net.createServer();
    server.listen(0, "127.0.0.1", () => {
      const addr = server.address();
      server.close(() => resolve(addr.port));
    });
    server.on("error", reject);
  });
}

async function waitForWsUrl(port, timeoutMs = 10000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(`http://127.0.0.1:${port}/json/list`);
      if (res.ok) {
        const targets = await res.json();
        const page = targets.find((t) => t.type === "page" && t.webSocketDebuggerUrl);
        if (page) return page.webSocketDebuggerUrl;
      }
    } catch {
      // retry until Chrome finishes booting
    }
    await new Promise((r) => setTimeout(r, 120));
  }
  throw new Error("Timed out waiting for headless Chrome DevTools endpoint");
}

function createCdpClient(wsUrl) {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(wsUrl);
    let nextId = 1;
    const pending = new Map();
    const listeners = new Map();

    ws.addEventListener("open", () => {
      resolve({
        send(method, params = {}) {
          const id = nextId++;
          return new Promise((res, rej) => {
            pending.set(id, { res, rej });
            ws.send(JSON.stringify({ id, method, params }));
          });
        },
        once(eventName, timeoutMs = 8000) {
          return new Promise((res, rej) => {
            const timer = setTimeout(() => {
              listeners.delete(eventName);
              rej(new Error(`Timeout waiting for CDP event ${eventName}`));
            }, timeoutMs);
            listeners.set(eventName, (params) => {
              clearTimeout(timer);
              res(params);
            });
          });
        },
        close() {
          ws.close();
        },
      });
    });

    ws.addEventListener("message", (event) => {
      const msg = JSON.parse(String(event.data));
      if (msg.id && pending.has(msg.id)) {
        const { res, rej } = pending.get(msg.id);
        pending.delete(msg.id);
        if (msg.error) rej(new Error(msg.error.message));
        else res(msg.result);
      } else if (msg.method && listeners.has(msg.method)) {
        const fn = listeners.get(msg.method);
        listeners.delete(msg.method);
        fn(msg.params);
      }
    });

    ws.addEventListener("error", reject);
  });
}

const QA_PROBE_JS = `(() => {
  const errors = [];
  const warnings = [];
  const card = document.querySelector(".card");
  if (!card) {
    return { kind: document.querySelector("[data-kind]")?.dataset.kind || "cover", errors, warnings };
  }

  // 1. Container overflow check
  if (card.scrollHeight > card.clientHeight + 1) {
    errors.push(\`Vertical overflow: scrollHeight=\${card.scrollHeight} > clientHeight=\${card.clientHeight}\`);
  }
  if (card.scrollWidth > card.clientWidth + 1) {
    errors.push(\`Horizontal overflow: scrollWidth=\${card.scrollWidth} > clientWidth=\${card.clientWidth}\`);
  }

  // 2. Bottom breathing space check (in unscaled card coordinate space)
  const cardRect = card.getBoundingClientRect();
  const scale = cardRect.height / card.clientHeight || 1;
  const lastEl = card.lastElementChild;
  if (lastEl) {
    const gap = (cardRect.bottom - lastEl.getBoundingClientRect().bottom) / scale;
    if (gap < 28) {
      errors.push(\`Bottom margin too tight: \${gap.toFixed(1)}px (< 28px)\`);
    } else if (gap < 48) {
      warnings.push(\`Compact bottom margin: \${gap.toFixed(1)}px (< 48px)\`);
    } else if (gap > 110) {
      warnings.push(\`Large empty bottom gap: \${gap.toFixed(1)}px (> 110px)\`);
    }
  }

  // 3. SVG text clipping against viewBox
  const svg = card.querySelector("svg");
  if (svg && svg.viewBox && svg.viewBox.baseVal && svg.viewBox.baseVal.width > 0) {
    const vb = svg.viewBox.baseVal;
    for (const txt of svg.querySelectorAll("text")) {
      const bb = txt.getBBox();
      if (bb.width === 0 && bb.height === 0) continue;
      if (
        bb.x < vb.x - 3 ||
        bb.y < vb.y - 3 ||
        bb.x + bb.width > vb.x + vb.width + 3 ||
        bb.y + bb.height > vb.y + vb.height + 3
      ) {
        errors.push(\`SVG text "\${txt.textContent.trim()}" clips viewBox (\${Math.round(bb.x)},\${Math.round(bb.y)} \${Math.round(bb.width)}x\${Math.round(bb.height)} vs \${vb.width}x\${vb.height})\`);
      }
    }
  }

  // 4. Orphan trailing line check (1-2 chars dangling on last wrapped line)
  function trailingLineChars(el) {
    const text = el.textContent || "";
    const trimmed = text.trim();
    if (trimmed.length < 10) return null;
    const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    let lastNode = null;
    while (walker.nextNode()) {
      if (walker.currentNode.nodeValue.trim().length > 0) lastNode = walker.currentNode;
    }
    if (!lastNode) return null;
    const val = lastNode.nodeValue;
    const fullRange = document.createRange();
    fullRange.selectNodeContents(el);
    const fullLines = new Set([...fullRange.getClientRects()].map((r) => Math.round(r.top / 4)));
    if (fullLines.size < 2) return null;

    let endTop = null;
    let count = 0;
    for (let i = val.length - 1; i >= 0; i--) {
      if (/\\s/.test(val[i])) continue;
      const r = document.createRange();
      r.setStart(lastNode, i);
      r.setEnd(lastNode, i + 1);
      const rects = r.getClientRects();
      if (!rects.length) continue;
      const top = Math.round(rects[0].top / 4);
      if (endTop === null) {
        endTop = top;
        count = 1;
      } else if (Math.abs(top - endTop) <= 1) {
        count++;
      } else {
        break;
      }
    }
    return count;
  }

  for (const el of card.querySelectorAll("li, .takeaway, .note")) {
    const tail = trailingLineChars(el);
    if (tail !== null && tail <= 2) {
      const sample = el.textContent.trim().slice(-10);
      warnings.push(\`Possible orphan line (\${tail} chars) at "...\${sample}"\`);
    }
  }

  return { kind: "card", errors, warnings };
})()`;

export async function runQaCheck(htmlFiles) {
  const browserBin = findBrowser();
  const port = await getFreePort();
  const profileDir = fs.mkdtempSync(path.join(os.tmpdir(), "explainer-qa-"));
  const proc = spawn(
    browserBin,
    [
      "--headless=new",
      "--disable-gpu",
      "--hide-scrollbars",
      `--user-data-dir=${profileDir}`,
      `--remote-debugging-port=${port}`,
      "--window-size=819,1024",
      "about:blank",
    ],
    { stdio: "ignore" }
  );

  let client = null;
  const results = [];

  try {
    const wsUrl = await waitForWsUrl(port);
    client = await createCdpClient(wsUrl);
    await client.send("Page.enable");
    await client.send("Runtime.enable");

    for (const file of htmlFiles) {
      const loaded = client.once("Page.loadEventFired");
      await client.send("Page.navigate", { url: pathToFileURL(path.resolve(file)).href });
      await loaded;
      await client.send("Runtime.evaluate", {
        expression: "document.fonts.ready",
        awaitPromise: true,
      });
      const evalRes = await client.send("Runtime.evaluate", {
        expression: QA_PROBE_JS,
        returnByValue: true,
      });
      const value = evalRes.result?.value ?? { errors: ["QA probe returned empty"], warnings: [] };
      results.push({ file: path.basename(file), ...value });
    }
  } finally {
    if (client) {
      try { client.close(); } catch {}
    }
    if (proc.exitCode === null) {
      const exited = new Promise((r) => proc.once("exit", r));
      try { proc.kill("SIGTERM"); } catch {}
      await Promise.race([exited, new Promise((r) => setTimeout(r, 1500))]);
    }
    try {
      fs.rmSync(profileDir, { recursive: true, force: true, maxRetries: 3, retryDelay: 120 });
    } catch {
      // ignore temp cleanup race after Chrome exits
    }
  }

  const totalErrors = results.reduce((acc, r) => acc + r.errors.length, 0);
  const totalWarnings = results.reduce((acc, r) => acc + r.warnings.length, 0);
  return { results, totalErrors, totalWarnings };
}

async function main() {
  const targetDir = process.argv[2];
  if (!targetDir) {
    console.error("Usage: node scripts/qa_check.mjs <html-directory>");
    process.exit(1);
  }
  const absDir = path.resolve(targetDir);
  const files = fs
    .readdirSync(absDir)
    .filter((f) => f.endsWith(".html"))
    .sort()
    .map((f) => path.join(absDir, f));

  if (files.length === 0) {
    console.error(`No .html files found in ${absDir}`);
    process.exit(1);
  }

  const { results, totalErrors, totalWarnings } = await runQaCheck(files);
  for (const r of results) {
    const tag = r.errors.length ? "FAIL" : r.warnings.length ? "WARN" : "PASS";
    console.log(`[${tag}] ${r.file}`);
    for (const e of r.errors) console.error(`  ERROR: ${e}`);
    for (const w of r.warnings) console.warn(`  WARN:  ${w}`);
  }
  console.log(`QA summary: ${results.length} page(s), ${totalErrors} error(s), ${totalWarnings} warning(s).`);
  if (totalErrors > 0) process.exit(1);
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((err) => {
    console.error(err.message);
    process.exit(1);
  });
}
