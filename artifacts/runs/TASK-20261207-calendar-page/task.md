# Task Contract — TASK-20261207-calendar-page

## 元信息

task_id: TASK-20261207-calendar-page
contract_version: 2
base_revision: 8c5c603
gate_level: G1
status: PLANNED
owner: Planner
modules: app-ui, version, tooling
sibling_tasks: none
blueprint_impact: pending
parallel_group: none
verification_cost: `node _dev/verify.mjs --full` 约 8 分钟；1600×1000 改前/改后截图各一张

## 受理（M8）

requirement_quote: “另外，我觉得有必要把日历从我的工作单独拎出来作一页”
user_problem: 新版里日历藏在「我的工作」的列表/日历开关后面，每天要看日期安排得先切开关；日历是高频入口，埋一层就多一步，也容易被当成任务列表的附属视图。排查中还发现：v3 每次 `render()` 末尾都 `save()`，只是打开页面就把整库任务回写一遍，阶段被补上 `date/time`，老版日历的日期口径随之改变——看一眼就改数据。
out_of_scope: 不改日历本身的交互（建任务、改状态、拖动、工作日口径）；不动部门页；不改旧版页面；不做多档范围切换。
acceptance_command: `node _dev/verify.mjs --full` 期望退出码 0
stop_conditions: 独立日历页打不开；日历条目与「我的工作」筛选不一致；旧版页面异常；e2e 出现非环境性红——立即停下报告。

## 目标与范围

- 业务目标与用户可见的成功：导航「工作」组里多一个「日历」页，点进去就是整月日历与当天清单；「我的工作」只留列表，不再有列表/日历开关。
- 范围内（in scope）：v3 导航与路由、独立日历渲染、默认落地页可选项、页面标题与说明、**渲染不再触发整库回写**（真库模式只在明确编辑时 `save()`，离线模式保持原样）、版本号与 CHANGELOG、蓝图变更历史、e2e 三条 v3 导航断言 + 一条「访问 v3 不改库」的反向验证。
- 范围外：见元信息 `out_of_scope`。
- 已批准的 L0-L2a 决策：Human 明确要求日历独立成页；两版共存期间只改默认的 v3。
- 受影响的事实归属者与契约：`MOD-app-ui`（v3 导航与日历视图）、`MOD-version`（bump Z）、`MOD-tooling`（e2e v3 导航断言）。

## 风险与权限

- 风险理由：导航结构是高频入口，改错会让日历找不到或与列表筛选不一致。
- Human 已决策事项：日历独立成页；部门页不动。
- Worker 不得自行决定的事项：删掉日历能力、改工作日口径、改部门页、动旧版导航。
- 允许的工作区与破坏性操作：仓库内 `public/v3.html`；不写 `data/workbench.db`。
- 停止与上报条件：见元信息 `stop_conditions`。

## 验收证据

- 确定性检查：见元信息 `acceptance_command`。
- 集成与反向路径：e2e 登录后用 v3 打开 `/`，断言导航出现「日历」、点进去 `#pageTitle=日历`、`#view .cal` 存在、`我的工作` 页不再有列表/日历开关；旧版全量断言仍全绿。另用干净副本载入示例数据，记录 `1012_t4` 的 stages JSON，打开 v3 日历与我的工作后回查：JSON 逐字相同、无 `date/time` 注入。
- 文档同步（蓝图 / specs）：`specs/modules/app-ui.md` 公开行为与变更历史；`version.md` 变更历史。
- 安全、数据、迁移与回滚证据（G3 必填）：不适用；回滚为恢复导航项与我的工作开关。
