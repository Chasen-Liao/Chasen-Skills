---
name: explainer-cards
description: >-
  Generate deterministic 4:5 portrait plain-language technical explainer card
  carousels (1638x2048 or 1080x1350 PNGs) using deck.json manifests, 14
  parameterized SVG diagram primitives, 3 full-height CSS themes (clean-white,
  warm-editorial, and whiteboard-notes), and headless Chrome rendering with fail-closed CDP QA.
  触发语：做 4:5 信息图、大白话拆解卡片、技术图解轮播、拆书卡片、把这篇/这段做成图解卡片、
  翻成中文图解卡片。
license: MIT
compatibility: >-
  Requires Node.js >= 20 (recommended 22/24) and local Google Chrome,
  Chromium, or Microsoft Edge. Zero npm dependencies. Node 20 needs
  `--experimental-websocket` for QA; PNG export falls back to a built-in
  WebSocket client when the global is missing.
metadata:
  author: Chasen-Liao
  version: "0.2.0"
  category: workflow
---

# explainer-cards（4:5 大白话技术图解轮播）

将长文章、经典书籍章节、外文极简图解或复杂工程架构，转化为**一眼看懂、零错字、上中下撑满 4:5 画布**的竖版技术图解轮播（默认 `1638×2048`，可选 `1080×1350`）。

## 何时使用 / 何时不用

- **适用**：无人物、一图一概念的技术拆解卡片、架构大白话图解、书摘轮播、外文极简图解汉化。
- **不适用**：需要 Chasen IP 角色、手绘氛围场景或分层艺术字海报封面时，改用 `chasen-ip-tutorial-illustrations`；若仅封面需要插画，可通过 `cover.mode: "image"` 嵌入本流程统一裁切为 `4:5`。

## 5 步执行闭环

1. **先读规范与选型**
   - 写作铁律与反模式见 [writing-playbook.md](./references/writing-playbook.md)。
   - 14 个 SVG 图示原语与参数见 [diagram-catalog.md](./references/diagram-catalog.md)。
   - 清单约束见 [deck.schema.json](./schemas/deck.schema.json)。
2. **编写 `deck.json`（严格反黑话 + 一故事贯穿）**
   - **同一个日常场景贯穿全套**，不要把长文目录硬压成提纲。
   - **先写人话角色，后括号轻带真名**（如「总管家 (`Pi Server`)」「门禁卡」「号码牌 `#124`」）；不要把源码函数名或内部字段名塞满要点。
   - **图型贴合概念本身**：14 个原语都不贴切时，直接扩展 `scripts/diagrams.mjs`，不要硬塞抽象词。
   - **版式撑满 4:5**：上（标题 + 3 条短要点）— 中（居中拉满大图框）— 下（分隔线 + `核心启发` + 页脚），不留大片底部空白。
3. **校验清单**
   ```bash
   node <skill-dir>/scripts/validate.mjs <path/to/deck.json>
   ```
4. **渲染与 Fail-Closed QA**
   ```bash
   node <skill-dir>/scripts/render.mjs <path/to/deck.json> --out <output-dir> --qa
   ```
   - 可选覆盖：`--theme clean-white|warm-editorial|whiteboard-notes`、`--size 1638x2048|1080x1350`、`--no-qa`、`--keep-html`。
   - `whiteboard-notes` 为白板手绘笔记皮肤：灰框 + 顶部马克笔槽、绿色对勾要点、便利贴 takeaway。拉丁文用捆绑的 Kalam，中文用捆绑的 Long Cang（手写体）；Patrick Hand SC 仅作拉丁 fallback，且排在 Kalam 之后，避免正文被 small caps 吃掉。Noto Sans CJK SC 继续作为系统兜底。
   - 零 npm 依赖，自动探测 macOS / Windows / Linux 下的 Chrome / Chromium / Edge；`--qa` 通过 CDP 实测溢出、SVG 裁切、底部过紧/空洞与中文孤字尾行。PNG 导出同样走 CDP `Page.captureScreenshot`（避免部分环境 `Chrome --screenshot` 挂起）。Node 20 跑 `--qa` 需加 `--experimental-websocket`；仅导出 PNG 时脚本会在缺少全局 `WebSocket` 时改用内置客户端。
5. **人工终检（可读性 + 像素）**
   - 用本地图片查看工具**逐张**回看输出的 `page-*.png`。
   - 同时过两关：**没看过原文的人能否 5 秒看懂**；**无孤字尾行、无文字贴框边、无箭头压字、语义色一致**。

## 交付清单

- 输出文件为 `page-01.png`、`page-02.png`… 且尺寸与目标 `4:5` 一致。
- `validate.mjs` 与 `qa_check.mjs` 无 `error`。
- 确认每张图均已视觉回看，无大片底部空白或语义误导。
