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


