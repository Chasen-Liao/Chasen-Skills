import fs from "node:fs";
import net from "node:net";
import os from "node:os";
import path from "node:path";
import { spawn } from "node:child_process";
import { pathToFileURL } from "node:url";
import { findBrowser } from "./browser.mjs";
import { validateDeck } from "./validate.mjs";
import { buildDeckHtmlFiles } from "./build-html.mjs";
import { runQaCheck } from "./qa_check.mjs";

function parseArgs(argv) {
  const args = { deckPath: null, outDir: null, theme: null, size: null, qa: true, keepHtml: false };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--out") args.outDir = argv[++i];
    else if (a === "--theme") args.theme = argv[++i];
    else if (a === "--size") args.size = argv[++i];
    else if (a === "--qa") args.qa = true;
    else if (a === "--no-qa") args.qa = false;
    else if (a === "--keep-html") args.keepHtml = true;
    else if (!a.startsWith("-")) args.deckPath = a;
    else throw new Error(`Unknown option: ${a}`);
  }
  return args;
}

function viewportForSize(size) {
  if (size === "1080x1350") return { winW: 540, winH: 675, dpr: 2 };
  return { winW: 819, winH: 1024, dpr: 2 };
}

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

async function capturePages(browserBin, entries, outDir, size) {
  const port = await getFreePort();
  const profileDir = fs.mkdtempSync(path.join(os.tmpdir(), "explainer-render-"));
  const { winW, winH, dpr } = viewportForSize(size);
  const proc = spawn(
    browserBin,
    [
      "--headless=new",
      "--disable-gpu",
      "--hide-scrollbars",
      `--user-data-dir=${profileDir}`,
      `--remote-debugging-port=${port}`,
      `--window-size=${winW},${winH}`,
      "about:blank",
    ],
    { stdio: "ignore" }
  );

  let client = null;
  const outputs = [];

  try {
    const wsUrl = await waitForWsUrl(port);
    client = await createCdpClient(wsUrl);
    await client.send("Page.enable");
    await client.send("Runtime.enable");
    await client.send("Emulation.setDeviceMetricsOverride", {
      width: winW,
      height: winH,
      deviceScaleFactor: dpr,
      mobile: false,
    });

    for (const entry of entries) {
      const pngFile = path.join(outDir, `page-${String(entry.page).padStart(2, "0")}.png`);
      const loaded = client.once("Page.loadEventFired", 15000);
      await client.send("Page.navigate", { url: pathToFileURL(path.resolve(entry.html)).href });
      await loaded;
      await client.send("Runtime.evaluate", {
        expression:
          "document.fonts.ready.then(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))))",
        awaitPromise: true,
      });
      const shot = await client.send("Page.captureScreenshot", {
        format: "png",
        fromSurface: true,
        clip: { x: 0, y: 0, width: winW, height: winH, scale: 1 },
      });
      fs.writeFileSync(pngFile, Buffer.from(shot.data, "base64"));
      outputs.push({ page: entry.page, kind: entry.kind, file: path.basename(pngFile) });
      console.log(`[RENDERED] ${pngFile}`);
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
      // ignore temp cleanup race
    }
  }

  return outputs;
}

async function main() {
  const opts = parseArgs(process.argv.slice(2));
  if (!opts.deckPath) {
    console.error(
      "Usage: node scripts/render.mjs <deck.json> [--out <dir>] [--theme clean-white|warm-editorial|whiteboard-notes] [--size 1638x2048|1080x1350] [--no-qa] [--keep-html]"
    );
    process.exit(1);
  }

  const deckFile = path.resolve(opts.deckPath);
  const deckDir = path.dirname(deckFile);
  const deck = JSON.parse(fs.readFileSync(deckFile, "utf8"));
  if (opts.theme) deck.theme = opts.theme;
  if (opts.size) deck.size = opts.size;

  const { errors, warnings } = validateDeck(deck, deckDir);
  for (const w of warnings) console.warn(`[VALIDATE WARN] ${w}`);
  if (errors.length > 0) {
    for (const e of errors) console.error(`[VALIDATE ERROR] ${e}`);
    process.exit(1);
  }

  const outDir = path.resolve(opts.outDir ?? path.join(deckDir, "output"));
  const htmlDir = path.join(outDir, ".html");
  fs.mkdirSync(outDir, { recursive: true });

  const { theme, size, entries } = buildDeckHtmlFiles(deck, deckDir, htmlDir, {
    theme: deck.theme,
    size: deck.size,
  });

  let qaSummary = null;
  if (opts.qa) {
    qaSummary = await runQaCheck(entries.map((e) => e.html));
    for (const r of qaSummary.results) {
      const tag = r.errors.length ? "FAIL" : r.warnings.length ? "WARN" : "PASS";
      console.log(`[QA ${tag}] ${r.file}`);
      for (const e of r.errors) console.error(`  ERROR: ${e}`);
      for (const w of r.warnings) console.warn(`  WARN:  ${w}`);
    }
    if (qaSummary.totalErrors > 0) {
      console.error(`Aborting PNG export (fail-closed): ${qaSummary.totalErrors} QA error(s).`);
      process.exit(1);
    }
  }

  const browserBin = findBrowser();
  let outputs = [];
  try {
    outputs = await capturePages(browserBin, entries, outDir, size);
  } finally {
    if (!opts.keepHtml) {
      try { fs.rmSync(htmlDir, { recursive: true, force: true }); } catch {}
    }
  }

  const manifest = {
    title: deck.title,
    theme,
    size,
    sourceDeck: deckFile,
    generatedAt: new Date().toISOString(),
    pages: outputs,
    qa: qaSummary
      ? { errors: qaSummary.totalErrors, warnings: qaSummary.totalWarnings }
      : { skipped: true },
  };
  fs.writeFileSync(path.join(outDir, "manifest.json"), JSON.stringify(manifest, null, 2), "utf8");
  console.log(`Done: ${outputs.length} PNG(s) written to ${outDir}`);
}

main().catch((err) => {
  console.error(err.message);
  process.exit(1);
});
