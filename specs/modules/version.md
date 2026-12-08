# MOD-version · 版本

paths: version.js

## 职责
版本号与每版更新内容的唯一归属者，并产出人读的 `CHANGELOG.md`。

## 公开行为
- `version.js` 导出 `SEMVER` 与 `CHANGELOG`；服务端 require 它，前端经 `/api/version` 取，`public/changelog.js` 只做展示。
- 命令：`node version.js`（打印版本串）、`--check`（自检）、`--write`（生成 CHANGELOG.md）、`--json`（调试）。

## 不变量
- `SEMVER` 是唯一版本源，且必须是 `CHANGELOG` 里最新的键。
- `INV-4 版本号按 semver 本义递增`：修复 bump Z、新能力 bump Y、破坏性变更 bump X（0.x 阶段的破坏性变更可用 Y）。登记在 `version.js` 并跑 `--write`；拒绝点：`verify.mjs` 的「版本自检」；反例：`node version.js --check` 在 `SEMVER` 未登记时退出非 0。

## 依赖与边界
- 可被 `server.js`、`_dev/verify.mjs` require。
- 禁止：别处硬编码版本号字面量；手改 `CHANGELOG.md`。

## 变更历史
| task_id | commit | verdict_digest | 摘要 |
|---|---|---|---|
| — | 迁移自 `docs/modules.md` | — | 初始蓝图，历史见 git |
| TASK-20261109-gate-hardening | 见 git | — | 新增 `paths: version.js`：模块归属由蓝图声明 |
| TASK-20261110-auth-export | 见 git | — | 0.9.0：认证与导出、独立管理账号；版本权威仍是 `version.js`（`--check` / `--write`） |
| TASK-20261111-stage-interval | 见 git | — | 0.9.2：阶段区间校验按「区间相交」重判，跨年排期不再误报；补 INV-4（用户可见的修复必须 bump Z） |
| TASK-20261116-year-routine | 见 git | — | 0.10.0：常规工作新增「年常规」（新能力 → Y 位）；`rule.cycle` 白名单与年节点 `monthNo` 校验同步进 CHANGELOG |
| TASK-20261112-rules-conflicts | 见 git | — | INV-4 改为 semver 三档口径：修复 bump Z、新能力 bump Y、破坏性 bump X（0.x 可用 Y）；删除「用户可见变化一律 bump Z」 |
| TASK-20261112-rules-dedup | 见 git | — | 删除「分组只能四类」与「CHANGELOG 逐字一致」两条，均由 `version.js --check` 与 `verify.mjs` 自动校验；保留 SEMVER 唯一源与 INV-4 |
| TASK-20261112-temp-daytime | 见 git | — | 0.9.3：今日待办快速录入条可选日期；用户可见变化按 INV-4 bump Z |
| TASK-20261112-quick-entry-b | 见 git | — | 0.9.4：录入条改一句话形态（日期 chip、时间图标、将建到提示、记住日期） |
| TASK-20261113-quick-detail | 见 git | — | 0.9.5：录入条按钮改为打开完整弹窗并预填，回车仍直接建 |
| TASK-20261113-export-temp | 见 git | — | 0.9.6：导出纳入临时任务；用户可见变化按 INV-4 bump Z |
| TASK-20261116-stage-dispatch-nesting | 见 git | — | 0.11.0：阶段派发落地为子专项（接收生效、可撤回/改派、三层封顶），完成态改为单向上汇总；新能力按 INV-4 bump Y |
| TASK-20261117-false-render-fix | 见 git | — | 0.11.1：专项卡片阶段行的 false 渲染修复；用户可见缺陷按 INV-4 bump Z |
| TASK-20261117-stage-top-who | 见 git | — | 0.12.0：一级阶段行直接选人、一步派成待接收子专项；新能力按 INV-4 bump Y。0.12.1：自动子段撤回后一级入口未恢复的完整性缺口，按修复 bump Z |
| TASK-20261117-admin-fixed-password | 见 git | — | 0.13.0：管理账号初始口令固定 123456、重启不轮换；口令策略变更按 INV-4 bump Y |
| TASK-20261118-temp-done-date | 见 git | — | 0.14.0：临时任务新增完成日期（落库 + 导出第 14 列）；新能力按 INV-4 bump Y |
| TASK-20261118-stage-overlap-and-create-who | 见 git | — | 0.15.0：阶段行选人入口扩到发布弹窗/添加阶段/加子任务；同层阶段允许重叠；新能力按 INV-4 bump Y |
| TASK-20261118-narrow-stage-row | 见 git | — | 0.15.1：窄屏阶段行折行与下拉限宽（用户可见缺陷修复，bump Z） |
| TASK-20261118-perspective-export-range | 见 git | — | 0.16.0：上级一层透视（负责人 + 下属阶段计划）与导出时间范围；新能力 bump Y |
| TASK-20261118-flatten-dispatch-mirror | 见 git | — | 0.16.1：整段派一人不再生成同名子段（用户可见的重复信息修复，行为不变更能力边界，bump Z）；老数据幂等迁移 |
| TASK-20261119-manager-cognition-loop | 见 git | — | 0.17.0：管理者认知闭环（报告生成 + 今日待办/承接台增强 + 口径显式化），新能力成批按 INV-4 bump Y；CHANGELOG 同步 |
| TASK-20261119-test-system-v2 | 见 git | — | 0.17.1：测试体系 v2（纯工程工具链改动，用户可见行为不变，按 INV-4 修复/增强档 bump Z）；`version.js --write` 由提交前统一重生成 CHANGELOG |
| TASK-20261207-default-v3 | 见 git | — | 0.17.2：默认入口切到 v3（用户可见的口径变更，bump Z）；CHANGELOG 同步 |
| TASK-20261207-calendar-page | 见 git | — | 0.17.3：日历从「我的工作」独立成页（用户可见的导航变化，bump Z）；CHANGELOG 同步 |
| TASK-20261207-m6-portable-snapshot | 见 git | — | 0.17.4：门禁 M6 历史快照路径与换行尾复核（纯工程工具链修复，用户可见行为不变，bump Z）；CHANGELOG 同步 |
| TASK-20261207-v3-cat-tree-persist | 见 git | — | 0.17.5：v3 分类树可持久化、树主人可维护、部门页显示空分类（用户可见的新能力，bump Z）；CHANGELOG 同步 |
| TASK-20261207-v3-routine-calendar-ui | 见 git | — | 0.17.6：v3 常规收成系列一行、日历前后铺开、模板段数可见、详情删除置顶与阶段同级编号；常规详情分「本期 / 规则设置」，规则页可改周期与模板段并重排未完成期（bump Z）；CHANGELOG 同步 |
| TASK-20261207-v3-routine-calendar-ui | 见 git | — | 0.17.7：生产环境收起「切换身份（原型演示用）」与「重置演示数据」，演示能力由服务端 `CADENCE_DEMO=1` 控制（修复误把真库当原型的入口，bump Z）；CHANGELOG 同步 |
| TASK-20261207-v3-routine-calendar-ui | 见 git | — | 0.17.8：今日只列今天/逾期/已开工，常规按阶段并写明时间；日历阶段圆点只改本段；当期按周期锚点选取、最早欠着按阶段日期；达成率只算已到期期次；dev 测试条真实切会话（bump Z）；CHANGELOG 同步 |
