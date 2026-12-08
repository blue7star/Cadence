# MOD-tooling · 花名册导入与自检门禁

paths: _dev/, import-emp.js, tools/, .agents/gates/, .agents/templates/, .agents/scripts/, .agents/schemas/, .agents/README.md, .agents/SPEC.md, .agents/review-checklist.md, .githooks/, .github/workflows/, specs/modules/, specs/features/, AGENTS.md

## 职责
`import-emp.js`（CSV → `emp`）与自检（`_dev/e2e.mjs` 端到端断言、`_dev/verify.mjs` 提交门禁）。

## 公开行为
- `import-emp.js`：`--dry-run` 预检、`--apply` 写库、`--on/--off` 启停用；按工号 upsert。
- `tools/import-admin.js`：行政 CSV → task + cat。`--owner` 是整份文件缺负责人时的兜底（不是覆盖）；`--tree-owner` 让多份文件共用一棵分类树（按树主人 id 哈希，重复导入稳定）；`--cats-only` 只补/同步分类树不动任务；新分类 `sort` 按 CSV 首次出现顺序写，已有 `impc_` 节点默认不动排序，只有显式 `--fix-sort` 才按本批顺序重排。重复导入不新增任务、不 bump rev。`--dry` 只报数。
- `verify.mjs`：`--fast`（语法+版本+CHANGELOG+契约状态+门禁反例+断言↔INV 覆盖）、`--core`（+工作区干净+e2e 仅 T0）、`--full`（+工作区干净+起测试实例+e2e 全量+重启幂等）、`--hook`（pre-commit 调用，**等于 core 档**：钩子先按 staged 路径筛档，纯文档提交走 `--fast`）。
- `agent_workflow.py`：`task start|submit|check|seal`。`seal` 只做候选对账（`base_revision..HEAD` 的 patch sha256 ↔ delivery/verdict 的 `candidate_digest`），不写账本。

## 不变量
- `e2e.mjs`：每条用户可见行为都要有对应断言；**不许为了让测试变绿而放宽断言**。
- `e2e.mjs` 只跑在测试库副本上：`--full` 用 `VACUUM INTO` 取快照、`CADENCE_DB` 指过去；夹具（重置全员密码、删 `9xxxxx` 测试工号）不得落在 `data/workbench.db`。
- `INV-1 每条领域不变量都要能在服务端被拒收，并由 e2e 用「绕过界面直调接口」的反例证明`。前端提示不算判定；只在前端拦的规则不写进蓝图的「不变量」，改写进「公开行为」。反例：e2e 6.9 三条直调 `/api/sync` 的拒收断言。

## 依赖与边界
- `e2e.mjs` 驱动本机 Chromium CDP，零依赖。
- 脚本进版本库；截图（`_dev/shots/`）进 `.gitignore`；`_dev/verify-report*.json` 也已忽略——不再有需要入库的验证报告。

## 变更历史
| task_id | commit | verdict_digest | 摘要 |
|---|---|---|---|
| — | 迁移自 `docs/modules.md` | — | 初始蓝图，历史见 git |
| TASK-20261109-gate-hardening | 见 git | — | 新增 `paths:`：门禁/模板/钩子归本模块；M8 受理闸与 `--selftest` 落地 |
| TASK-20261110-auth-export | 见 git | — | `paths:` 补 `specs/features/`；pre-commit 支持 `GATE_TASK`；e2e 改会话身份、新增认证与导出断言、错误汇总区分预期 401；e2e 夹具迁到 `VACUUM INTO` 的测试库副本，`--full` 自起实例并补重启后密码幂等 |
| TASK-20261110-auth-export | 见 git | — | 收口：撤掉 `verify-report.json` / `--recheck` / `pass-anchors.md`，`--hook` 当场跑与 `--full` 同一套；PASS 契约改绑归档提交号；事件链按 task_id 唯一（跨目录分叉检测），`bump-contract` 改为同链重写 PLANNED；M3 暂存时按 `--task` 选契约，不再取第一份（消除 pre-commit 绿 / CI 红） |
| TASK-20261111-stage-interval | 见 git | — | e2e 6.9 新增阶段区间断言（跨年空档放行、压中间段、压最后段、首尾相接、改期自身、三条直调 `/api/sync` 拒收）；导出夹具 `e2` 由「越出父窗口的子任务」改为并列一级段（原夹具本身违反新不变量）；`review-checklist.md` 补一条「领域约束是否有服务端拒绝点与反例」；INV-1 落地 |
| TASK-20261112-rules-conflicts | 见 git | — | 规则体检第一批：取消 G0 轻口径（统一 `--full`）；修正 gate.py 与 verify 归档契约的职责表述；复核清单 A2/A4/D4 改绑 `delivery.md` / `verdict.md` 候选摘要；归档契约整份只读、不得补写第 3 段改 PASS；实践台账证据指针改为 `verify.mjs` 退出码；自审视口与 e2e 宽度对齐；版本 bump 改 semver 三档 |
| TASK-20261112-rules-dedup | 见 git | — | 规则体检第二批：删 AGENTS/README/复核清单/issues 中与门禁、e2e、其他文档重复的表述；删「导入必须 --apply」「verify 不留凭证」「PASS 绑归档提交」等已被代码覆盖的说明；issues #64 重复改为 #66 并结案，统计改为 11/55 |
| TASK-20261112-temp-daytime | 见 git | — | e2e 补快速录入条选日期的正反两条断言（落所选日、不进今日清单且日期框回默认）；蓝图 changes 随 app-ui 同步 |
| TASK-20261112-quick-entry-b | 见 git | — | e2e 改/补录入条断言：日期 chip 记忆与「明天」文案、「将建到」提示、时间显示 09:30 不撑高、刷新回今天；原「日期框回到默认今天」断言按新口径改为「记住上次选择」 |
| TASK-20261113-quick-detail | 见 git | — | e2e 改用真实回车验证快速建（字段走默认）；新增「点按钮只开弹窗、任务数不变且预填标题/日期/时间」与「弹窗提交后落库字段一致」两条 |
| TASK-20261113-export-temp | 见 git | — | e2e 导出断言扩到临时任务：集合含 temp、类型列「临时」、整条一行且阶段列全空；仍不含 assign 与别人的 temp；DB 直查同步改类型集合 |
| TASK-20261116-year-routine | 见 git | — | e2e 新增 7.4b：年常规页签、月/日输入、实例 key=YYYY 与 plan_date、日历可见、maintain 幂等、改规则后实例仍在、日/周/月 key 回归、未知周期与缺月日被拒、删除规则后实例一起清 |
| TASK-20261116-stage-dispatch-nesting | 见 git | — | e2e 的派发/完成态用例按新链路改写（接收、撤回、改派、单向上汇总、脱钩），新增三层封顶与父子导出断言；两处真实缺陷由断言拦下并修正（导出父子列错位、派发人可见集未去重） |
| TASK-20261117-false-render-fix | 见 git | — | e2e 新增反例：专项工作卡片所有阶段行不得出现独立 `false`，且同一页必须有阶段行（防空集自证） |
| TASK-20261117-stage-top-who | 见 git | — | e2e 新增 9.9b：一级阶段行「谁做」从 DOM 拨动 → 同名同起止二级节点 + pending 子专项；老阶段补 `id`；五条直调拒绝路径（已拆、二级、缺人、非承接人、花名册外）+ 临时任务拒绝；第三级 `topStageId` 也被三层封顶拒；v2 追加撤回完整性：撤回后自动段消失、一级入口恢复、再派同一人/换人成功、旧 id 被拒 |
| TASK-20261117-admin-fixed-password | 见 git | — | verify 的 admin 重启断言从「换新密码、旧密码作废」改为「两次启动都是固定 123456、旧密码仍可用、仍要求改密」；保留「改密后重启保留新密码、不再打印」 |
| TASK-20261118-temp-done-date | 见 git | — | e2e 新增临时任务完成日期四断言（完成落库且导出一致、取消完成清空、存量 `done_at=NULL` 导出留空、有阶段取叶子 `doneAt` 的旧断言保留） |
| TASK-20261118-stage-overlap-and-create-who | 见 git | — | e2e 6.9 改为「重叠放行」并补两段完全重叠、一父两子重叠、倒序拒绝、父窗越界拒绝；7 的拖拽重叠改为放行且无黄色提示；新增 9.42（发布弹窗每行「谁做」+ 保存即派 + 倒序拒绝）与 9.9c（添加阶段、+ 子任务选人即派） |
| TASK-20261118-narrow-stage-row | 见 git | — | e2e 新增 `setViewport()`（CDP Emulation）与三处窄屏断言：发布弹窗 1024/1280 无横向溢出、控件全在可视区、下拉 `max-width:132px`、入口内不出现字面量 `false`；详情页「+ 添加阶段」与「+ 子任务」1024 下同样断言 |
| TASK-20261118-perspective-export-range | 见 git | — | e2e 9.9d：以父任务 owner 打开详情，断言看到下属姓名/阶段名/状态、块内无可编辑入口、第三层不出现；9.9e：导出 `from/to/preview` 的相交、按段过滤、不重复、400；导出弹窗的「全部/预览」 |
| TASK-20261118-flatten-dispatch-mirror | 见 git | — | e2e 9.9b/9.9c/9.9d 夹具与断言改为「子专项直接挂一级段」：派发前后阶段数不变、页面无同名重复行、一级行显示待接收/承接与进度、撤回后阶段仍三行且入口恢复；9.9d 反向断言 `.stage.sub` 与重名阶段行为 0；迁移用 `_dev/make-copy.mjs` + `server.js --migrate` 在副本验证幂等并对比前后统计 |
| TASK-20261119-manager-cognition-loop | 见 git | — | e2e 新增认知闭环断言（批1 时间戳 4：字段与库值一致、sync 夹带不改库直查 DB 对账、doneAt 反映实际完成日、存量无日期暴露 null；批2 决策行/重排/重点标 5，复核后加非工作日守护——区间项断言仅工作日跑，非工作日改断逾期结转/完成沉底/红标（4 项）；批3 风险条排序/文案/点击定位闪烁 4；批4 报告弹窗宽版、周/月切换预览变化、本期完成按实际完成日落区间、无日期存量不混入、复制按钮 7），工作日 333 项、非工作日 332 项全绿；批2/3/4 各配 1600 视口截图自审，留痕 artifacts/runs/TASK-20261119-manager-cognition-loop/walkthrough/ |
| TASK-20261119-test-system-v2 | 见 git | — | e2e 分级：`check()` 第 4 参 `{tier,inv,feat}` 在全部 330 个调用点打标（T0 81 / T1 252，锁 P0 不变量）；`E2E_TIER=core` 只跑 T0，跳过项按断言级/块级单列计数、不计通过；`verify.mjs` 新增 `--core` 档、工作区干净检查提到最前 fail-fast、`assertCoverage()` 断言↔INV 覆盖检查（2 条执法不在 e2e 层的 INV 显式挂账）；阶段拖动用例改确定性夹具（旧锚点按月漂移，示例数据末段遇周末顺延会跨出日历可见窗口）；pre-commit 按 staged 路径选档（文档 → `--fast` 不跑 e2e，代码 → `--hook` = core 仅 T0）；AGENTS.md §3/§4/§5/§7 写入分级节奏、计数从 verify 输出复制、isWorkday 守护、禁止中途终止与先查根因、M7' 由预留改已实现；task 模板增「预计验证成本」，复核清单增发版「断言退役/合并」项；`gate-selftest` 绕法用例改在仓库外副本（`_scratch/gate-selftest-contracts/`）上变异、`verify` 用 `CADENCE_CONTRACTS_DIR` 指过去，真实归档全程只读，收尾逐文件比对摘要（中断也不留残留）；`agent_workflow.py` 新增 `task seal`——`base_revision..HEAD` 生成 patch、算 sha256，校验 delivery/verdict 回写的 `candidate_digest`，只对账不改账本 |
| TASK-20261207-v3-beta | 见 git | — | 新增 `tools/import-admin.js`（行政 CSV 导入、花名册校验、`--dry`）；v3verify/probe_login 冒烟；`v3.html` 构建脚本补姓名脱敏 |
| TASK-20261207-default-v3 | 见 git | — | e2e 页面入口改指 `/index.html`（接口基址仍 `BASE`），新增默认入口 4 条断言（`/`→v3、`/old` 与 `/index.html`→旧版、v3 登录门能启动）；401 探活过滤扩到 `/api/v3/state`；浏览器路径支持 `CADENCE_CHROME` 与常见安装路径回退（换机器可跑） |
| TASK-20261207-calendar-page | 见 git | — | e2e 新增 v3 日历独立页 3 条断言（导航有 `data-v="cal"`、点开标题为「日历」且铺出月历、我的工作不再有列表/日历开关），复用 1012 会话，断言后回旧版继续 |
| TASK-20261207-m6-portable-snapshot | 见 git | — | M6 历史快照可移植：`candidate_snapshot_path` 是旧机器绝对路径时，按 `artifacts/` 之后相对位置回退；摘要先核原字节，再核 LF↔CRLF 换行尾变体（注明 `after CRLF normalization`），其他差异仍红 |
| TASK-20261207-v3-cat-tree-persist | 见 git | — | e2e 新增 v3 分类树 6 条 INV-8 断言（树主人入口/可编辑态/新增保存/刷新仍在/删除/同部门只读）；日历「格子显示阶段名」锚点改为从实际露出的阶段 chip 反查——真实库任务变多后一格只铺 8 条，排到第 9 条的段本来就不在 DOM 里，原锚点会误判 |
| TASK-20261208-admin-import-tree | 见 git | — | `import-admin.js` 支持 `--tree-owner` / `--cats-only` / `--fix-sort`：多份行政 CSV 共用一棵树、空负责人用 `--owner` 兜底、新分类 sort 按 CSV 顺序写、已有树默认不重排、重复导入不 bump rev；`paths:` 补 `tools/` |
| TASK-20261207-v3-routine-calendar-ui | 见 git | — | 与 v3 上线同批：行政分类树 `--cats-only` 同步到生产（6 个一级 / 23 个二级，按 CSV 首现排序），导入 154 条在预览库验证（空负责人不丢、重复导入 0 新增） |
