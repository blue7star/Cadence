# Task Contract — TASK-20261207-v3-cat-tree-persist

> 由 Planner 写；`gate.py` 的 M1/M8/M3 读本文件。字段名改动需同步 `schemas/task.json` 与 `gates/gate.py`。

## 元信息

task_id: TASK-20261207-v3-cat-tree-persist
contract_version: 1
base_revision: 00beaa7
gate_level: G2
status: IN_PROGRESS
owner: Planner
modules: server-api, app-ui, tooling, version
sibling_tasks: none
blueprint_impact: required
parallel_group: none
verification_cost: `node _dev/verify.mjs --full` 约 8 分钟；另用 8799 测试库做分类写回/只读集成验收约 2 分钟

## 受理（M8：缺一项或写占位符，pre-commit 直接 BLOCKED）

requirement_quote: |
  「按照人力的任务，帮助搭建一般分类树」
  「该做就做」

user_problem: |
  v3 里已经有 005822 的 43 节点人力资源分类树，但分类树的增删改只改前端
  `S.cats`，`/api/v3/sync` 不落库，刷新就回到旧树；部门页分类卡只列「已有任务」
  的根，空分类（这次搭的招聘/薪酬/社保等）看不到；树的主人 005822 是成员角色，
  没有「管理分类」入口。结果是树能看不能用、不能维护，等于一次性数据。

out_of_scope: |
  不做跨部门共享树的后台权限模型，不做组织层级/职级改造，不做分类批量导入，
  不改 `cat` 表结构，不恢复旧版设置页的分类树维护，不动其他部门已有分类。

acceptance_command: |
  node _dev/verify.mjs --full
  期望退出码 0；另用真实库/测试库核对：
  - `/api/v3/sync` 后 `cat` 表新增/改名/删除生效；
  - 树主人能在 v3 打开「管理分类」并保存；
  - 部门页分类卡能显示 0 任务的根。

stop_conditions: |
  若分类写入必须放宽到「可改别人树」才能实现，停；若 e2e 出现与本改动无关的
  红且无法归因，按 AGENTS.md 第 6 节停下上报，不反复重跑碰绿。

## 目标与范围

- 业务目标与用户可见的成功：
  1. 树主人（如 005822）在部门页能看到完整分类树，并能打开「管理我的分类」改名、加一级、加事项、删除；保存后刷新不丢。
  2. 同部门同事能看到、能选用这棵树，但打开管理弹窗是只读，不能改别人的节点。
  3. 部门页显示 0 任务的一级/事项，不再只显示有任务的那几根。
- 范围内（in scope）：
  - `v3.js`：同部门分类并入 `S.cats`，带 `own/by/sort`；`deptCat` 只含本部门；`/api/v3/sync` 持久化 `cats[]`，只 upsert/delete 自己名下且未被引用的节点。
  - `server.js`：`/api/v3/sync` 传入 `upsertCat`。
  - `public/v3.html`：部门页完整分类树卡；树主人可编辑；非树主人只读；编辑按钮只对 `own` 出现。
  - `_dev/e2e.mjs`：INV-8 的正反路径。
  - 版本 0.17.5、CHANGELOG、蓝图与受保护面同步。
- 范围外：见元信息 `out_of_scope`。
- 已批准的 L0-L2a 决策：
  - 分类树仍按人分树，不做部门共用写入口；同部门可读可选。
  - 写入只认 `owner_no=我`，不借一次 sync 改别人的树。
  - 删除只删自己且未被 task/rule 引用的节点，宁可留空节点不弄丢挂账。
- 受影响的事实归属者与契约：
  - `specs/modules/server-api.md`：`paths` 增加 `v3.js`，新增 INV-8。
  - `specs/modules/app-ui.md`：新增 v3 分类树公开行为。
  - `specs/modules/version.md`：0.17.5 记录。
  - `.agents/gates/protected.json`：`v3.js` 纳入受保护面。

## 风险与权限

- 风险理由（为什么不是 G0）：新增数据库写入路径与跨人可见性判定，误写会改别人的分类树；属于 G2「接口形状/身份与可见性」。
- Human 已决策事项：用户明确说「该做就做」，不再只报限制；要求树能维护、空分类可见。
- Worker 不得自行决定的事项：不得把写入放宽到别人的树；不得按人批量复制同一棵树；不得改 `cat` 表结构；不得伪造独立复核 verdict。
- 允许的工作区与破坏性操作：只改仓库内上述文件；测试库用 `VACUUM INTO` 复制真实库，不直接改真实库；生产 8788 仅在验证通过后重启。
- 停止与上报条件：见元信息 `stop_conditions`。

## 验收证据

- 确定性检查：见元信息 `acceptance_command`。
- 集成与反向路径：
  - 8799 测试库：005822 登录后可编辑 43 节点；改名/加根/删根写回 `cat` 表；刷新后仍在；005282 打开只读、0 个编辑按钮。
  - e2e：`v3 分类树：树主人能看到自己的树和管理入口`、`树主人打开是可编辑态`、`新增一级项目能保存`、`刷新后新增节点还在`、`删除只删自己的空节点`、`同部门非树主打开是只读`（INV-8）。
- 文档同步（蓝图 / specs）：`server-api.md`、`app-ui.md`、`version.md`、`protected.json`。
- 安全、数据、迁移与回滚证据（G3 必填）：不涉及表结构迁移；真实库写前已有备份 `data/backups/workbench-20261207-before-hr-cats.db` 与 `workbench-20261207-before-hr-renumber.db`。

## 交付

- 改动文件：
  - `v3.js`：`buildState` 并入同部门分类树，`cats[]` 带 `own/by/sort`，`deptCat` 只含本部门；`sync` 对 `cats[]` 只 upsert 自己名下节点，只删自己、未提交且未被 task/rule 引用的节点。
  - `server.js`：`/api/v3/sync` 传入 `upsertCat`。
  - `public/v3.html`：部门页新增完整分类树卡（0 任务节点也显示）；「管理我的分类」双态（树主人可编辑，同部门非树主人只读）；改名/加一级/加事项/删除只对 `own` 出现；新增节点写 `own/by/sort`。
  - `_dev/e2e.mjs`：新增 6 条 INV-8 断言（入口、可编辑态、新增保存、刷新仍在、删除、同部门只读）。
  - `.agents/gates/protected.json`、`specs/modules/server-api.md`、`specs/modules/app-ui.md`、`specs/modules/version.md`、`version.js`、`CHANGELOG.md`：受保护面、蓝图、INV-8、0.17.5 同步。
- 集成验收（8799 测试库，`VACUUM INTO` 复制真实库）：
  - 005822：`S.cats` 43 个、`own` 43、部门根 9；「管理我的分类」43 行、可编辑按钮 43；改名写回 `cat` 表；新增一级项目写回并在刷新后仍在；删除空节点后库中消失。
  - 005282：同一棵树打开为「只读」，43 行、0 个编辑按钮，提示「这套树属于 兰明鉴，只有本人能改」。
  - 测试库已清理，未改真实库；截图见本目录 `walkthrough/`。
- 已知限制：仍是按人分树 + 同部门可读可选，不做部门共用写入口；一个部门若多人各建一棵树，部门页会显示多套根（已避免批量复制同一棵树）；`cat` 表结构与真实库数据不在本次代码提交内。
- 验证结果：
  - `node _dev/verify.mjs --fast`：7 项全绿（打标 343：T0 79/T1 264）。
  - `node _dev/verify.mjs --full`：**14 项全绿**；`===== 合计 346 项（T0 85 / T1 261），失败 0 项 =====`。
  - 全量过程中把日历「格子显示阶段名」的 e2e 锚点从「按 S.tasks 猜第一个段」改为「从实际露出的阶段 chip 反查」：真实库任务变多后，一格只铺 8 条，排到第 9 条的段本来就不在 DOM 里，原锚点会把「没渲染」误判成「阶段名写错」；这是测试夹具修正，不改日历实现。

## 复核

（独立上下文复核后填；本上下文不写 PASS。）
