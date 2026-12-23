import crypto from "node:crypto";
import fs from "node:fs";
import http from "node:http";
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

function createBuiltinWebSocket(wsUrl) {
  const url = new URL(wsUrl);
  const listeners = { open: [], message: [], error: [], close: [] };
  const socketState = { closed: false, socket: null };

  const emit = (type, event) => {
    for (const fn of listeners[type]) fn(event);
  };

  const req = http.request({
    hostname: url.hostname,
    port: url.port,
    path: `${url.pathname}${url.search}`,
    headers: {
      Connection: "Upgrade",
      Upgrade: "websocket",
      "Sec-WebSocket-Version": "13",
      "Sec-WebSocket-Key": crypto.randomBytes(16).toString("base64"),
    },
  });

  req.on("upgrade", (_res, socket, head) => {
    socketState.socket = socket;
    let buffer = Buffer.from(head);
    const consume = () => {
      while (buffer.length >= 2) {
        const opcode = buffer[0] & 0x0f;
        const masked = (buffer[1] & 0x80) !== 0;
        let payloadLen = buffer[1] & 0x7f;
        let offset = 2;
        if (payloadLen === 126) {
          if (buffer.length < 4) return;
          payloadLen = buffer.readUInt16BE(2);
          offset = 4;
        } else if (payloadLen === 127) {
          if (buffer.length < 10) return;
          payloadLen = Number(buffer.readBigUInt64BE(2));
          offset = 10;
        }
        const maskLen = masked ? 4 : 0;
        if (buffer.length < offset + maskLen + payloadLen) return;
        let payload = buffer.subarray(offset + maskLen, offset + maskLen + payloadLen);
        if (masked) {
          const mask = buffer.subarray(offset, offset + 4);
          payload = Buffer.from(payload);
          for (let i = 0; i < payload.length; i++) payload[i] ^= mask[i % 4];
        }
        buffer = buffer.subarray(offset + maskLen + payloadLen);
        if (opcode === 0x8) {
          socket.end();
          return;
        }
        if (opcode === 0x9) {
          const mask = crypto.randomBytes(4);
          const frame = Buffer.alloc(2 + 4 + payload.length);
          frame[0] = 0x8a;
          frame[1] = 0x80 | payload.length;
          mask.copy(frame, 2);
          for (let i = 0; i < payload.length; i++) frame[6 + i] = payload[i] ^ mask[i % 4];
          socket.write(frame);
          continue;
        }
        if (opcode === 0x1 || opcode === 0x2) {
          emit("message", { data: payload.toString("utf8") });
        }
      }
    };
    socket.on("data", (chunk) => {
      buffer = Buffer.concat([buffer, chunk]);
      consume();
    });
    socket.on("error", (err) => emit("error", err));
    socket.on("close", () => {
      socketState.closed = true;
      emit("close", {});
    });
    if (head.length) consume();
    emit("open", {});
  });
  req.on("error", (err) => emit("error", err));
  req.end();

  return {
    addEventListener(type, fn) {
      listeners[type]?.push(fn);
    },
    send(text) {
      const socket = socketState.socket;
      if (!socket || socketState.closed) throw new Error("CDP WebSocket is not open");
      const payload = Buffer.from(String(text));
      const mask = crypto.randomBytes(4);
      const headerLen = payload.length < 126 ? 2 : payload.length < 65536 ? 4 : 10;
      const frame = Buffer.alloc(headerLen + 4 + payload.length);
      frame[0] = 0x81;
      if (payload.length < 126) {
        frame[1] = 0x80 | payload.length;
      } else if (payload.length < 65536) {
        frame[1] = 0x80 | 126;
        frame.writeUInt16BE(payload.length, 2);
      } else {
        frame[1] = 0x80 | 127;
        frame.writeBigUInt64BE(BigInt(payload.length), 2);
      }
      mask.copy(frame, headerLen);
      for (let i = 0; i < payload.length; i++) frame[headerLen + 4 + i] = payload[i] ^ mask[i % 4];
      socket.write(frame);
    },
    close() {
      socketState.closed = true;
      try { socketState.socket?.end(); } catch {}
    },
  };
}

function openCdpSocket(wsUrl) {
  if (typeof WebSocket === "function") return new WebSocket(wsUrl);
  return createBuiltinWebSocket(wsUrl);
}

function createCdpClient(wsUrl, commandTimeoutMs = 20000) {
  return new Promise((resolve, reject) => {
    const ws = openCdpSocket(wsUrl);
    let nextId = 1;
    let opened = false;
    const pending = new Map();
    const listeners = new Map();

    const failAll = (err) => {
      for (const item of pending.values()) {
        clearTimeout(item.timer);
        item.rej(err);
      }
      pending.clear();
      for (const item of listeners.values()) {
        clearTimeout(item.timer);
        item.rej(err);
      }
      listeners.clear();
    };

    ws.addEventListener("open", () => {
      opened = true;
      resolve({
        send(method, params = {}) {
          const id = nextId++;
          return new Promise((res, rej) => {
            const timer = setTimeout(() => {
              pending.delete(id);
              rej(new Error(`Timeout waiting for CDP reply ${method}`));
            }, commandTimeoutMs);
            pending.set(id, { res, rej, timer });
            try {
              ws.send(JSON.stringify({ id, method, params }));
            } catch (err) {
              clearTimeout(timer);
              pending.delete(id);
              rej(err);
            }
          });
        },
        once(eventName, timeoutMs = 8000) {
          return new Promise((res, rej) => {
            const timer = setTimeout(() => {
              listeners.delete(eventName);
              rej(new Error(`Timeout waiting for CDP event ${eventName}`));
            }, timeoutMs);
            listeners.set(eventName, {
              timer,
              rej,
              resolve(params) {
                clearTimeout(timer);
                res(params);
              },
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
        const item = pending.get(msg.id);
        pending.delete(msg.id);
        clearTimeout(item.timer);
        if (msg.error) item.rej(new Error(msg.error.message));
        else item.res(msg.result);
      } else if (msg.method && listeners.has(msg.method)) {
        const item = listeners.get(msg.method);
        listeners.delete(msg.method);
        item.resolve(msg.params);
      }
    });

    const onDisconnect = (err) => {
      if (!opened) reject(err);
      else failAll(err);
    };
    ws.addEventListener("error", () => onDisconnect(new Error("CDP WebSocket error")));
    ws.addEventListener("close", () => onDisconnect(new Error("CDP WebSocket closed")));
  });
}

async function stopBrowser(proc) {
  if (!proc || proc.exitCode !== null) return;
  const exited = new Promise((resolve) => proc.once("exit", resolve));
  try { proc.kill("SIGTERM"); } catch {}
  const timedOut = await Promise.race([
    exited.then(() => false),
    new Promise((resolve) => setTimeout(() => resolve(true), 1500)),
  ]);
  if (timedOut && proc.exitCode === null) {
    try { proc.kill("SIGKILL"); } catch {}
    await Promise.race([exited, new Promise((resolve) => setTimeout(resolve, 1500))]);
  }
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
  const spawnFailed = new Promise((_, reject) => {
    proc.once("error", reject);
  });

  let client = null;
  const outputs = [];

  try {
    const wsUrl = await Promise.race([waitForWsUrl(port), spawnFailed]);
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
    await stopBrowser(proc);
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
