import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFileSync } from "node:child_process";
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

async function main() {
  const opts = parseArgs(process.argv.slice(2));
  if (!opts.deckPath) {
    console.error(
      "Usage: node scripts/render.mjs <deck.json> [--out <dir>] [--theme clean-white|warm-editorial] [--size 1638x2048|1080x1350] [--no-qa] [--keep-html]"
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
  const profileDir = fs.mkdtempSync(path.join(os.tmpdir(), "explainer-render-"));
  const { winW, winH, dpr } = viewportForSize(size);
  const outputs = [];

  try {
    for (const entry of entries) {
      const pngFile = path.join(outDir, `page-${String(entry.page).padStart(2, "0")}.png`);
      execFileSync(
        browserBin,
        [
          "--headless=new",
          "--disable-gpu",
          "--hide-scrollbars",
          `--user-data-dir=${profileDir}`,
          `--force-device-scale-factor=${dpr}`,
          `--window-size=${winW},${winH}`,
          `--screenshot=${pngFile}`,
          pathToFileURL(entry.html).href,
        ],
        { stdio: ["ignore", "ignore", "pipe"] }
      );
      outputs.push({ page: entry.page, kind: entry.kind, file: path.basename(pngFile) });
      console.log(`[RENDERED] ${pngFile}`);
    }
  } finally {
    try {
      fs.rmSync(profileDir, { recursive: true, force: true, maxRetries: 3, retryDelay: 120 });
    } catch {
      // ignore temp cleanup race
    }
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
