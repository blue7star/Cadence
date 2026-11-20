'use strict';
/* 门禁的反面用例：拿已知的绕法去打 `verify.mjs`，看它是不是真红。
 *
 * 为什么需要这个文件：`contracts()` 改到第四版，每一版都是「复核指出一种绕法 → 补一条判断」。
 * 补完从来没人证明它真的拦住了；下一次改别的规则，很容易又把门开回去。
 * 这里把历次被指出的绕法固化成用例——绕法再出现，这里先红，不用等人复核。
 *
 * 做法：把归档契约**复制到仓库外的副本**（`../_scratch/gate-selftest-contracts/`），在副本上造变异 →
 * 跑 `verify.mjs --fast`（`CADENCE_CONTRACTS_DIR` 指到副本）→ 期望非 0 → 副本丢弃。
 *
 * 为什么不再改真实契约：上一版直接写 `.agents/archive/contracts/` 再靠 `finally` 还原——
 * 进程被 kill、断点、机器断电，finally 都跑不到，于是仓库里留着一份「故意写坏的契约」，
 * 下一次验证会按那个假场景判绿或判红，而且没人知道为什么。现在真实目录**全程只读**，
 * 任何中断都只留一个仓库外的临时目录。
 *
 *   node _dev/gate-selftest.mjs      单独跑（退出码 0 = 全部绕法都被拦住）
 * 由 `verify.mjs` 在每轮校验里自动调用（`CADENCE_NO_SELFTEST=1` 可关，递归时用）。
 */
import { spawnSync } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(fileURLToPath(new URL('../', import.meta.url)));
const DIR_REAL = path.join(ROOT, '.agents', 'archive', 'contracts');
const VERIFY = path.join(ROOT, '_dev', 'verify.mjs');
/* 副本放仓库外：仓库工作区除目标改动外必须干净，临时文件一律不进 worktree */
const DIR = path.resolve(ROOT, '..', '_scratch', 'gate-selftest-contracts');

/* 真实目录的逐文件摘要：开跑前拍一张，收尾再拍一张。
   「零残留」不能只靠自觉——kill -9 之后没人会去看，所以每次都当场比对。 */
function fingerprint(dir) {
  const out = {};
  const walk = (d, prefix) => {
    for (const e of fs.readdirSync(d, { withFileTypes: true })) {
      const abs = path.join(d, e.name);
      const rel = prefix ? prefix + '/' + e.name : e.name;
      if (e.isDirectory()) walk(abs, rel);
      else out[rel] = crypto.createHash('sha256').update(fs.readFileSync(abs)).digest('hex').slice(0, 12);
    }
  };
  if (fs.existsSync(dir)) walk(dir, '');
  return out;
}

function copyTree(src, dst) {
  fs.mkdirSync(dst, { recursive: true });
  for (const e of fs.readdirSync(src, { withFileTypes: true })) {
    const s = path.join(src, e.name), d = path.join(dst, e.name);
    if (e.isDirectory()) copyTree(s, d);
    else fs.copyFileSync(s, d);
  }
}

function resetCopy() {
  fs.rmSync(DIR, { recursive: true, force: true });
  copyTree(DIR_REAL, DIR);
}

const before = fingerprint(DIR_REAL);
resetCopy();

function runFast() {
  const r = spawnSync(process.execPath, [VERIFY, '--fast'], {
    encoding: 'utf8',
    env: { ...process.env, CADENCE_NO_SELFTEST: '1', CADENCE_CONTRACTS_DIR: DIR }
  });
  return { code: r.status, out: ((r.stdout || '') + (r.stderr || '')).trim() };
}

const pick = (kw) => fs.readdirSync(DIR)
  .filter((f) => f.endsWith('.md') && f !== '_template.md' && f.includes(kw))[0];

const DELIVERED = pick('三级节点');      /* 已交付；2026-11-05 已转 PASS，用例自己把它降回 READY_FOR_REVIEW 来造场景 */
const DEFERRED = pick('阶段责任人');     /* 未实施、PLANNED，挂着 #18 */
const PASSED = fs.readdirSync(DIR)
  .filter((f) => f.endsWith('.md') && f !== '_template.md')
  .find((f) => /\*\*状态\*\*[：:]\s*`?PASS`?/.test(fs.readFileSync(path.join(DIR, f), 'utf8')));

/* 模板第 2 段：用来造「照抄占位符」这种绕法 */
function templateSeg2() {
  const t = fs.readFileSync(path.join(DIR, '_template.md'), 'utf8');
  const heads = [...t.matchAll(/^##[ \t]+([^\n]*)$/gm)]
    .map((m) => ({ text: m[1], start: m.index, bodyStart: m.index + m[0].length }));
  const a = heads.find((h) => h.text.includes('交付'));
  const b = heads.find((h) => h.text.includes('复核'));
  return a && b && a.start < b.start ? t.slice(a.bodyStart, b.start) : '';
}

const cases = [
  {
    name: '第 3 段标题少一个点（`## 3 复核`）也不许跳过',
    file: DELIVERED,
    /* 少一个点 + 复核段写「通过」，状态降回 READY_FOR_REVIEW（挂 #19，未被别的契约占用）。
       标题认不出来就会跳过第 3 段，看不到「结论已通过」，也就不会红。 */
    mutate: (s) => s
      .replace(/\*\*状态\*\*[：:][^\n]*/, '**状态**：`READY_FOR_REVIEW`（见 `issues.md` #19）')
      .replace('## 3. 复核', '## 3 复核')
      .replace(/- 结论：[^\n]*/, '- 结论：通过')
  },
  {
    name: '第 2 段标题少一个点 + 交付删空，不许免检',
    file: DELIVERED,
    mutate: (s) => s.replace(/## 2\. 交付[^\n]*\n[\s\S]*?(?=## 3)/, '## 2 交付\n\n')
  },
  {
    name: '照抄模板占位符不算交付',
    file: DELIVERED,
    mutate: (s) => s.replace(/## 2\. 交付[^\n]*\n[\s\S]*?(?=## 3)/, '## 2. 交付\n\n' + templateSeg2() + '\n')
  },
  {
    name: '第 1 段标题里出现「交付」二字，不能冒充第 2 段',
    file: DELIVERED,
    /* 第七种绕法（第六轮复核找出来的）：靠标题关键字找段落，
       `## 1. 任务（交付前必读）` 排在前面就会被当成交付段，
       真正的交付段改名 `## 2. 记录`、内容删空，也能绿。现在按编号认段。 */
    mutate: (s) => s
      .replace('## 1. 任务', '## 1. 任务（交付前必读）')
      .replace(/## 2\. 交付[^\n]*\n[\s\S]*?(?=## 3)/, '## 2. 记录\n\n')
  },
  {
    name: '挂一个不在「未解决」表里的编号不算欠债',
    file: DELIVERED,
    /* 状态降回 READY_FOR_REVIEW，欠债编号写一个不存在的 #999 */
    mutate: (s) => s.replace(/\*\*状态\*\*[：:][^\n]*/, '**状态**：`READY_FOR_REVIEW`（见 `issues.md` #999）')
  },
  {
    name: '一个编号不许被两份契约共用',
    file: DELIVERED,
    /* 阶段责任人挂着 #18（PLANNED，状态行后 300 字内可见）。让三级节点也挂 #18，
       两份共存 → 共用同一张欠债凭证。 */
    mutate: (s) => s.replace(/\*\*状态\*\*[：:][^\n]*/, '**状态**：`READY_FOR_REVIEW`（见 `issues.md` #18）')
  },
  {
    name: 'PASS 的结论不许是「有条件通过」',
    file: PASSED,
    mutate: (s) => s.replace(/- 结论：[^\n]*/, '- 结论：有条件通过（条件：补 e2e 断言）'),
    skip: !PASSED,
    skipWhy: '当前没有 PASS 状态的契约——等第一份转 PASS 后自动生效'
  },
  {
    name: 'PASS 绑一个库里不存在的归档提交，不许当通过',
    file: PASSED,
    /* 摘要复算那套撤掉之后，PASS 只剩「归档提交号」一个锚。
       编一个不存在的提交号，若是绿的，等于又回到「随便写个数就过」。 */
    /* 只改「复核对象」那一行：第 2 段里也可能提到归档提交，改那里等于什么都没改 */
    mutate: (s) => s.replace(/(复核对象[^\n]*?归档提交\s*`)[0-9a-f]{7,40}(`)/, '$1deadbeef$2'),
    skip: !PASSED,
    skipWhy: '当前没有 PASS 状态的契约——等第一份转 PASS 后自动生效'
  },
  {
    name: 'PASS 不注明「仅对原树有效」要被拦',
    file: PASSED,
    mutate: (s) => s.replace(/；仅对原树有效，未在现行树复核/g, ''),
    skip: !PASSED,
    skipWhy: '当前没有 PASS 状态的契约——等第一份转 PASS 后自动生效'
  }
];

const results = [];
const base = runFast();
const baseGreen = base.code === 0;

/* 副本是唯一被改写的地方；每个用例跑完仍要求副本逐字节还原，还原坏了就说明用例本身写错。 */
for (const c of cases) {
  /* 跳过的用例单列成「未覆盖」，不算进「全部被拦」——上一版就是这么虚报成 6 条的。 */
  if (c.skip) { results.push({ name: c.name, ok: true, run: false, info: c.skipWhy }); continue; }
  if (!baseGreen) { results.push({ name: c.name, ok: false, run: true, info: '基线本身不绿，绕法判定不可信——先把基线修绿' }); continue; }
  const p = path.join(DIR, c.file);
  const orig = fs.readFileSync(p);
  const text = orig.toString('utf8');
  const after = c.mutate(text);
  if (after === text) { results.push({ name: c.name, ok: false, run: true, info: `${c.file} 没被改动，用例写错了` }); continue; }
  let r;
  try {
    fs.writeFileSync(p, after, 'utf8');
    r = runFast();
  } finally {
    fs.writeFileSync(p, orig);
  }
  const restored = fs.readFileSync(p).equals(orig);
  if (!restored) {
    results.push({ name: c.name, ok: false, run: true, info: `${c.file} 在副本里没还原干净——用例自己有问题` });
    continue;
  }
  results.push({
    name: c.name, run: true,
    ok: r.code !== 0,
    info: r.code !== 0 ? '' : `门禁放行了这种绕法（${c.file}）`
  });
}

/* 真实归档目录零改动：不是「相信 finally」，而是每次都当场比对摘要。 */
const ZERO = '真实归档契约零改动（变异只发生在仓库外副本）';
fs.rmSync(DIR, { recursive: true, force: true });
const after = fingerprint(DIR_REAL);
const touched = [...new Set([...Object.keys(before), ...Object.keys(after)])]
  .filter((k) => before[k] !== after[k]);
if (touched.length) {
  results.push({
    name: ZERO, run: true, ok: false,
    info: `被改过的文件：${touched.join(', ')}——立刻 git checkout .agents/archive/contracts`
  });
} else {
  results.push({
    name: ZERO, run: true, ok: true, info: `${Object.keys(after).length} 个文件摘要一致`
  });
}

const failed = results.filter((r) => !r.ok);
/* 绕法用例的计数不含「零残留」这一条：它不是一种绕法，是隔离本身的证据 */
const ran = results.filter((r) => r.run && r.name !== ZERO);
const skipped = results.filter((r) => !r.run);
for (const r of results) {
  const tag = !r.run ? 'SKIP' : r.ok ? 'PASS' : 'FAIL';
  console.log(`${tag}  ${r.name}${r.info ? '  · ' + r.info : ''}`);
}
if (!baseGreen) {
  console.log('注意：当前基线本身不绿，上面「拦住」的结论可能来自别的原因，先修基线再跑一遍。');
}
console.log('');
const tail = skipped.length ? `（另 ${skipped.length} 条未覆盖：${skipped.map((r) => r.name).join('、')}）` : '';
console.log(failed.length
  ? `[不通过] ${failed.length}/${ran.length} 种绕法没被拦住`
  : `[通过] ${ran.length} 种已知绕法全部被拦${tail}`);
process.exit(failed.length ? 1 : 0);
