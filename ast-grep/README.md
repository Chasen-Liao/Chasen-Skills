# 🌳 ast-grep

> 基于本地 `ast-grep` CLI 的 **AST 结构搜索与批量 Codemod 重写 Skill** — 零常驻 MCP 上下文税，专为 Windows `pwsh` 与多语言重构适配。

<p>

![Scope](https://img.shields.io/badge/Scope-AST_Search_&_Codemod-7c3aed?style=flat-square)
![Depends](https://img.shields.io/badge/Depends-ast--grep_CLI-0ea5e9?style=flat-square)
![Platform](https://img.shields.io/badge/Shell-pwsh_&_Bash-f59e0b?style=flat-square)
![License](https://img.shields.io/badge/License-MIT-64748b?style=flat-square)

</p>

---

## 这是做什么的？

让 Agent 在需要**理解语法结构**或**跨文件机械迁移**时，按需调用本机 `ast-grep`（Tree-sitter AST），而不是靠容易误伤注释与换行格式的正则硬改，也不必挂常驻 MCP 白交每轮 schema token 税。

| 能力 | 解决什么问题 | 核心命令 |
| :--- | :--- | :--- |
| **模式搜索** | 过滤注释/字符串/同名属性假阳性，精准定位特定调用形态 | `ast-grep run -p '...' -l <lang>` |
| **复合规则扫描** | 查找带嵌套/排除关系的代码（如缺少 `try/catch` 的 `async` 函数） | `ast-grep scan --inline-rules $rule` |
| **批量 Codemod** | 先 dry-run 预览 diff，确认无误再一次性跨文件确定性重写 | `ast-grep run -p '...' -r '...' --update-all` |
| **AST 排障** | 匹配数为 0 时查看真实语法树节点 `kind` 与解析结果 | `ast-grep run -p '...' --debug-query=cst` |

### 相对官方 `ast-grep/agent-skill` 的适配

- **修复 Windows `pwsh` 转义坑**：上游示例采用 Bash 风格的 `"\$VAR"`，在 PowerShell 中会静默展开为空；本版统一采用单引号 `'...'` 与 `@' ... '@` Here-String。
- **补齐 Codemod 重写流程**：补充 `--rewrite` / YAML `fix` 的「先预览 diff → 再 `--update-all`」安全重构工作流。

---

## 🚀 安装与触发

### 1. 前置依赖

确保本机已安装 `ast-grep` CLI（推荐 `>= 0.51`）：

```pwsh
# 任选其一
npm install -g @ast-grep/cli
# 或 winget install ast-grep.ast-grep
# 或 cargo install ast-grep

ast-grep --version
```

### 2. 安装 Skill

```bash
npx skills add Chasen-Liao/Chasen-Skills --skill ast-grep --global --yes
```

### 3. 触发方式

对 Agent 说：`用 ast-grep 搜代码` / `AST 结构搜索` / `批量重构` / `把所有 oldApi(a, b) 迁移到 newApi`，或进行多文件机械 API 迁移时自动启用。

---

## 📋 用法与输出示例

### 1. 批量重构前先 dry-run 预览

```pwsh
ast-grep run -p 'oldApi($A, $B)' -r 'newApi({ first: $A, second: $B })' -l ts src/
```

```diff
src/user.ts
@@ -1,4 +1,4 @@
1 1│ export async function fetchUser(id: string) {
2  │-  const res = await oldApi(id, true);
  2│+  const res = await newApi({ first: id, second: true });
3 3│   return res;
4 4│ }
```

确认无误后再加 `--update-all` 落盘，并跑项目类型检查/单测兜底。

### 2. `pwsh` 内联 YAML 规则查找缺失 `try/catch` 的 `async` 函数

```pwsh
$rule = @'
id: async-no-trycatch
language: typescript
rule:
  all:
    - kind: function_declaration
    - has:
        pattern: await $EXPR
        stopBy: end
    - not:
        has:
          pattern: try { $$$ } catch ($E) { $$$ }
          stopBy: end
'@
ast-grep scan --inline-rules $rule src/
```

---

## 📂 目录

```text
ast-grep/
├── SKILL.md                     # 给 Agent 看的 AST 搜索与 Codemod 执行契约
├── README.md                    # 本文件
└── references/
    └── rule_reference.md        # 完整原子/关系/复合规则与元变量参考
```

---

## 📄 License & Attribution

MIT © Chasen-Liao

Adapted from [ast-grep/agent-skill](https://github.com/ast-grep/agent-skill) (MIT License © Herrington Darkholme).
