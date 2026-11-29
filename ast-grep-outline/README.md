# 🗺️ ast-grep-outline

> 用 `ast-grep outline` 低开销摸底代码结构 — 整文件读取前先看目录导出、导入依赖、顶层声明与成员行号，省上下文、直奔目标代码区间。

<p>

![Scope](https://img.shields.io/badge/Scope-Code_Structure_Map-7c3aed?style=flat-square)
![Depends](https://img.shields.io/badge/Depends-ast--grep_>=_0.51-0ea5e9?style=flat-square)
![Mode](https://img.shields.io/badge/Mode-Read--only_·_Low_Token-10b981?style=flat-square)
![License](https://img.shields.io/badge/License-MIT-64748b?style=flat-square)

</p>

---

## 这是做什么的？

让 Agent 探索陌生目录或大文件时采用**“先看目录、再读章节”**的分层读取策略：先用 `ast-grep outline` 极低成本拿到签名与行号，再按行号精准打开目标代码，避免把几百上千行无关实现直接塞进上下文。

| 场景 | 常用命令 | 效果 |
| :--- | :--- | :--- |
| **编辑前看文件目录** | `ast-grep outline src/app.ts` | 列出顶层函数/类/接口及成员摘要与行号 |
| **摸底陌生目录导出面** | `ast-grep outline src/ --items exports` | 按文件分组输出公共 API 表面 |
| **展开某个类/结构体成员** | `ast-grep outline src/app.ts --match User --type class --view expanded` | 逐行输出每个方法/字段及精确行号 |
| **查看模块依赖方向** | `ast-grep outline src/ --items imports --view signatures` | 汇总目录内所有导入语句 |
| **改动后核对公共接口** | `ast-grep outline @changed --items exports` | 配合 `git diff --name-only` 审查变更文件导出面 |

> 边界说明：`outline` 仅展示本地语法结构，不解析跨文件引用、类型推导或 re-export 链。

---

## 🚀 安装与触发

### 1. 前置依赖

需本机安装支持 `outline` 子命令的 `ast-grep` CLI（`>= 0.51`）：

```pwsh
npm install -g @ast-grep/cli
ast-grep outline --help
```

### 2. 安装 Skill

```bash
npx skills add Chasen-Liao/Chasen-Skills --skill ast-grep-outline --global --yes
```

### 3. 触发方式

对 Agent 说：`看文件结构` / `扫描目录导出` / `摸底代码结构` / `ast-grep outline`，或探索大文件/陌生目录前自动启用。

---

## 📋 输出示例

```pwsh
ast-grep outline src/user.ts --view expanded
```

```text
src/user.ts
1: export async function fetchUser(id: string) {
8: export class UserService {
9:   private readonly baseUrl: string;
11:   constructor(baseUrl: string) {
15:   async getProfile(id: string) {
```

拿到行号后，Agent 直接按 `L15-L32` 读取 `getProfile` 实现，不再整文件拉取。

---

## 📂 目录

```text
ast-grep-outline/
├── SKILL.md    # 给 Agent 看的代码摸底执行契约
└── README.md   # 本文件
```

---

## 📄 License & Attribution

MIT © Chasen-Liao

Adapted from [ast-grep/agent-skill](https://github.com/ast-grep/agent-skill) (MIT License © Herrington Darkholme).
