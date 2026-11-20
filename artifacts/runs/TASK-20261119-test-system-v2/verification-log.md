# 验证与反向验收记录 · TASK-20261119-test-system-v2

> 数字一律从 verify 输出**复制**（AGENTS.md §3），不手数。当天为工作日（2026-11-20 周五）。

## 各批证据

### 批1 · e2e 分级打标（commit `3dbeb75`）

- `node _dev/verify.mjs --full` → 退出码 0，`[通过] 14 项全绿`
- e2e 计数行原文：`===== 合计 333 项（T0 81 / T1 252），失败 0 项 =====`
- 覆盖检查行原文：`断言↔不变量覆盖（打标 330：T0 75/T1 255；现行 INV 14，豁免 2）`
- `python .agents/gates/gate.py --ci --repo .` → 退出码 0（M1/M2/M3/M4/M5/M6/M8 全 PASS）
- 首次被拦的根因（保留在现场记录里，不复现）：`阶段拖到与前一段重叠` 报 `{"drag":{"err":"日历里没有这个阶段的卡片"}}`。
  不是并发：独立重跑同一条红。日历月视图是「上月 26 日 → 当月最后一天」，示例专项 `部门数据看板建设` 的末段按
  「今天 +N 天」推算、遇周末顺延，在 2026-11-20 被推到 12-01 起——卡片不在可见窗口。前一天（11-19）末段落在
  11-30，所以绿。修法是**确定性夹具**（`t_e2e_stage_drag`，日期从 TODAY 推、保证两块都在窗口内），
  断言本体与期望值一个字没动。

### 批2 · 门禁按路径分级（commit `26aa8d1`）

- `node _dev/verify.mjs --core` → 退出码 0，`[通过] 14 项全绿`
- core 计数行原文：`===== 合计 81 项（T0 81 / T1 0），跳过 T1 167 项（断言级；另有流程块级跳过的 T1 不逐条计数），失败 0 项 =====`
- 代码提交的钩子选档：`[门禁] 暂存区含代码路径 → core 档（静态检查 + e2e 仅 T0）`
- 路径判据单测（`_scratch/test-classify.sh`）：docs-only→0、`server.js`→1、`public/app.js`→1、`_dev/*`→1、
  `.githooks/pre-commit`→1、`.github/workflows/*`→1、`*.bat`→1、`data/*`→1、docs+code→1、`docs/README.md`→0、
  `.agents/*`→0

### 纯文档提交（验收①，commit `3cc5e22`）

- 钩子输出：`[门禁] 暂存区只有文档/契约 → fast 档（不跑 e2e）`
- verify 输出：`[通过] 7 项全绿`，无测试实例、无 e2e
- 实测耗时 56 秒（大头是 9 个门禁绕法反例 + 26 个契约门禁反例；已把 AGENTS.md §3 的「秒级」改成实测口径）

### 批3 · selftest 变异隔离（本批）

- `node _dev/gate-selftest.mjs` → 退出码 0：
  `[通过] 9 种已知绕法全部被拦` + `PASS 真实归档契约零改动（变异只发生在仓库外副本）· 5 个文件摘要一致`
- 中断验收：跑到第 15 秒 `taskkill /PID <selftest> /T /F` 强杀 →
  `git status --porcelain .agents/archive` **无输出**（真实归档零 diff）；残留在仓库外的
  `_scratch/gate-selftest-contracts/`，删掉即可，不进工作区
- 变异只在副本上做；副本由 `CADENCE_CONTRACTS_DIR` 指定，默认仍读真实目录（生产路径不变）

### 批4 · `task seal`（本批）

正例（两份记录都回写了正确的 digest）→ 退出码 0：

```json
{"base_revision": "a5faf5b", "digest": "8e8f9ca0b81118554a39bb2c0af83e4efdf13303d9504c42022361e9b2c8bb19",
 "head": "341f0a2", "status": "success",
 "records": [{"matches": true, "record": "delivery"}, {"matches": true, "record": "verdict"}]}
```

反例（verdict 故意写全 0）→ 退出码 2，错误码与两个值都给出：

```json
{"error_code": "seal_record_digest_mismatch",
 "expected_digest": "8e8f9ca0b81118554a39bb2c0af83e4efdf13303d9504c42022361e9b2c8bb19",
 "problems": [{"error_code": "seal_record_digest_mismatch", "record": "verdict",
               "recorded": "00000000...0000"}]}
```

- 记录缺失时是 `seal_record_missing`；digest 写成 `<sha256>` 占位符时是 `seal_record_digest_missing`
- base 省略时读 run 目录 `task.md` 的 `base_revision`（本例读到的就是 `a5faf5b`）
- 只对账：不写 `events.jsonl`；测试用 `--out` 把 patch 落到仓库外，工作区无新增文件

### 批5 · 版本与蓝图收尾（commit `78fb9f9`）

- 提交前 `node _dev/verify.mjs --full` → 退出码 0，`[通过] 14 项全绿`
- e2e 计数行原文：`===== 合计 333 项（T0 81 / T1 252），失败 0 项 =====`
- 版本行原文：`v0.17.1`；`node version.js --check` 通过；`CHANGELOG.md` 由 `node version.js --write` 生成
  （`0.17.1+118.4d46a00`），未手改
- `specs/modules/tooling.md`、`specs/modules/version.md` 各补本任务变更行（M3 要求）
- release commit `78fb9f9`：`3 files changed`（`version.js` / `CHANGELOG.md` / `specs/modules/tooling.md`），钩子 `core 档`

## 六项反向验收（任务包 §4，逐条）

### ① `--full` 退出码 0 + `gate.py --ci` 退出码 0

- `--full`：见批5，`===== 合计 333 项（T0 81 / T1 252），失败 0 项 =====`，退出码 0
- `gate.py --ci --repo .`：批1 提交后 `M1/M2/M3/M4/M5/M6/M8 PASS`、`"2 PASS events bound"`，退出码 0；
  最终交付后的 CI 结果记在 delivery.md 的 `verify_commands` 一项内

### ② 故意把一条 T1 断言改红：`--core` 仍绿、`--full` 红

改动：`_dev/e2e.mjs` L542，`packed.labels.filter(...).length === 5` → `=== 4`（该 check 为 `tier:'T1'`）

- `node _dev/verify.mjs --core`（同一份改动已 `git add`）→ 退出码 0，`[通过] 14 项全绿`，
  `===== 合计 81 项（T0 81 / T1 0），跳过 T1 167 项（断言级；另有流程块级跳过的 T1 不逐条计数），失败 0 项 =====`
  → **core 档不拦 T1，符合「代码提交只跑 T0」**
- `node _dev/verify.mjs --full` → 退出码 1，红在且只红在这一条：
  `FAIL  同一天 5 条活全部铺在格子里，一条都不折叠  · {"total":7,"labels":["部门晨会","周报汇总与提交","E2E挤格1"...
  "E2E挤格5"],"more":""} ===== 合计 333 项（T0 81 / T1 252），失败 1 项 =====`
  汇总行 `[不通过] 1/14 项有问题，提交会被拦下：- e2e 333 项（全量）：FAIL ...`
- 还原：`git restore --staged _dev/e2e.mjs; git restore _dev/e2e.mjs` → `git status --porcelain` 无输出

> 前三次取证失败均非断言红：`packed.total >= 6` 那版改动其实改不红（当天格子里 7 条，`total` 天然 ≥6）；
> 另两次是机器提交内存耗尽（`fatal: Out of memory` / `JavaScript heap out of memory`），与门禁语义无关。

### ③ 留一条 `inv`/`feat` 全空的断言：覆盖检查红

- 把 `check('登录页出现', …, {inv:'…',feat:'auth'})` 的 `feat` 改成 `''` →
  `--fast` 输出 `FAIL 断言↔不变量覆盖 … · 有调用点 inv/feat 全空`，`[不通过] 1/5`
- 还原后 `--fast` `[通过] 7 项全绿`

### ④ 纯文档提交不跑 e2e；代码提交只跑 T0

- 纯文档（`3cc5e22`）：钩子 `[门禁] 暂存区只有文档/契约 → fast 档（不跑 e2e）`，`[通过] 7 项全绿`，实测 56 秒
- 代码（批2 `26aa8d1`、批3 `341f0a2`、批5 `78fb9f9`）：钩子 `暂存区含代码路径 → core 档`，`81 项 / 0 失败`
- 例外说明：批4 `4d46a00` 只改 `.agents/*`、`AGENTS.md`、`specs/`、`artifacts/`，按 `.githooks/pre-commit` 的
  代码路径枚举**不属于代码路径**，因此走 fast 档。这是契约口径，非漏检；批4 的 `task seal` 另有正反例实测。

### ⑤ selftest 中途 kill：`.agents/archive/` 无残留 diff

- `Start-Process node _dev/gate-selftest.mjs` → 第 15 秒 `taskkill /PID <pid> /T /F`
- `git status --porcelain .agents/archive` **无输出**（真实归档零 diff）
- 残留只在仓库外副本 `_scratch/gate-selftest-contracts/`，已删除，从不进工作区

### ⑥ 临时红改动一律还原，不留痕

- ② 的改动 `git restore --staged` + `git restore` 后 `git status --porcelain` 无输出、`git diff --stat` 无输出
- ③ 的改动同样还原；`git log --oneline -1` 始终停在 `78fb9f9`，临时改动从未进库
- 取证用的日志全部落在仓库外 `_scratch/`（`rev2-core-clean.log`、`rev2-full-red.log` 等）
