# Task Contract — TASK-20261119-manager-cognition-loop

## 元信息

task_id: TASK-20261119-manager-cognition-loop
contract_version: 1
base_revision: d9c195f
gate_level: G2
status: PLANNED
owner: Planner
modules: app-ui, server-api, tooling, version
sibling_tasks: none
blueprint_impact: required
parallel_group: none

## 受理（M8）

requirement_quote: 「你的方案我基本认可，有一点我担心模块堆砌过度，所以希望你再多想想」「不用关注冷却器，做出来我看看」（前序：「我就是想借鉴产品思路，因为我觉得我们的产品思路设计做的好不够深。请你给出借鉴优化方案方案，并给出优化理由。另外你说的口径冲突我觉得不是问题。」）

user_problem: 管理者每天打开工作台，「今天先决策什么」要靠自己去承接台翻：今日待办只按优先级/时间排，待我接收/待加入的决策项不在首屏；承接台里逾期、久等项和正常项平铺，没有风险排序；周/月向上汇报与自我复盘没有蒸馏产物，靠手工拼。缺的是「认知闭环」，不是更多模块。

out_of_scope: 不新开导航/模块/录入入口；不改日历 sortOcc 与导出列；完成统计唯一口径=实际完成日期（task.done_at / 叶子 doneAt 最大值），不引入按截止归属；存量已完成但无 done_at 的任务不编日期；不做冷却器相关任何事；报告只作草稿预览+复制，不落新表、不做发送/审批；等待时长只用现有 createdAt/whoAt，不加状态字段。

acceptance_command: node _dev/verify.mjs --full（期望退出码 0）

stop_conditions: ① 实现需要新增导航、独立模块或新录入/管理入口；② 需要改完成口径或给存量数据编日期；③ 需要新增持久化状态字段；④ 需要偏离已批准默认阈值；⑤ e2e/gate 失败且原因超出本契约范围。

## 目标与范围

- 业务目标与用户可见的成功：1 净新增（报告生成）+ 2 现有界面增强（今日待办、承接台）+ 1 贯穿原则（口径显式化）。一个问题只在一个已有界面回答，同一份数据不做两套渲染。
- 已批准默认阈值（必须写在 UI 上）：逾期≥3 天红、否则黄；临期≤3 天黄；等待>3 天黄、>7 天红。Top3「重点」纳入待我接收/决策行。团队吞吐（下属完成数、派发接收率）纳入报告并标注口径。
- 范围内（分四批，每批独立 commit + gate）：
  - 批1 服务端：stateFor 的 tasks 映射补只读 `doneAt: r.done_at||null`、`createdAt: r.created_at||null`（server.js 约 697-720）。客户端 sync 不得写这两字段（upsertTask 现状即服务端说了算，需 e2e 反向断言）。ownRows 显式列字段，不回传。
  - 批2 今日待办：列表卡顶部「等你决策」行（S.intake 带接收按钮、S.stageIntake 带跳转承接台按钮，派生不录入）；任务行重排=未完成先→逾期→临期≤3 天→优先级/时间（仅今日视图新排序函数，不动 sortOcc）；合并序列前 3 条未完成标「重点」；hint 写明排序与重点规则；计数仍只算任务。
  - 批3 承接台：顶部风险条，仅由待接收/待加入项派生；原因文案（逾期 N 天/剩 N 天/等待 N 天）+ 严重度排序（红>黄>天数降序）；点击滚动定位对应卡片并闪烁（复用 flash 模式）；等待时长 pending 用 createdAt、stageIntake 用 whoAt。
  - 批4 报告：顶栏一个按钮→宽弹窗，周/月切换+预览+复制；内容=量化行/本期完成（含达成标准）/项目进展（叶子%）/风险/下期重点；周=周一起、月=1 日起，止于今天；完成按实际完成日落在区间；无日期存量完成单列计数不编日期；标注「草稿供审核」与口径说明。
- 范围外：见元信息 out_of_scope。
- 受影响的事实归属者与契约：specs/modules/app-ui.md、server-api.md、tooling.md、version.md；version.js bump 0.17.0（新能力成批）+ CHANGELOG。

## 风险与权限

- 风险理由（为什么不是 G0）：state 接口形状变化（G2 接口契约）+ 三处用户可见排序/口径表达，需蓝图同步与独立复核。
- Human 已决策事项：精简形态（1+2+1）；阈值默认值；完成口径唯一；报告=草稿；不关注冷却器。
- Worker 不得自行决定的事项：新增模块/导航/录入入口；改口径；编存量日期；改阈值；报告持久化或发送。
- 允许的工作区与破坏性操作：server.js、public/app.js、public/index.html、_dev/e2e.mjs、version.js、CHANGELOG.md、四份蓝图、本 run 目录、.agents/review-checklist.md；不 --no-verify；不做破坏性 git；验证只用 _dev/.test-db 副本。
- 停止与上报条件：见元信息 stop_conditions。

## 验收证据

- 确定性检查：node _dev/verify.mjs --full 退出 0；每批 commit 后 python .agents/gates/gate.py --ci --repo . PASS。
- 批1：/api/state 任务含 doneAt/createdAt；客户端 sync 夹带 doneAt/createdAt 不改变库值（直查 DB 对账）。
- 批2：e2e 断言决策行存在且带接收动作、逾期行排在临期/普通前、前 3 条未完成带重点标、hint 含规则文案；1600 视口截图自审留痕 .agents/review-checklist.md。
- 批3：e2e 断言风险条按红>黄排序、文案含天数、点击后目标卡片 flash；截图自审。
- 批4：e2e 断言弹窗周/月切换预览变化、本期完成只含实际完成日在区间内的任务、无日期存量完成不混入、复制按钮存在；截图自审。
- 文档同步：四份蓝图变更历史引用本 task_id；version 0.17.0 登记 + CHANGELOG 一致。
- 独立 Reviewer（新上下文子代理）verdict.md；交付含 commit 号、验证方式、不完善处。