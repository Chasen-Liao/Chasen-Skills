# 🃏 explainer-cards

> 零依赖、确定性排版的 **4:5 大白话技术图解轮播** 生成 Skill —— 用 **1 个贯穿故事 + 14 个参数化 SVG 原语 + 3 套满版皮肤**，本地直出 `1638×2048` / `1080×1350` 高清 PNG。

<p>

![Version](https://img.shields.io/badge/version-0.2.0-7c3aed?style=flat-square)
![Node](https://img.shields.io/badge/Node-%3E%3D20-339933?style=flat-square&logo=node.js&logoColor=white)
![Deps](https://img.shields.io/badge/npm_deps-0-10b981?style=flat-square)
![License](https://img.shields.io/badge/License-MIT-0ea5e9?style=flat-square)

</p>

## ✨ 核心特性

| 维度 | 说明 |
| :--- | :--- |
| **零依赖直出** | 纯 Node.js（>= 20）+ 系统 Chrome / Chromium / Edge，无需安装 Playwright 或任何 npm 包 |
| **零错字高锐利** | HTML/CSS + 内联矢量 SVG `2x` 截图，避免文生图中文乱码、重绘走样和字号漂移 |
| **满版 4:5 布局** | 上（标题 + 3 条大白话要点）— 中（居中拉满大图框）— 下（分隔线 + `核心启发` + 页脚），告别底部大片空白 |
| **3 套内置皮肤** | `clean-white`（极简白底）、`warm-editorial`（暖纸编辑风）、`whiteboard-notes`（白板手绘笔记），一份 `deck.json` 一键切换 |
| **14 个 SVG 原语** | 涵盖角色分工、事件→结果、双通道汇合、门禁拦截、进程边界、时间线分支、清单/步骤对照等常见架构图 |
| **Fail-Closed QA** | 通过 Chrome DevTools Protocol 实测溢出、SVG 裁切、底部留白过紧/空洞与中文 1–2 字孤行 |

> 与 `chasen-ip-tutorial-illustrations` 分工明确：前者做 IP 角色手绘与氛围封面，本 Skill 专做**无人物、结构清晰、大白话可读的 4:5 技术图解轮播**。

## 📦 安装

```bash
npx skills add Chasen-Liao/Chasen-Skills --skill explainer-cards --global --yes
```

## 🚀 用法

```bash
# 1. 校验清单（无需浏览器）
node scripts/validate.mjs examples/pi-roam-plain/deck.json

# 2. 默认渲染（clean-white, 1638×2048）并执行 Fail-Closed QA
node scripts/render.mjs examples/pi-roam-plain/deck.json --out /tmp/pi-roam-cards --qa

# 3. 切换暖纸编辑风 + 1080×1350（X / LinkedIn / Instagram 常用尺寸）
node scripts/render.mjs examples/pi-roam-plain/deck.json \
  --theme warm-editorial \
  --size 1080x1350 \
  --out /tmp/pi-roam-warm \
  --qa

# 4. 运行另一套内置示例（事件驱动架构，纯排版封面）
node scripts/render.mjs examples/event-driven-arch/deck.json --out /tmp/eda-cards --qa

# 5. 白板手绘笔记皮肤（灰框、马克笔槽、手写体、便利贴 takeaway）
node scripts/render.mjs examples/pi-roam-plain/deck.json \
  --theme whiteboard-notes \
  --out /tmp/pi-roam-whiteboard \
  --qa
```

`whiteboard-notes` 的手写字体已捆绑在 `assets/fonts/`（Kalam / Long Cang / Patrick Hand SC，SIL OFL），渲染机无需预装。拉丁文走 Kalam；中文走 Long Cang。Patrick Hand SC 本身不含汉字，且会把拉丁文画成 small caps，所以只作为 Kalam 之后的拉丁 fallback。

## 🗂️ 目录结构

```text
explainer-cards/
├── SKILL.md                     # Agent 执行契约
├── README.md                    # 本文件
├── schemas/deck.schema.json     # deck.json 结构规范（Draft 2020-12）
├── themes/
│   ├── clean-white.css          # 皮肤 A：极简白底（满版 4:5）
│   ├── warm-editorial.css       # 皮肤 B：暖纸编辑风（满版 4:5）
│   └── whiteboard-notes.css     # 皮肤 C：白板手绘笔记（满版 4:5）
├── assets/fonts/                # whiteboard-notes 捆绑手写字体（OFL）
├── scripts/
│   ├── browser.mjs              # macOS / Windows / Linux 浏览器自动探测
│   ├── validate.mjs             # 零依赖校验器
│   ├── diagrams.mjs             # 14 个参数化 SVG 原语 + 封面故事条
│   ├── build-html.mjs           # 自包含 HTML 编译（支持 image/typo 封面）
│   ├── render.mjs               # 主渲染 CLI
│   └── qa_check.mjs             # CDP Fail-Closed QA
├── references/
│   ├── writing-playbook.md      # 大白话写法、反黑话与反模式
│   └── diagram-catalog.md       # 14 个原语选型指南
└── examples/
    ├── pi-roam-plain/           # 示例 1：Pi Roam 9 页大白话拆解
    └── event-driven-arch/       # 示例 2：事件驱动架构 9 页要点（纯排版封面）
```
