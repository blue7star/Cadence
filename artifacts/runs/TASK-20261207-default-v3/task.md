# Task Contract — TASK-20261207-default-v3

## 元信息

task_id: TASK-20261207-default-v3
contract_version: 4
base_revision: 314ef48
gate_level: G1
status: PLANNED
owner: Planner
modules: server-api, app-ui, tooling, version
sibling_tasks: none
blueprint_impact: pending
parallel_group: none
verification_cost: `node _dev/verify.mjs --full` 约 8 分钟；提交后 `gate.py --ci` 约 5 秒

## 受理（M8）

requirement_quote: “现在默认使用新版页面”
user_problem: 打开工作台根地址落到的还是旧版页面，要看新版得每次手敲 /v3；试点期入口不统一，人容易走错页面、把新版的问题记到旧版头上。
out_of_scope: 不改 v3 的界面与同步逻辑；不删旧版页面与旧版接口；不迁移书签；不改登录、权限与数据表。
acceptance_command: `node _dev/verify.mjs --full` 期望退出码 0
stop_conditions: 新入口 401、白屏或资源 404；旧版 /old 打不开；e2e 出现非环境性红；真库读写出现异常——立即停下报告。

## 目标与范围

- 业务目标与用户可见的成功：打开 `http://localhost:8788` 直接就是 v3 新版界面；旧版仍可从 `/old`（以及 `/index.html`）打开对照。
- 范围内（in scope）：`serveStatic` 的根路径映射、`/old` 别名、e2e 页面入口改指旧版并补默认入口断言、版本号与 CHANGELOG、蓝图与开发文档同步。
- 范围外：见元信息 `out_of_scope`。
- 已批准的 L0-L2a 决策：Human 明确选择「改默认入口：根地址直接进 v3」（本轮澄清选项）。
- 受影响的事实归属者与契约：`MOD-server-api`（静态路由公开行为）、`MOD-app-ui`（默认页面归属）、`MOD-tooling`（e2e 入口常量）。

## 风险与权限

- 风险理由：根地址是所有人的第一入口，映射错了整站打不开；旧版仍被 e2e 全量套件与部分用户书签依赖。
- Human 已决策事项：默认入口切到 v3；旧版保留，不删。
- Worker 不得自行决定的事项：删旧版页面、改 `/api/v3/*` 语义、改登录与权限、动 `data/` 真库。
- 允许的工作区与破坏性操作：仓库内改动；不写 `data/workbench.db`；重启 8788 服务仅为让新路由生效。
- 停止与上报条件：见元信息 `stop_conditions`。

## 验收证据

- 确定性检查：见元信息 `acceptance_command`。
- 集成与反向路径：e2e 断言 `/` 返回 v3 页面、`/old` 与 `/index.html` 返回旧版页面；旧版全量套件改从 `/index.html` 进入后必须全绿。
- 文档同步（蓝图 / specs）：`specs/modules/server-api.md` 公开行为 + 变更历史；`app-ui.md`、`tooling.md` 变更历史；`DEVELOPMENT.md` 目录与入口说明；`README.md` 入口说明。
- 安全、数据、迁移与回滚证据（G3 必填）：不适用（无表结构与数据迁移）；回滚 = 把 `serveStatic` 的根映射改回 `index.html`。
