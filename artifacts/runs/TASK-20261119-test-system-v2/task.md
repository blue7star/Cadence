<!-- 开工：`agent_workflow.py task start --task-id <id> --contract <本文件> --gate-level <G> --evidence <日志路径>`。`--evidence` 必填：先落盘基线证据，再推进状态。 -->

# Task Contract — TASK-20261119-test-system-v2

> 由 Planner 写；`gate.py` 的 M1/M8/M3 读本文件。字段名改动需同步 `schemas/task.json` 与 `gates/gate.py`。

## 元信息

task_id: TASK-20261119-test-system-v2
contract_version: 1
base_revision: a5faf5b
gate_level: G2
status: PLANNED
owner: Planner
modules: tooling, version
sibling_tasks: none
blueprint_impact: pending
parallel_group: none

## 受理（M8：缺一项或写占位符，pre-commit 直接 BLOCKED）

requirement_quote: 「现在有哪些e2e检查……你不能写进项目记忆里……其他AI工具做这个项目也会再犯，我们要优化自己的AI原生软件工程体系设计」；「e2e 的测试项应该也有核心度，分级，不是每次改动所有的 e2e 都要跑一遍的，要视情况，另外测试用例也应该有更新变化机制，不要搞一堆测试用例。我觉得我们需要讨论一下我们的测试体系」
user_problem: lan 在认知闭环任务中被流程成本卡住：每个代码提交都重跑 333 项全量 e2e（约 7 分钟），纯文档提交也跑全套；submit 的 digest 对账、selftest 残留、断言计数等教训只存在于某个 AI 工具的私有记忆里，换一个工具做这个项目会原样再犯。测试体系缺三样东西：核心度分级、断言与不变量的绑定（更新机制）、防堆积的反压力阀。
out_of_scope: 不动产品代码（server.js / public/ 一行不改）；不删除、不合并、不改写任何既有断言（本轮只打 tag）；不做 CADENCE_FAKE_TODAY 确定性测试日期（D2 已议定暂缓）；不做「按改动语义选择跑哪些测试」（已议定否决，选择机制=按频率分级）；不为覆盖率检查暴露出的无断言 INV 当场补断言（记入 issues.md 挂账）。
acceptance_command: `node _dev/verify.mjs --full` 期望退出码 0（含新增「断言↔不变量覆盖」检查与分级计数行）；`python .agents/gates/gate.py --ci --repo .` 期望退出码 0
stop_conditions: T0 初选超过 120 项，或 T0 单跑耗时不低于 4 分钟（分级收益不成立）；打 tag 需要改动断言本体才能挂上（说明用例结构不支持，先停下重议）；发现无断言的 INV 超过 3 条；gate-selftest 临时副本方案与 gate.py 读真实仓库的方式冲突到无法隔离。

## 目标与范围

- 业务目标与用户可见的成功：工程流程成本下降且可复现——任何 AI 工具按仓库文档操作即可得到同样的纪律，不依赖某个 agent 的记忆。用户可见成功：代码提交验证从约 7 分钟降到约 3 分钟；纯文档提交不跑 e2e；verify 输出分级计数行，文档里的数字从输出复制。
- 范围内（in scope）：
  1. **分级机制**：`_dev/e2e.mjs` 的 `check()` 增加第 4 参 `{tier:'T0'|'T1', inv:'MOD-x/INV-n'|null, feat:'域名'}`；环境变量 `E2E_TIER=core` 时只跑 T0（跳过的单列计数，不得计为通过）；存量 330 个调用点全部打标——T0=锁 P0 不变量（主链路不可用/丢数据/越权可读/认证失效），预计 60~90 项，其余 T1。
  2. **执行节奏**：`_dev/verify.mjs` 支持 `--full`（全量）与 `--core`（仅 T0）；「工作区干净」检查挪到第一位（fail-fast）；`.githooks/pre-commit` 按 staged 路径分级——不触受保护代码路径只跑静态检查（不跑 e2e），触了跑 `--core`；批完成/送审/复核仍必须 `--full`。
  3. **断言↔不变量覆盖**：`verify.mjs` 新增检查项——蓝图 `specs/modules/*.md` 现行 INV（排除删除线）逐条至少被一条断言的 `inv` 引用；每个 `check()` 调用点必须有 `tier` 且 `inv`/`feat` 至少其一非空。
  4. **selftest 隔离**：`_dev/gate-selftest.mjs` 的绕法用例改为在临时副本上变异真实归档契约，finally 之外任何中断都不留 `.agents/archive/` 残留。
  5. **seal 辅助命令**：`.agents/scripts/agent_workflow.py` 新增 `task seal`——由 base_revision..HEAD 生成候选 patch、算 sha256、校验 delivery.md/verdict.md 的 candidate_digest 已回写为该值；用法写进 AGENTS.md §4。
  6. **纪律入仓库**：AGENTS.md §3/§4/§5/§7 更新（分级节奏、计数从 verify 输出复制禁止手数、禁止中途终止验证、isWorkday 守护约定、M7' 取代旧 M7 预留位）；`.agents/templates/task.md` 增加「预计验证成本」字段；`.agents/review-checklist.md` 增加「断言退役/合并评审」项（发版时）。
  7. **版本与蓝图**：version.js bump（0.17.x，纯工程工具链，INV-4 按修复/增强档）+ `specs/modules/tooling.md` 变更行。
- 范围外：见元信息 `out_of_scope`
- 已批准的 L0-L2a 决策：2026-11-19 与 Human 对齐三项——①选择机制=按频率分级（否决按改动语义选择）；②断言↔INV 绑定=一次绑完（存量全部打标）；③实施范围=合为一个 G2 任务；另 D1（纯文档提交跳 e2e）已单独采纳，D2（确定性测试日期）暂缓。
- 受影响的事实归属者与契约：`specs/modules/tooling.md`（验证工具链唯一归属者）、AGENTS.md §3/§4/§5/§7、`_dev/verify.mjs`、`_dev/e2e.mjs`、`_dev/gate-selftest.mjs`、`.agents/scripts/agent_workflow.py`、`.githooks/pre-commit`、`.agents/templates/task.md`、`.agents/review-checklist.md`。

## 风险与权限

- 风险理由（为什么不是 G0）：触及受保护路径（_dev/、.agents/、.githooks/），改变门禁语义（哪些提交跑什么），打标判断错误会静默降低保证——属 G2。
- Human 已决策事项：三项机制决策见「已批准」；T0 判据口径（P0 不变量四类）。
- Worker 不得自行决定的事项：不得删改任何既有断言的语义；T0 名单超出判据的纳入；pre-commit 对受保护路径判定口径的放宽；版本 bump 档位以外的选择。
- 允许的工作区与破坏性操作：仅 Cadence 仓库；测试库副本照常；不动真实库与 8788 实例。
- 停止与上报条件：见元信息 `stop_conditions`

## 验收证据

- 确定性检查：见元信息 `acceptance_command`
- 集成与反向路径：e2e 全量在打标后仍 333/332 项且逐条语义未变（`git diff` 审查只允许新增第 4 参）；`E2E_TIER=core` 反向用例——故意让一条 T1 断言失败，`--core` 仍绿、`--full` 红；故意留一条断言无归属，覆盖检查红；纯文档提交 pre-commit 不跑 e2e、代码提交跑 T0 的用例各一条；gate-selftest 在 kill -TERM 中断后 `.agents/archive/` 无 diff。
- 文档同步（蓝图 / specs）：tooling.md 变更行；AGENTS.md 对应节；adoption-log 不动（非外部方法采纳）。
- 安全、数据、迁移与回滚证据（G3 必填）：不适用（G2）。
