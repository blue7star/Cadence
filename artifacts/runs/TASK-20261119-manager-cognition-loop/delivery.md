contract_version: 1
candidate_revision: 2
candidate_digest: 68f9a53618c85dae22c79248bb4711d73b727d81eb83d260892ae881315c5b3b
verify_commands: node _dev/verify.mjs --full; python .agents/gates/gate.py --ci --repo .
not_run: none

# 交付 — 管理者认知闭环（0.17.0）

## 1. 改了什么（四批，各自独立 commit + gate）

| 批 | 提交 | 内容 |
|---|---|---|
| 1 | 45e7edf | 服务端 `stateFor` 任务行补只读 `doneAt`/`createdAt`（完成统计唯一口径=实际完成日期的数据依据）；写侧不变，sync 夹带不落库，存量无日期暴露 null 不编日期 |
| 2 | af9d895 | 今日待办：顶部「等你决策」行（待我接收带接收按钮、待加入带跳转，纯派生不录入）；未完成先→逾期→临期→优先级/时间重排（仅今日视图，不动日历 sortOcc）；前 3 条标「重点」；hint 写明规则；dueRisk 统一口径 + 承接台卡片截止标签同步 |
| 3 | d32227f | 承接台顶部风险提醒条：仅由待接收/待加入项派生（逾期 N 天/剩 N 天/等待 N 天），红>黄>天数降序，点击滚动定位对应卡片并闪烁 |
| 4 | c4bbfb7 | 顶栏「工作报告」一个按钮 → 宽弹窗（900px）：周/月切换 + 预览 + 复制；内容=量化行/本期完成(含达成标准)/项目进展(叶子%)/风险/下期重点/团队吞吐(下属完成数、派发接收率)；周=周一起、月=1日起止于今天；完成按实际完成日落区间；无日期存量单列计数；标注「草稿供审核」与全部口径 |
| 发布 | e55339f | version.js 0.16.1→0.17.0 + CHANGELOG.md 重新生成 + tooling.md 变更行补实 |

未新增导航/模块/录入入口；未改完成口径；未给存量编日期；未新增持久化状态字段；未动冷却器。

## 2. 验证

### 2.1 `node _dev/verify.mjs --full`（批4 提交前，v0.16.1 树上跑批4代码）

```
PASS  语法检查 15 个文件
PASS  版本自检（当前版本有登记、结构合法）  · 通过：当前 v0.16.1，已登记 53 个版本。
PASS  CHANGELOG.md 与 version.js 一致
PASS  契约状态 4 份（交付即须复核，PASS 绑归档提交）
PASS  门禁反面用例（已知绕法全部被拦）  · [通过] 9 种已知绕法全部被拦
PASS  契约门禁反面用例（M1/M8 会拦）  · 通过：26/26 个用例符合预期
PASS  工作区干净（只验已入索引的树）  · 索引即待提交的树
PASS  测试实例在跑（独立测试库，真实库不动）  · v0.16.1 · _dev\.test-db\workbench.db
PASS  测试实例打印了 admin 一次性初始密码
PASS  未改密时重启：初始口令固定为 123456，不轮换；旧密码仍可登录且仍要求改密
PASS  e2e 333 项
PASS  改密 → 真重启 → 管理账号新密码可登录、旧密码失效、且不再打印新初始密码
PASS  重置过的员工密码在重启后仍然有效
[通过] 13 项全绿
```

每批 commit 的 pre-commit 都当场重跑同一套（批4 与发布提交各一次 13 项全绿，见
`_dev/batch4-commit.log` 与提交回显）。e2e 从基线 313 → 333：本任务共新增 20 项断言
（批1 时间戳 4 / 批2 决策行与重排 5 / 批3 风险条 4 / 批4 报告 7）。
复核整改后批2 增加非工作日守护（工作日路径仍 5 项、非工作日路径 4 项——区间项断言仅工作日跑，
非工作日改断逾期结转/完成沉底/红标；总数相应 333/332）。

### 2.2 `python .agents/gates/gate.py --ci --repo .`（批4 提交后）

```json
{"base": "HEAD~1", "checks": [
  {"id": "M1", "state": "PASS", "detail": "TASK-20261119-manager-cognition-loop (G2) admitted, 3 protected paths"},
  {"id": "M8", "state": "PASS", "detail": "受理五字段齐备"},
  {"id": "M3", "state": "PASS", "detail": "4 blueprints updated"},
  {"id": "M2", "state": "PASS", "detail": "1 PASS events bound"},
  {"id": "M4", "state": "PASS", "detail": "version authority: version.js"},
  {"id": "M6", "state": "PASS", "detail": "2 snapshots verified"},
  {"id": "M5", "state": "PASS", "detail": "0 dead links"}], "exit": 0, "status": "pass"}
```

### 2.3 截图自审（1600×1000，walkthrough/）

- `b2-before-today.png` / `b2-after-today.png`：决策行、重排、重点标。
- `b3-before-intake.png` / `b3-after-intake.png` / `b3-after-flash.png`：风险条排序/文案/点击定位闪烁。
- `b4-report-week.png` / `b4-report-month.png`：报告宽弹窗周/月视图——边界任务（11月15日完成）只出现在月报、不出现在周报；存量 51 项单列不混入；口径与草稿标注在页面上。
- 各批走查记录：`b2-walkthrough.md` / `b3-walkthrough.md` / `b4-walkthrough.md`。

## 3. 不完善处（如实列出）

1. **派发接收率不按期过滤**：覆盖可见范围内全部「我发布并指派他人」的任务，不是本期派发子集；口径已写在 UI 上。若要按本期，需要派发时间字段（属新增持久化状态，契约禁止）。
2. **报告预览超一屏**：内容多时弹窗内滚动，footer 靠 sticky；草稿场景以复制为主，可接受。
3. **等待时长口径**：pending 用 createdAt、stageIntake 用 whoAt——都是「进入该状态的时间」的最佳现有代理；若中途改派，createdAt 不变会高估等待。未加状态字段（契约禁止）。
4. **「等你决策」行与承接台风险条同源不同渲染**：决策行是动作入口（接收/跳转），风险条是排序视图；同一数据两套表达已控制在最小，但视觉上仍有重复感。
5. **报告无「本期新增完成 vs 补记完成」区分**：补记（今天改状态、完成日期=今天）与当周真实完成混在一起，口径统一按实际完成日期，界面上已写明。

## 4. 回退

每批独立提交，`git revert` 单批即可；无数据迁移、无 schema 变更（done_at/created_at 列早已存在，本任务只读暴露）。
