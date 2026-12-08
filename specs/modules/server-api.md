# MOD-server-api · 同步、动作接口与可见性

paths: server.js, v3.js

## 职责
`/api/sync` 增量提交、七个动作接口（accept/dispatch/undispatch/join/toggle/due/notice-seen）的各自判权，以及 `stateFor()` 可见范围。

## 公开行为
- `/api/sync`：`{me, tasks[], rules[], cats[], watch[], del}` → `{ok, rows, errors[], rev}`。
- 七个动作接口见 `DEVELOPMENT.md` §4，各自判权（走不了 sync 的归属校验）。`dispatch` 收 `{id, stageId?, who?}`：不带 stageId 派发所有待派发段；带已有 pending 子专项的 stageId 且给 who 时执行改派；另收 `{id, topStageId|topIndex, who}`：**一级阶段行的整段派发**（0.12.0，0.16.1 收口）——校验后直接把 pending 子专项挂到该一级阶段（`parent_stage_id=一级段 id`），**不再生成同名、同起止的二级节点**，一级阶段自身不落 `who`。`undispatch` 收 `{id, stageId}`，只撤 pending；撤一级段时只删子专项，阶段本身不动。
- 认证：`/api/login`（工号+密码，失败文案统一「工号或密码不正确」，同「工号+IP」5 次锁 5 分钟；管理账号 `admin` 走同入口的独立分支）、`/api/logout`、`/api/password`（改密后吊销本人其它会话）、`/api/admin/initial-passwords`、`/api/admin/reset-password`、`/api/admin/sessions`（后三个仅管理账号）。
- 导出：`GET /api/export/tasks.csv[?from=YYYY-MM-DD&to=YYYY-MM-DD][&preview=1]`，只导会话本人直接负责/已承接的常规、专项与临时任务；一行一阶段（临时任务无阶段，整条占一行、阶段列留空），UTF-8 BOM + `\r\n`。27 列，末尾两列 `父任务编号` / `父任务阶段编号`（0.11.0）：子专项行填、顶层行空、续行留空；被派发阶段的「阶段负责人/阶段完成/阶段完成日」读子专项（派生）。第 14 列「完成日期」：有阶段任务取叶子阶段 `doneAt` 最大值；无阶段任务取 `task.done_at`（0.14.0），存量无值则留空。
  - 时间范围（0.16.0）：`from`/`to` 可单独或同时给，空 = 全部；无阶段任务按任务起止、有阶段任务按每段起止判断**相交**，相交即整段导出（日期不裁剪）；有阶段任务只导出相交的段，任务级列只在第一条输出行（R2）——不重复、不丢行；一段都不相交整条不导；无日期任务在设了范围时不导。`from > to` 或日期格式非法返回 400。`preview=1` 返回 `{ok, rows, tasks, from, to}`，不下发 CSV。
- `GET /api/state` 的 `stages[].child`（0.16.0）额外带 `stages`：子专项自己的阶段节点（id/pid/name/start/end/done），**不带**这些节点的 `child`，即上级最多透视一层。反例：e2e 9.9d。
- `GET /api/state` 的任务行带只读时间戳 `doneAt`（= `task.done_at`，实际完成日期，无值 null）与 `createdAt`（= `task.created_at`）。完成统计唯一口径 = 实际完成日期；等待时长由 `createdAt` 派生。存量已完成但无 `done_at` 的行暴露 null，不编日期。反例：e2e「state 只读时间戳」节。
- 静态入口（0.17.2）：`/` 与 `/v3` 出 `public/v3.html`（新版默认）；`/old` 与 `/index.html` 出旧版 `public/index.html`。其余静态文件按路径直出，越界 403、缺失 404。反例：e2e「默认入口 / 出新版 v3 页面」「旧版仍可从 /old 打开」。
- v3 分类树（0.17.5）：`/api/v3/state` 返回本部门可见的 `cats[]`（每项带 `own/by/sort`）与 `deptCat[dept]`；`/api/v3/sync` 接收 `cats[]`，只 upsert `owner_no=我` 的节点，只删除「我名下、本次未提交、未被 task/rule 引用」的节点。同部门别人的树只读可见、可选用，不能被一次 sync 改写或删除。反例：e2e「v3 分类树只写自己那棵」。
- 常规实例窗口（0.17.6）：`routineWindow` 从「今天前 40 天 / 后 80 天」扩到「前 120 天 / 后 180 天」，年规则仍只铺 366 天；`maintain()` 在 state 读取时按新窗口补生成缺失期，不删已完成或旧窗口已有期。`stateFor().routines` 增加 `steps`（规则模板数组）与 `policy`（遇非工作日策略），让 v3 系列行与详情显示「模板 N 段」，并支撑规则页编辑。反例：e2e「v3 日历：常规在前后几个月都铺开」「v3 刘念的常规：模板 17 段可见」。
- 常规规则写回（0.17.6）：`POST /api/v3/rule` 收 `{rule:{id,cycle,policy,steps[]}}`。只接受 `rule.owner_no = 我` 的规则，否则 404；`cycle` 只认 `day/week/month/year`；`policy` 只认 `prev`（提前到工作日）/ `next`（顺延到工作日）/ `none`（原日不动）；月规则段带 `mo`(0=本月/1=次月)+`day`，周规则带 `weekday`(1=周一…7=周日)，年规则带 `monthNo`+`day`；段名必填，空模板拒收。落库走既有 `upsertRule → regenRule`：只重排窗口内**未完成**的期次，已完成的期不删，已完成段按段名带回。返回 `{ok, rev}`，客户端需重拉 state。反例：e2e「v3 刘念的常规：规则设置页 17 段可改」。
- 演示开关（0.17.7）：`/api/v3/state` 额外返回 `demo`，仅当服务端 `CADENCE_DEMO=1` 时为 true；生产默认 false，前端据此决定是否渲染「切换身份 / 重置演示数据」。
- 演示快速切用户（0.17.8）：`POST /api/v3/demo-login` 只在 `CADENCE_DEMO=1` 时开放，body `{no}`，校验工号存在后建真实 cookie 会话并返回 `{ok,me}`；生产环境该路由固定 404。dev 页脚测试条和头像里的快速切用户都走这条路由，不再只改前端 `S.me`。
- v3 周期当期（0.17.8）：`v3.js` 按规则周期选锚点（周/日取任务 id 的日期，月/年取 `planDate`）；当期已完成时退到最早未结期，`serCur` 只标记一个当期。前端 `serCurOf()` 先认这个标记，`serEarliestDue()` 取最早未完成阶段日期用于「最早欠着」。反例：e2e「v3 周期：当期选未完成的一期」。

## 不变量
- **身份只来自会话**：所有接口先过 `sid` cookie 的会话门，`me` 与会话不符 403、无会话 401；不接受「按请求里的 me 当身份」。导出因此没有「导别人」的口子。
- **停用即失效**：会话门每次都查 `emp.active`，停用（`active=0`）当场 401 并吊销该工号全部会话；不再有「停用后旧 cookie 还能用满 30 天」的窗口。
- **初始密码名单 = 仍在用初始密码的在职员工**：`cred.initial=1`，外加从没登录过、连 `cred` 行都还没有的人（密码同样是工号）；从未登录时 `firstLoginAt` 为空。
- **管理账号是独立身份**：`admin` 走 `/api/login` 的独立分支，会话门不查 `emp.active`，改查 `admin_auth` 是否还在；它不进花名册、不参与业务数据，改密前除 `/api/password`、`/api/logout` 外一律 403。**初始口令固定为 `123456`（2026-11-17 起，取代随机生成）**：`must_change=1`（含行不存在）时启动幂等对齐到 `123456` 并把固定口令打印到启动日志；`must_change=0` 时启动不写库、不打印，重启保留用户改后的密码，绝不重置回 `123456`。
- **sync 只接受 `owner_no=我` 的行**；请求缺的字段沿用库值；`errors` 非空前端必须原话告诉人。
- **无阶段任务的完成日期由服务端记录**（0.14.0）：`upsertTask` 对无阶段任务在 `status` 迁移时维护 `done_at`——`→ done` 写当天、`done → done` 保留原值、`done → 非 done` 置空；请求体里的任何完成日期一律忽略。反例：e2e「临时任务完成落库且导出同值」「取消完成清空」「存量已完成行导出留空」。
- **`doneAt`/`createdAt` 是只读字段**：`stateFor` 只读暴露；`upsertTask` 忽略请求体里的这两个字段——`done_at` 只由服务端状态迁移写，`created_at` 只在 INSERT 时写。客户端 sync 夹带不改库值。反例：e2e「sync 夹带 doneAt/createdAt 不改库值」。
- **常规规则的周期只有 `day/week/month/year`**：`upsertRule` 用白名单判定，未知周期整条拒收并进 `errors`（不再静默落进月分支）；年规则每个节点必须有 `monthNo`（1-12）与 `day`（1-31），缺了同样拒收。反例：e2e 7.4b「服务端拒收未知周期与缺月日的年规则」。
- 接收看 `assignee_no`、派发/撤回/改派看 `owner_no`、加入待办与勾选看 `stages[].who`（须已派发）。**勾选只认这一段的责任人**；承接人对别人负责的段只读，`who` 为空（承接人自己做）时才由承接人勾。已派成子专项的段（含一级段直接挂的）没有自己的勾选权，一律按「这一段由别人负责，只有他能勾完成」拒。叶子 = **没有更细阶段的那一段**（`stageLeaves`），不再要求 `pid` 非空——整段派一人时一级段自己就是叶子。
- **可见性六来源**缺一即「派完就断线」：我名下 ∪ 指派给我 ∪ 我发布 ∪ 下属常规/专项 ∪ 我负责某段（须 `whoAt` 非空）∪ 我作为知情人（只读）。子任务责任人挂在 `stages` JSON，SQL 过滤不到，整表取回再筛。
- **带父引用的子专项只从「我是负责人 / 我承接」进入**：publisher、下属专项、`source_id`、阶段责任人四条来源对它一律不成立；派发时父阶段的 `who/whoAt` 清空，所以原责任人不会从「我负责某段」再看到父任务一次。反例：e2e「派发人自己的列表里没有这条子专项」「责任人那边只多出这一条子专项」。
- **透视一层**（0.16.0 修订）：父任务 `state` 的阶段上挂 `child` 摘要（`id/title/status/intakeStatus/progress/ownerNo/assigneeNo/start/end/stages`）。`stages` 是子专项自己的阶段节点（只读），**这些节点不再带 `child`**——所以上级能看到「下属把这件事拆成了几步」，看不到下属又派给了谁；子任务行对派发人不可见，也拿不到三级。
- **深度封顶**：新任务深度 = 父深度 + 1，> 3 整次拒绝（「子专项最多三层：这条已经是第三级，不能再往下派」）；判定在 `dispatchTask`，不只在界面。
- `INV-5 一级阶段行的整段派发只允许落在「未完成、未拆过的一级阶段」上，且落点就是这一级段`。拒绝点：`dispatchTask` 的 `topStageId/topIndex` 分支，逐条给可读原因——非 `owner_no`（只有承接人能派）、`taskDepth+1 > 3`（三层封顶同一句）、找不到阶段、目标 `pid` 非空（「这个入口只给一级阶段用」）、该一级阶段已完成、该一级阶段已有子阶段或已有子专项（「已经拆成子任务」）、`who` 为空、目标人不在花名册或未登录、任务类型不是 `assign/special`。子专项的 `parent_stage_id` 直接写一级段 id，阶段 JSON 不新增节点，一级阶段不存 `who`。反例：e2e 9.9b 六条直调拒收 + 第三级 `topStageId` 拒收。
- `INV-6 整段派一人的撤回必须可回到「谁做」`：`undispatch` 删掉 pending 子专项后，一级段本身原样保留（不删阶段、不写 `who`），一级行重新出现「谁做」；没有子专项后该段也回到可勾选状态。拒绝点：非 owner / 该段没有 pending 子专项 / 已接收。反例：e2e 9.9b「撤回后阶段仍是三行、再派同一人/换人、旧 id 被拒」。
- `INV-7 一级段不生成同名替身段`：`dispatch{topStageId}` 不得往 `stages` 里补同名、同起止的二级节点；老数据里 0.12~0.16 留下的 `auto` 节点由启动迁移 `migrateFlattenDispatch()` 改挂并删除，迁移幂等。反例：e2e 9.9d 页面反向断言「没有同名重复阶段行」+ 9.9b「阶段数派发前后不变」。
- `INV-8 分类树写入只认树主人`：`/api/v3/sync` 对 `cats[]` 只能 upsert `owner_no=我` 的节点；父节点必须是我的或本次同批提交的我的节点；删除只删我名下、未被 task/rule 引用的节点。同部门别人的树可以读、可以选，但不能借 sync 改名、改父或删除。反例：e2e「v3 分类树只写自己那棵」。
- **接收 = 所有权转移**（`owner_no` 变承接人、`type` 变 `special`），不派生副本；`publisher_no` 永不改；父引用保留。接收前不进对方日历（pending assign 本来就被 `isMineTask` 排除）。
- **完成态只有一条上行通道，且只有一份真相**：子专项的 `status` 是唯一真相，父阶段不存 `done`；子专项 status 变化 → `syncParentFromChild` 重算父任务 status（叶子按子专项完成态计）并写 `stage_notice(kind=stage_done)`。不做反向下写，父方整段提交里的 `done` 由 `applyChildOwnership` 清空。
- **删除只脱钩**：删父任务或父任务里的某一段 → 清空子专项的父引用并保留它；已接收的写 `kind=detached` 提醒。不级联删。
- **撤回 / 改派仅限接收前**：`undispatch` 删 pending 子专项、把 `who` 还原到父阶段（`whoAt` 仍空）；`dispatch{stageId, who}` 只改 pending 子专项的 `assignee_no`。已接收的换人/撤回本轮不支持，接口返回「已经被接收」。反例：e2e「已接收的子专项不能再改派」。
- **阶段区间是「计划」，判定在服务端**（`upsertTask` → `checkStageIntervals`，只对 `assign`/`special`；routine 的 stages 是当天节点，不按区间判）：
  - ~~`INV-1 同层阶段区间不得相交`~~（2026-11-18 删除，用户口径变更）：并行任务就是两个人同一时段各干一段，同层阶段允许时间重叠。前后端同时放开，服务端不再有相交拒绝点，也不返回重叠提示。保留的三条真错误见下面 INV-2 / INV-3 / INV-4。
  - **单段结束不得早于开始**。拒绝点：`checkStageIntervals` ①（文案「结束早于开始：把结束日改到开始日之后」）；反例：e2e 6.9 直调 `/api/sync` 写倒序段。
  - `INV-2 子阶段必须落在父阶段窗口内`（可等于边界）。拒绝点：`checkStageIntervals` ②（文案「超出所属阶段」）；反例：e2e 6.9「直调 /api/sync 塞子任务到父阶段窗口外」。
  - `INV-3 任务周期等于一级阶段的包络`（min(开始) → max(结束)）。拒绝点：`checkStageIntervals` ③（文案「任务周期必须等于阶段包络」）；反例：e2e 6.9「直调 sync 让任务周期短于阶段包络」。
  - `INV-4 due ≥ 最晚阶段结束日`。拒绝点：`upsertTask` 的 `t.end > due_date`（`INV-3` 保证 `t.end` 就是包络）；反例：e2e 8.x 超截止。
  - 只判「这次写入改变了阶段区间」的请求：存量里的历史脏数据不挡改标题这类无关编辑；同一类判断前端也有一份，前端只负责当场提示，服务端才是判定者。

## 依赖与边界
- 依赖 `MOD-server-data`。
- 禁止：把接收与派发合并成一个动作（曾合并，后果是「活还没立项就先催人」）。
- 禁止：父阶段再存一份 `done`、或给子专项状态做双向回写（曾做过，结果是「谁最后写谁说了算」）。

## 变更历史
| task_id | commit | verdict_digest | 摘要 |
|---|---|---|---|
| — | 迁移自 `docs/modules.md` | — | 初始蓝图，历史见 git |
| TASK-20261109-subtask-upstream | 见 git | — | 子任务完成上行汇总；勾选判权收紧到责任人；旧快照不得覆盖他人完成态 |
| TASK-20261109-gate-hardening | 见 git | — | 新增 `paths: server.js`：模块归属由蓝图声明，M1 不再按文件名猜 |
| TASK-20261110-auth-export | 见 git | — | 认证（login/logout/password/管理账号重置）与会话门；导出 `/api/export/tasks.csv`；会话门加 `emp.active` 校验（停用即失效，并清该工号会话）；初始密码名单口径改为「仍在用初始密码的全部在职员工」，含从没登录、尚无 cred 行的人；管理账号改名为独立 `admin`（分表、不进 emp、首登强制改密），新增 `/api/admin/sessions` |
| TASK-20261113-export-temp | 见 git | — | 导出范围扩到 `temp`（本人负责/承接），类型列新增「临时」；临时任务无阶段，整条一行、阶段列留空 |
| TASK-20261111-stage-interval | 见 git | — | `upsertTask` 新增 `checkStageIntervals`：同层区间不相交（首尾相接合法）、子阶段在父窗口内、任务周期等于一级阶段包络；只判本次写入改变区间的请求，通过后把周期收敛到包络；INV-1~INV-4 落地 |
| TASK-20261116-year-routine | 见 git | — | 常规规则周期新增 `year`：`upsertRule` 加白名单（未知周期整条拒收并进 `errors`），年节点校验 `monthNo`(1-12)+`day`；实例 key=YYYY |
| TASK-20261112-rules-dedup | 见 git | — | 删除 4 条已被代码覆盖的公开行为（登录失败计数上限、派发 activated/stage_ref 独占、已派发叶子完成态以库为准、status 由叶子推）；INV-1~INV-4 保留为规范来源 |
| TASK-20261116-stage-dispatch-nesting | 见 git | — | 阶段派发落地为 pending 子专项，接收后成为独立专项；新增 `undispatch` 与 `dispatch{stageId,who}` 改派；可见集对子专项排除 publisher/下属/来源/阶段责任人；透视一层（`child` 摘要）；三层硬拦；完成态只读子专项；删除只脱钩；导出 27 列 |
| TASK-20261117-stage-top-who | 见 git | — | `dispatch` 新增 `{topStageId|topIndex, who}`：一级阶段行一步生成同名同起止的二级节点并立即派发；新增 INV-5（入口只认未拆过的一级阶段、一级阶段不存 `who`）与逐条服务端拒绝点；三层封顶与完成态权威不变。v2：`auto` 自动段撤回时连同节点收掉，一级入口恢复（INV-6） |
| TASK-20261117-admin-fixed-password | 见 git | — | 管理账号初始口令固定 `123456`：`must_change=1` 时启动幂等对齐并打印固定口令；`must_change=0` 时启动不写库、不打印，重启保留用户改后的密码 |
| TASK-20261118-temp-done-date | 见 git | — | `/api/sync` 对无阶段任务维护 `done_at`（完成写当天、取消完成清空、重复完成保留）；导出第 14 列无阶段任务改读 `task.done_at`，存量留空 |
| TASK-20261118-stage-overlap-and-create-who | 见 git | — | 0.15.0：按用户口径删除「同层阶段不得相交」（INV-1）——并行任务允许同时段各干一段，前后端都不再拒绝/提示；新增「单段结束早于开始」服务端拒绝点；INV-2/INV-3 保持（子段落父窗口、周期=包络 min→max）；发布弹窗/添加阶段/加子任务三处选人后复用既有 dispatch 通道派成待接收 |
| TASK-20261118-perspective-export-range | 见 git | — | 0.16.0：`stages[].child` 增加子专项阶段计划（一层，只读，不带下一层 child）；导出支持 `from/to/preview`，相交即整段、按段过滤、不重复、`from>to` 400 |
| TASK-20261118-flatten-dispatch-mirror | 见 git | — | 0.16.1：`dispatch{topStageId\|topIndex}` 落点改为一阶阶段本身，不再补同名同起止的二级节点（INV-7）；`undispatch` 撤一级段只删子专项（INV-6 重写）；叶子定义改为 `stageLeaves`（无更细阶段即叶子），状态汇总、勾选与撤回都按新叶子算；`migrateFlattenDispatch` 幂等迁移老 `auto` 段 |
| TASK-20261119-manager-cognition-loop | 见 git | — | 批1：`stateFor` 任务行新增只读 `doneAt`/`createdAt`（完成统计唯一口径=实际完成日期；等待时长派生依据）；写侧不变——sync 夹带不落库，存量无 `done_at` 暴露 null 不编日期 |
| TASK-20261207-v3-beta | 见 git | — | v3 适配层：新增 `/api/v3/state` 与 `/api/v3/sync`，复用 `stateFor/upsertTask/applySync`；只写 `owner_no=我` 的任务，`meta.rev` 冲突 409；`/v3` 静态映射与旧版 `/` 并存 |
| TASK-20261207-default-v3 | 见 git | — | 0.17.2：静态入口换默认——`/` 与 `/v3` 出 v3 页面，旧版退到 `/old` 与 `/index.html`；接口语义、登录与数据不动 |
| TASK-20261207-v3-cat-tree-persist | 见 git | — | 0.17.5：`/api/v3/state` 并入本部门分类树并带 `own/by/sort`；`/api/v3/sync` 持久化 `cats[]`（只 upsert 自己、只删自己且未被引用的节点）；新增 INV-8；`v3.js` 纳入本模块 paths 与受保护面 |
| TASK-20261207-v3-routine-calendar-ui | 见 git | — | 0.17.6：`routineWindow` 扩到前 120 / 后 180 天（年规则仍 366 天）；`stateFor().routines` 增加 `steps` 与 `policy`；新增 `POST /api/v3/rule`，按新模板重排未完成期次、保留已完成期 |
| TASK-20261207-v3-routine-calendar-ui | 见 git | — | 0.17.7：`/api/v3/state` 增加 `demo`，仅 `CADENCE_DEMO=1` 为 true；生产默认 false，演示用入口由此开关 |
