# Task Contract — TASK-20261207-v3-beta

## 元信息

task_id: TASK-20261207-v3-beta
contract_version: 2
base_revision: d39d778
gate_level: G2
status: PLANNED
owner: Planner
modules: server-api, app-ui, tooling
sibling_tasks: none
blueprint_impact: pending
parallel_group: none
verification_cost: node --check 两个文件 + v3verify 冒烟，约 3 分钟

## 受理（M8）

requirement_quote: “这个产品定义为cadence的新版本，请帮我完成改造升级，尽可能去提前发现可能存在的问题”
user_problem: v2.5 原型只写 localStorage，无法接原版 Cadence 的真库；换人、并发和权限都没有落点，用户不敢拿去试点。
out_of_scope: 不改原版表结构与权限模型；不迁原型 localStorage 数据；不做全员上线；不补备注/标签/检查项等模型缺口。
acceptance_command: node --check server.js && node --check v3.js，期望退出码 0
stop_conditions: 生产库不可连接、数据异常或出现跨用户写入时立即停下报告，不继续写库。

## 目标与范围

- 业务目标：v3 页面跑在原版服务端上，读写同一套 SQLite 库；旧版 `/` 不受影响。
- 范围内：`GET /api/v3/state`、`POST /api/v3/sync`、`/v3` 静态映射、v3 前端登录门与只读他人、行政 CSV 导入脚本。
- 范围外：见元信息 `out_of_scope`。
- 已批准决策：只加适配层，不动原版 `stateFor / upsertTask / applySync` 的语义。
- 受影响的事实归属者：原版服务端（库与权限）、v3 前端（展示与提交）。

## 风险与权限

- 风险理由：新界面直接写生产库，映射错误会改标题/状态/段；并发保存可能互相覆盖。
- Human 已决策事项：v3 作为新版本试点，不是全员替换。
- Worker 不得自行决定的事项：改表结构、放宽 `upsertTask` 的 owner 校验、跳过 `meta.rev`。
- 允许的工作区：`Cadence/` 仓库内；生产库只读验证，写操作先在测试副本。
- 停止与上报条件：见元信息 `stop_conditions`。

## 验收证据

- 确定性检查：`node --check server.js && node --check v3.js`。
- 集成与反向路径：`v3verify.mjs` 覆盖原样 sync、改名、新建、删除、旧 rev 409；`probe_login.mjs` 覆盖未登录 401 与登录成功。
- 文档同步：`specs/modules/server-api.md`、`app-ui.md`、`tooling.md` 追加本任务行。
- 安全、数据、迁移与回滚：只写 `owner_no=我` 的任务；冲突返回 409；回滚为撤掉 `/v3` 路由并保留旧版 `/`。

