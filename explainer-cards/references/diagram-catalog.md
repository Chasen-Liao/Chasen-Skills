# 14 个 SVG 图示原语选型指南

所有原语定义在 `scripts/diagrams.mjs`，均自动绑定皮肤 CSS 变量（`clean-white` / `warm-editorial` / `whiteboard-notes`）。文字内可用 `\n` 手动换行。

## A. v0.2 新增（大白话故事型）

| `diagram.type` | 适用场景 | 关键字段 |
| :--- | :--- | :--- |
| `roles-row` | 3–4 个横向分工角色（带序号 1–4 与底标） | `roles[].{title, desc, tag, status}`, `caption` |
| `event-outcomes` | 2–4 行「发生了什么 → 结果会怎样」 | `leftHeader`, `rightHeader`, `rows[].{event, outcome, status}`, `caption` |
| `two-to-one-merge` | 两条不同通道（如看画面 vs 调工具）汇入同一目标 | `top.{from, fromSub, via, viaSub}`, `bottom.{...}`, `target.{title, sub}`, `caption` |
| `auth-guard` | 伪造参数越权（上，红）vs 连接身份拦截（下，蓝） | `bad.{title, actor, claim, target, result}`, `good.{title, actor, gate, gateSub, target, result}`, `caption` |
| `room-group` | 虚线进程边界内 1 个主节点带 2–3 个子节点 | `boundaryTitle`, `lead.{title, sub}`, `members[].{title, sub}`, `caption` |
| `timeline-outcomes` | 顶部 3 步崩溃时间线 + 下方 3 行恢复分支 | `steps[].{title, sub, status}`, `dividerTitle`, `outcomes[].{when, result, status}` |
| `stored-vs-steps` | 左列存/不存清单 + 右列 3 步重连流程 + 底部警示条 | `left.{title, items[].{label, status}}`, `right.{title, steps[].{label, status}}`, `callout` |

## B. v0.1 保留（经典模式型）

| `diagram.type` | 适用场景 | 关键字段 |
| :--- | :--- | :--- |
| `latency-compare` | 同步等待 vs 异步快速确认 + 后台耗时 | `top.{title, barLabel}`, `bottom.{title, fastLabel, fastWidth, fastNote, backgroundLabel, backgroundNote}` |
| `fanout`（`compare`） | 1→1 命令 vs 1→N 事件广播 + 虚线扩展 | `command.{title, from, arrowLabel, to}`, `event.{title, from, hub, targets[], note}` |
| `fanout`（`tree`） | 一个模块拆给 2–3 个运行位置 / 广播故障 | `variant: "tree"`, `source`, `hub`, `targets[].{label, status, crossed, note, followUp}`, `caption` |
| `hub-spoke` | 中心协调者调度 4 步流程（Mediator） | `hub`, `nodes[].{step, label, status, note}`, `bottomNote` |
| `queue-dlq` | 队列消费 + 错误分流 + 回队 / 人工兜底 | `queueLabel`, `items[]`, `workerLabel`, `errorArrowLabel`, `handlerLabel`, `requeueLabel`, `fallbackArrowLabel`, `fallbackLabel` |
| `pipeline-risks` | 4 节点串联链路 + 1/2/3 风险点对照表 | `stages[]`, `riskHeader`, `fixHeader`, `risks[].{step, risk, fix}` |
| `req-reply` | 双队列请求/回复闭环 + 关联 ID 叠卡 | `requestQueueLabel`, `requestLabel`, `leftBox`, `rightBox`, `replyQueueLabel`, `skippedReplies[]`, `matchedReply`, `returnNote` |
| `two-col-compare` | 左右决策对比表（A vs B） | `left.{title, items[], caption}`, `right.{title, items[], caption}` |
