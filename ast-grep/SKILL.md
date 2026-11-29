---
name: ast-grep
description: >-
  Structural AST code search, analysis, and batch rewriting (codemod) using the local `ast-grep` CLI (Windows `pwsh` safe).
  Use when searching codebases by syntax structure rather than plain text (e.g., finding functions missing try/catch,
  filtering out comments/string false positives, matching specific call shapes or AST constructs),
  or when performing multi-file mechanical refactors and API migrations via `--rewrite` or YAML `fix` rules.
  中文触发：用 ast-grep 搜代码 / AST 结构搜索 / 批量重构 / codemod 迁移。
license: MIT
compatibility: 需本机已安装 `ast-grep` CLI（推荐 >= 0.51）与终端执行环境（已适配 Windows `pwsh` 单引号与 Here-String 写法）
metadata:
  author: Chasen-Liao
  version: "0.1.0"
  category: workflow
---

# ast-grep Structural Search & Codemod

Use the locally installed `ast-grep` CLI (`ast-grep` / `sg`) to match and rewrite code by Abstract Syntax Tree (Tree-sitter) rather than fragile regex.

## When to Use (vs `rg` / LSP)

- **Use `ast-grep`**: structural queries ("async functions without try/catch", "React hook calls with specific args"), filtering out comments/strings/similar names, or deterministic multi-file codemods (`--rewrite` / YAML `fix`).
- **Stick to `rg`**: plain text, error strings, comments, config/markdown files, or quick exploratory keyword sweeps.
- **Limits**: `ast-grep` is single-file syntax-only. It does **not** resolve types, cross-file imports/aliases, or re-export chains. Always verify refactors with the project's typechecker/linter/tests.

## Windows PowerShell (`pwsh`) Quoting Rules

In `pwsh`, backslash `\` does **not** escape `$`. Double-quoted `"$VAR"` expands as a PowerShell variable (usually empty) and breaks patterns.

- **Always use single quotes `'...'`** for patterns and `--rewrite` templates:
  ```pwsh
  ast-grep run -p 'console.log($ARG)' -l ts .
  ```
- **Use single-quoted Here-Strings `@' ... '@`** for multi-line `--inline-rules` YAML (no `$` escaping needed):
  ```pwsh
  $rule = @'
  id: async-with-await
  language: typescript
  rule:
    kind: function_declaration
    has:
      pattern: await $EXPR
      stopBy: end
  '@
  ast-grep scan --inline-rules $rule .
  ```

## Core Workflows

### 1. Simple Structural Search (`run`)

Use `run` for single-node pattern searches:

```pwsh
# Basic search
ast-grep run --pattern 'console.log($ARG)' --lang javascript .

# Structured JSON output (bare JSON array; range.start.line is 0-based)
ast-grep run --pattern 'foo($ARG, $$$REST)' --lang typescript --json .
```

`--json` returns a bare array of match objects (`text`, `file`, `range`, `lines`, `language`, `metaVariables.single`, `metaVariables.multi`).

### 2. Batch Rewriting / Codemod (`--rewrite`)

Always **preview first** (omit `--update-all`) before mutating files:

```pwsh
# 1. Dry-run preview (shows diff without modifying files)
ast-grep run -p 'oldApi($A, $B)' -r 'newApi({ first: $A, second: $B })' -l typescript src/

# 2. Apply changes in-place once diff looks right
ast-grep run -p 'oldApi($A, $B)' -r 'newApi({ first: $A, second: $B })' -l typescript --update-all src/
```

For conditional or multi-rule rewrites, add a `fix:` field to a YAML rule and run `ast-grep scan --inline-rules $rule src/` to preview, then `--update-all` to apply.

### 3. Complex Rule Search (`scan`)

Use `scan` with YAML rules when you need relational (`has`, `inside`, `precedes`, `follows`) or composite (`all`, `any`, `not`) logic. See [references/rule_reference.md](./references/rule_reference.md) for full rule syntax.

**Workflow for non-trivial rules:**
1. Inspect AST structure with `--debug-query` if unsure about node `kind` or pattern parsing:
   ```pwsh
   ast-grep run --pattern 'async function example() { await fetch(); }' --lang javascript --debug-query=cst
   ast-grep run --pattern 'class $NAME { $$$BODY }' --lang javascript --debug-query=pattern
   ```
   Formats: `cst` (all nodes + punctuation), `ast` (named nodes only), `pattern` (how ast-grep parses your pattern).
2. Test against a snippet via `--stdin` before scanning the repo:
   ```pwsh
   $rule = @'
   id: async-no-trycatch
   language: javascript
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
   'async function f() { await fetch(); }' | ast-grep scan --inline-rules $rule --stdin
   ```
3. Run across the target directory (add `--json` if post-processing):
   ```pwsh
   ast-grep scan --inline-rules $rule src/
   ```

## High-Impact Pitfalls & Rules of Thumb

- **Always set `stopBy: end` on `has` / `inside`**: the default `neighbor` stops at the immediate parent/child and silently misses nested nodes.
- **Patterns match whole AST nodes, not substrings**: `env::var($ENV)` will NOT match `std::env::var("X")`. When getting 0 matches, test against a known snippet and check `--debug-query=pattern`.
- **Start simple**: try `pattern` first -> `kind` + `has`/`inside` -> `all`/`any`/`not`.
- **Metavariable rules**: `$VAR` (single named node, uppercase), `$$VAR` (single unnamed node like operators), `$$$VAR` (zero or more nodes), `$_` (non-capturing). A metavariable must occupy an entire AST node (never `obj.on$EVENT` or `"hello $X"`).

## References

- Detailed rule syntax, relational/composite operators, and metavariables: [references/rule_reference.md](./references/rule_reference.md)
- Online docs index (only if still stuck after `--debug-query` and `rule_reference.md`): `https://ast-grep.github.io/llms.txt`
- Upstream attribution: Adapted from [ast-grep/agent-skill](https://github.com/ast-grep/agent-skill) (MIT License © Herrington Darkholme).
