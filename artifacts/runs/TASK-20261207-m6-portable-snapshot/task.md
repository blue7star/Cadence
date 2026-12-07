# Task Contract — TASK-20261207-m6-portable-snapshot

## 元信息

task_id: TASK-20261207-m6-portable-snapshot
contract_version: 1
base_revision: 8c5c603
gate_level: G2
status: PLANNED
owner: Planner
modules: tooling, version
sibling_tasks: none
blueprint_impact: pending
parallel_group: none
verification_cost: `node _dev/verify.mjs --full` 约 8 分钟；`python .agents/gates/gate.py --ci --repo .` 约 1 秒

## 受理（M8）

requirement_quote: “该处理处理，这些事情不要问我。”
user_problem: 历史事件流里的 `candidate_snapshot_path` 记的是另一台机器的绝对路径（`D:\ai_project\ai_work\Cadence\...`）。换机或换目录后，`gate.py --ci` 的 M6 永远报 `snapshot missing`，整条流水线卡在一个其实存在的快照上。另有一条历史快照是 Windows 上生成的 CRLF 文本，git 归一化成 LF 后摘要对不上；M6 要么被绕过，要么被当成噪音。
out_of_scope: 不改写历史 `events.jsonl`，不重算历史摘要，不移动/复制快照文件，不做「除换行尾以外」的内容归一化，不降低「快照字节必须等于记录摘要」的校验强度。
acceptance_command: `python .agents/gates/gate.py --ci --repo .` 期望退出码 0（M6 报快照均通过，其中 CRLF 归一化的条数单列）
stop_conditions: 回退逻辑把错误快照当成正确快照；摘要不符被放过；M1/M2/M3/M8 任一由 PASS 变红——立即停下报告。

## 目标与范围

- 业务目标与用户可见的成功：同一份仓库换机器/换目录后，M6 仍能按事件里的 `artifacts/` 相对路径找到快照并校验字节；历史事件保持原样。
- 范围内（in scope）：`.agents/gates/gate.py` 的 `check_m6` 路径解析与换行尾复核；`specs/modules/tooling.md` 变更历史；版本 bump Z 与 CHANGELOG。
- 范围外：见元信息 `out_of_scope`。
- 已批准的 L0-L2a 决策：Human 授权自行处理 M6 历史快照收尾，不再逐项确认。
- 受影响的事实归属者与契约：`MOD-tooling`（门禁实现与验证方式）、`MOD-version`（bump Z）。

## 风险与权限

- 风险理由：M6 是证据闸；路径回退或换行归一化写错会把「找不到/对不上」伪装成「验过了」。
- Human 已决策事项：修 M6 可移植性，不改历史事件。
- Worker 不得自行决定的事项：放宽摘要校验、删除 M6、改写历史事件、移动快照。
- 允许的工作区与破坏性操作：仓库内 `.agents/gates/gate.py`；只读历史 `artifacts/runs/`。
- 停止与上报条件：见元信息 `stop_conditions`。

## 验收证据

- 确定性检查：见元信息 `acceptance_command`。
- 集成与反向路径：构造「绝对路径不存在、但 `artifacts/` 之后相对路径存在」的事件，M6 必须通过；构造「相对路径存在但字节不符（且差异不在换行尾）」的事件，M6 必须仍报 `snapshot bytes != recorded digest`；对 CRLF 快照，只有 LF↔CRLF 变体摘要相同才通过，并注明 `after CRLF normalization`。
- 文档同步（蓝图 / specs）：`specs/modules/tooling.md` 变更历史。
- 安全、数据、迁移与回滚证据（G3 必填）：不适用；回滚为恢复 `check_m6` 原路径解析。
