# Verdict — TASK-20261119-manager-cognition-loop

> Reviewer 输出即不可改证据；Planner 原样落盘后由 `gate.py` 封存。字段改动需同步 `schemas/verdict.json`。

## 身份（机器读）

task_id: TASK-20261119-manager-cognition-loop
contract_version: 1
candidate_revision: 1
candidate_digest: 由 task submit 封存（HEAD=42a11f6）
base_revision: d9c195f
reviewer: Reviewer
reviewer_context: reviewer-subagent-20261119
worker_context: worker-main-session
attempt: 1
verdict: PASS
max_severity: P2
evidence_status: COMPLETE
not_run_count: 0
supersedes: none

## max_severity 量表（就地定义，不依赖外部文件）

- `P0` 主链路不可用或数据错误：用户可见的核心流程失败、写入错数据、越权可读。
- `P1` 功能不可用但可绕过：某入口失效且无替代路径。
- `P2` 语义偏差与风险项：契约边界、错误码、对账口径不一致，或存在明确隐患但当前不触发。
- `P3` 体验与可维护性问题：命名、日志、性能余量。
- `NONE` 本次无 finding。

## 独立性

- 独立声明：本复核由未参与实现的独立子代理上下文（reviewer-subagent-20261119）完成；未读取实现过程的会话私有信息，全部结论基于磁盘上的权威文件与本人重跑的命令。
- 本次读取的项目权威（文件 + 章节）：
  - `artifacts/runs/TASK-20261119-manager-cognition-loop/task.md`（全文：受理五字段、范围内/外、已批准阈值、stop_conditions、验收证据）
  - 同目录 `delivery.md`、`walkthrough/b2|b3|b4-walkthrough.md`、`events.jsonl`
  - `AGENTS.md`（§1-§7）、`.agents/review-checklist.md`（A-D）、`.agents/templates/verdict.md`、`.agents/issues.md`（fail_source 表）
  - `specs/modules/app-ui.md / server-api.md / tooling.md / version.md` 本任务变更行
  - 代码：`git diff d9c195f..HEAD` 全量（server.js / public/app.js / public/index.html / _dev/e2e.mjs / version.js / CHANGELOG.md / specs/）
  - 交叉验证读到的现状代码：`public/app.js`（occOn/sortOcc/buildIntake/buildStageIntake/taskProg/isWorkday/openModal/click 分发）、`server.js`（stateFor 697-724、stagesWithChild/childDoneAt 445-504、upsertTask done_at 写侧 1156-1196、导出完成日期列 2041-2060）、`.agents/gates/gate.py`（check_m2/read_events 233-275、746-847）
- 已核对的 Task Contract 与 delivery 摘要：契约四批逐条对照代码与 e2e（见「判定理由」）；delivery 声称的提交号（45e7edf/af9d895/d32227f/c4bbfb7/e55339f/42a11f6）、e2e 333 项、13 项全绿、截图文件均逐一核实，两处数字不符见 Findings F2/F3。

## Findings

| ID | Severity | Class（fail_source） | Evidence | Required route |
|---|---|---|---|---|
| F1 | P2 | testcase_gap | 批2 新增断言「今日重排」「前 3 条未完成标重点」的夹具 SOON（start=T0,end=T0+2）/NORM（end=T0+10）是跨天区间项，而 `occOn`（public/app.js:486,496）在非工作日不铺区间条目、`overdueCarry` 只结转已过期项——周末跑 `verify --full` 时这两条断言必红（`idx(SOON)=-1` 使 `idx(OV)<idx(SOON)` 为假）。套件在 e2e.mjs:425-431 已有 isWk 守护先例，本批未加。今天（周四）不触发，属明确隐患 | 改 e2e 夹具为非工作日安全（SOON/NORM 改单日项，或加 isWk 守护），不改产品代码 |
| F2 | P3 | impl_bug | delivery.md §2.1 与 specs/modules/tooling.md 变更行称「e2e 基线 314 → 333，新增 19 项（批1 4/批2 5/批3 3/批4 7）」；实测：基线 `_dev/baseline-20261119.log` 为 313 项，diff 新增 check() 共 20 项（批3 实为 4 项：排序/文案/阈值口径/点击闪烁），b3-walkthrough.md:20 自记「326 项全绿中的本批 4 项」与 313+4+5+4+7=333 自洽，delivery 与自身走查矛盾（低报，不影响证据真实性） | 更正 delivery.md 与 tooling.md 计数为「20 项（批3 4 项），313→333」 |
| F3 | P3 | impl_bug | delivery.md §2.3 引用截图 `b3-intake-flash.png`，walkthrough/ 目录实际文件为 `b3-after-flash.png`（其余 6 张与清单一致） | 更正 delivery.md 文件名 |
| F4 | P3 | impl_bug | 「还有 N 项」链接是全应用唯一的 `<a href="#">`（public/app.js:968），click 分发（app.js:3331-3339）不 preventDefault，点击会把 `#` 写进 URL；视图切换本身正常，纯瑕疵 | 给该链接加 preventDefault 或改用 button 样式 |

## 证据重建与残余风险

- 重跑的命令、退出码与原始证据路径：
  1. `node --no-warnings _dev/verify.mjs --full`（HEAD=42a11f6 工作树，复核人本人执行，15:00:44–15:06:08）——**退出码 0**（execution.json: `status:"exited", exitCode:0, outputComplete:true`）。13 项原始输出：
     ```
     PASS  语法检查 15 个文件
     PASS  版本自检（当前版本有登记、结构合法）  · 通过：当前 v0.17.0，已登记 54 个版本。
     PASS  CHANGELOG.md 与 version.js 一致
     PASS  契约状态 4 份（交付即须复核，PASS 绑归档提交）
     PASS  门禁反面用例（已知绕法全部被拦）  · [通过] 9 种已知绕法全部被拦
     PASS  契约门禁反面用例（M1/M8 会拦）  · 通过：26/26 个用例符合预期
     PASS  工作区干净（只验已入索引的树）  · 索引即待提交的树
     PASS  测试实例在跑（独立测试库，真实库不动）  · v0.17.0 · _dev\.test-db\workbench.db
     PASS  测试实例打印了 admin 一次性初始密码
     PASS  未改密时重启：初始口令固定为 123456，不轮换；旧密码仍可登录且仍要求改密
     PASS  e2e 333 项
     PASS  改密 → 真重启 → 管理账号新密码可登录、旧密码失效、且不再打印新初始密码
     PASS  重置过的员工密码在重启后仍然有效
     [通过] 13 项全绿
     ```
  2. `python .agents/gates/gate.py --ci --repo .`——**退出码 0**，`"status": "pass"`：M1/M8/M3 `no protected path changed`（HEAD 为 docs 提交）、M2 `1 PASS events bound`、M4 `version authority: version.js`、M6 `2 snapshots verified`、M5 `0 dead links`。
  3. 补跑 `python .agents/gates/gate.py --ci --repo . --base HEAD~2`（覆盖发布提交 e55339f 的受保护改动）——**退出码 0**，`"status": "pass"`：M1 `TASK-20261119-manager-cognition-loop (G2) admitted, 2 protected paths`、M8 `受理五字段齐备`、M3 `4 blueprints updated`。
  4. 跑后 `git status --short` 为空：门禁反例用例对 `.agents/archive/contracts/` 的临时改写已正确还原，无残留。
- 与 Worker 证据的差异：Worker 的 13 项全绿记录在 v0.16.1 树（批4 提交前）+ 发布提交 pre-commit（v0.17.0）；本人在 v0.17.0 完整树重跑，13 项与 e2e 333 项一致复现，无断言被放宽（`git diff d9c195f..HEAD -- _dev/e2e.mjs` 只有新增，无删改既有断言）。差异点：① delivery/tooling 的「新增 19 项（批3 3）」与实测 20 项（批3 4）不符（F2）；② delivery 截图清单一个文件名不符（F3）；③ delivery §2.2 的 gate 输出中 `M2: 1 PASS events bound` 经核 gate.py check_m2/read_events 属账本全局计数（来自历史任务 TASK-20261117 的 PASS 事件），本任务的 PASS 事件在 verdict 提交后才追加——非造假，但读者易误读为本任务已有 PASS 证据。
- NOT_RUN 清单：none
- 残余风险：
  1. F1：周末/节假日执行 `verify --full`（含 pre-commit）将因批2 两条断言退出 1；工作日无影响。
  2. `overdueCarry` 使「今日待办 X/N」的 N 含逾期结转项（分母语义较基线变宽）——这是契约「逾期排在前面」成立的必要前提，已写入 app-ui.md 蓝图与 hint，属已声明的口径变化，非未声明偏差。
  3. 派发接收率不按期过滤、等待时长用 createdAt 代理（中途改派会高估）——delivery §3 已如实披露，契约禁止加状态字段，接受。
  4. 团队吞吐的「下属完成数」未像本人完成那样排除 stageRef 镜像行（下属加入我派的分段后勾完成会计入其完成数）——口径行未细分，语义可辩护，建议后续在 UI 口径里点一句。
- 判定理由：契约逐项核过——① 入口形态：仅今日视图内一个决策块、承接台顶部一条风险条、顶栏一个按钮（index.html diff 无导航项），无新模块/录入入口，`intake-accept`/`go` 均复用既有分发；② 完成统计唯一口径=实际完成日期：`effDoneAt`（有阶段取叶子 doneAt 最大值、无阶段取任务 doneAt）与 server.js 导出列（2041-2060）同算法——派出去的段经 `stagesWithChild` 读侧已派生为 `childDoneAt`（含 updated_at 兜底），两侧一致；未引入按截止归属；③ 存量无日期：state 暴露 null、报告单列计数「另有 N 项…未计入（不编日期）」，e2e 有直插 done_at=NULL 行的断言；④ 阈值=批准值（≥3 红/否则黄、≤3 黄、>3 黄/>7 红）且写在承接台风险条 hint 与报告口径行的可见文案上；⑤ sortOcc/occOn、导出 27 列、持久化 schema 均未动（server.js diff 仅 stateFor +4 行只读暴露；写侧 done_at 只由状态迁移、created_at 只由 INSERT，e2e 直调 /api/sync 夹带 2020 日期做反向对账）；⑥ 四份蓝图变更行与代码事实逐条吻合，version.js 0.17.0 登记与 CHANGELOG 一致（verify 机器核验）；⑦ e2e 新增 20 项断言逐条审为真实覆盖，无恒真断言（边界任务期望值由 Node 按同口径独立算出、`idx(OV)>=0` 防负下标、存量计数用正则要求 ≥1 项）。两条确定性检查由复核人独立重跑均退出码 0。功能、契约、证据三者成立；F1 为不当前触发的门禁隐患、F2-F4 为文档/体验小疵，均不阻断验收——**PASS，max_severity=P2**。

## 业务语义（仅 G3）

- 不适用（本任务 G2）。
