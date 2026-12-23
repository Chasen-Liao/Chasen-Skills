import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { esc, renderDiagram, renderStoryStrip } from "./diagrams.mjs";

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

const WHITEBOARD_FILTER = `<svg class="wb-defs" width="0" height="0" aria-hidden="true" focusable="false" style="position:absolute">
  <defs>
    <filter id="wb-rough" filterUnits="userSpaceOnUse" x="-40" y="-40" width="900" height="700">
      <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" seed="3"/>
      <feDisplacementMap in="SourceGraphic" scale="1.35"/>
    </filter>
  </defs>
</svg>`;

export function loadThemeCss(themeName) {
  const cssPath = path.join(REPO_ROOT, "themes", `${themeName}.css`);
  if (!fs.existsSync(cssPath)) {
    throw new Error(`Theme stylesheet not found: ${cssPath}`);
  }
  const cssDir = path.dirname(cssPath);
  return fs.readFileSync(cssPath, "utf8").replace(/url\((['"]?)([^'")]+)\1\)/g, (match, _q, rawUrl) => {
    if (/^(data:|https?:|file:|\/\/|#)/i.test(rawUrl)) return match;
    const abs = path.resolve(cssDir, rawUrl);
    if (!fs.existsSync(abs)) {
      throw new Error(`Theme asset not found: ${abs}`);
    }
    return `url("${pathToFileURL(abs).href}")`;
  });
}

function sizeOverrideCss(size) {
  if (size === "1080x1350") {
    const scale = (540 / 819).toFixed(6);
    return `
html { width: 540px !important; height: 675px !important; overflow: hidden; }
body { width: 819px !important; height: 1024px !important; transform: scale(${scale}); transform-origin: top left; }`;
  }
  return "";
}

function wrapHtml({ title, css, bodyClass = "", size = "1638x2048", bodyHtml, theme = "" }) {
  const chrome = theme === "whiteboard-notes" ? `${WHITEBOARD_FILTER}\n` : "";
  return `<!DOCTYPE html>
<html lang="zh-CN">
<head>
<meta charset="UTF-8">
<title>${esc(title)}</title>
<style>
${css}
${sizeOverrideCss(size)}
</style>
</head>
<body class="${esc(bodyClass)}">
${chrome}${bodyHtml}
</body>
</html>
`;
}

export function buildCoverHtml(deck, deckDir, themeCss, size, theme = "") {
  const cover = deck.cover;
  if (cover.mode === "image") {
    const absImg = path.resolve(deckDir, cover.image);
    const imgUrl = pathToFileURL(absImg).href;
    const objPos = cover.objectPosition ?? "center center";
    const marginTop = Number(cover.marginTop ?? -10);
    return wrapHtml({
      title: cover.title ?? deck.title,
      css: themeCss,
      size,
      theme,
      bodyHtml: `<div class="cover-image" data-kind="cover-image">
  <img src="${esc(imgUrl)}" alt="${esc(cover.alt ?? deck.title)}" style="object-position:${esc(objPos)};margin-top:${marginTop}px;">
</div>`,
    });
  }

  const tags =
    Array.isArray(cover.tags) && cover.tags.length > 0
      ? `<div class="cover-tags">${cover.tags.map((t) => `<span class="cover-tag">${esc(t)}</span>`).join("")}</div>`
      : "";
  const story =
    cover.story && Array.isArray(cover.story.steps) && cover.story.steps.length >= 2
      ? `<div class="cover-story">${renderStoryStrip(cover.story)}</div>`
      : "";
  const titleLines = String(cover.title ?? deck.title)
    .split("\n")
    .map((l) => esc(l))
    .join("<br>");
  const subtitleLines = String(cover.subtitle ?? deck.subtitle ?? "")
    .split("\n")
    .map((l) => esc(l))
    .join("<br>");
  const accentStyle = cover.accentColor ? ` style="color:${esc(cover.accentColor)}"` : "";

  return wrapHtml({
    title: cover.title ?? deck.title,
    css: themeCss,
    size,
    theme,
    bodyHtml: `<div class="cover-typo" data-kind="cover-typo">
  <div class="cover-eyebrow"${accentStyle}>${esc(cover.eyebrow ?? `${deck.cards.length} 张图拆解`)}</div>
  <div class="cover-main">
    <h1 class="cover-title">${titleLines}</h1>
    ${subtitleLines ? `<p class="cover-subtitle">${subtitleLines}</p>` : ""}
    ${story}
    ${tags}
  </div>
  <div class="cover-footer">
    <span><strong>${esc(cover.author ?? deck.author ?? "")}</strong></span>
    <span>${esc(deck.source ?? "")}</span>
  </div>
</div>`,
  });
}

export function buildCardHtml(deck, card, index, total, themeCss, size, theme = "") {
  const metaParts = [`${index + 1} / ${total}`];
  if (card.kicker) metaParts.push(card.kicker);
  const metaText = metaParts.join(" · ");
  const takeawayLabel = card.takeawayLabel ?? deck.takeawayLabel ?? "核心启发：";
  const bulletsHtml = card.bullets.map((b) => `      <li>${esc(b)}</li>`).join("\n");
  const svgHtml = renderDiagram(card.diagram);
  const noteHtml = card.note
    ? `\n    <p class="note"><strong>${esc(card.noteLabel ?? "补充：")}</strong>${esc(card.note)}</p>`
    : "";
  const footerLabel = deck.footerLabel ?? String(deck.title).replaceAll("\n", " ");
  const classes = [];
  if (deck.showPageMeta) classes.push("show-meta");
  if (deck.showNote) classes.push("show-note");

  return wrapHtml({
    title: card.title,
    css: themeCss,
    bodyClass: classes.join(" "),
    size,
    theme,
    bodyHtml: `<div class="card" data-kind="card">
  <div class="top-section">
    <div class="meta">${esc(metaText)}</div>
    <h1>${esc(card.title)}</h1>
    <ul>
${bulletsHtml}
    </ul>
  </div>
  <div class="diagram-box">
    ${svgHtml}
  </div>
  <div class="bottom-section">
    <p class="takeaway"><strong>${esc(takeawayLabel)}</strong>${esc(card.takeaway)}</p>${noteHtml}
    <div class="page-footer">
      <span>${esc(footerLabel)}</span>
      <span>${index + 1} / ${total}</span>
    </div>
  </div>
</div>`,
  });
}

export function buildDeckHtmlFiles(deck, deckDir, htmlOutDir, options = {}) {
  const theme = options.theme ?? deck.theme ?? "clean-white";
  const size = options.size ?? deck.size ?? "1638x2048";
  const themeCss = loadThemeCss(theme);
  fs.mkdirSync(htmlOutDir, { recursive: true });

  const entries = [];
  let pageNum = 1;

  if (deck.cover) {
    const file = path.join(htmlOutDir, `page-${String(pageNum).padStart(2, "0")}.html`);
    fs.writeFileSync(file, buildCoverHtml(deck, deckDir, themeCss, size, theme), "utf8");
    entries.push({ page: pageNum, kind: "cover", html: file });
    pageNum++;
  }

  deck.cards.forEach((card, i) => {
    const file = path.join(htmlOutDir, `page-${String(pageNum).padStart(2, "0")}.html`);
    fs.writeFileSync(file, buildCardHtml(deck, card, i, deck.cards.length, themeCss, size, theme), "utf8");
    entries.push({ page: pageNum, kind: "card", title: card.title, html: file });
    pageNum++;
  });

  return { theme, size, entries };
}
