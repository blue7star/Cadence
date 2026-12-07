'use strict';
/* 行政任务 CSV → Cadence 生产库（一次导入，不跑服务端进程）
   用法：
     node tools/import-admin.js --db data/workbench.db \
       --file "【张三】….csv" --file "【李四】….csv" \
       --map "张三:9101,李四:9102" [--owner 备用工号] [--dry]
   映射：
     一级项目 → cat lvl1，二级项目 → cat lvl2，工作事项｜工作内容 → task.title
     频率/任务类型进 std（v3 暂不展示）；计划/实际完成、状态、优先级照搬
   去重：同 owner + 同标题 + 同起止 → 只留一条
   注意：负责人必须在花名册（emp）里有工号；没有的话先跑 import-emp.js 或手工加人。
*/
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { DatabaseSync } = require('node:sqlite');

const args = process.argv.slice(2);
const opt = { db: path.join(__dirname, '..', 'data', 'workbench.db'), owner: '', files: [], map: {}, dry: false };
for (let i = 0; i < args.length; i++) {
  const a = args[i];
  if (a === '--db') opt.db = path.resolve(args[++i]);
  else if (a === '--owner') opt.owner = String(args[++i] || '').trim();
  else if (a === '--file') opt.files.push(args[++i]);
  else if (a === '--map') String(args[++i] || '').split(',').forEach(p => { const [n, no] = p.split(':'); if (n && no) opt.map[n.trim()] = no.trim(); });
  else if (a === '--dry') opt.dry = true;
  else throw new Error('未知参数 ' + a);
}
if (!opt.files.length) throw new Error('必须给至少一个 --file');
if (!opt.owner && !Object.keys(opt.map).length) throw new Error('必须给 --map 或 --owner');

function parseCsv(text) {
  const rows = [];
  let row = [], cell = '', q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) {
      if (c === '"' && text[i + 1] === '"') { cell += '"'; i++; }
      else if (c === '"') q = false;
      else cell += c;
    } else if (c === '"') q = true;
    else if (c === ',') { row.push(cell); cell = ''; }
    else if (c === '\n') { row.push(cell); cell = ''; rows.push(row); row = []; }
    else if (c !== '\r') cell += c;
  }
  if (cell || row.length) { row.push(cell); rows.push(row); }
  const head = rows.shift();
  return rows.filter(r => r.some(x => String(x).trim())).map(r => {
    const o = {};
    head.forEach((h, i) => { o[h.trim()] = (r[i] || '').trim(); });
    return o;
  });
}
function nd(s) {
  s = (s || '').trim();
  const m = s.match(/^(\d{4})[-/.年](\d{1,2})[-/.月](\d{1,2})/);
  return m ? `${m[1]}-${String(+m[2]).padStart(2, '0')}-${String(+m[3]).padStart(2, '0')}` : '';
}
const now = new Date().toISOString();
const ST = { '待开展': 'todo', '进行中': 'doing', '已完成': 'done', '暂缓': 'paused' };
const rows = [];
for (const f of opt.files) rows.push(...parseCsv(fs.readFileSync(f, 'utf8').replace(/^\uFEFF/, '')));

const db = new DatabaseSync(opt.db);
const empOf = db.prepare('SELECT no,name,dept FROM emp WHERE no=?');
const ownerOf = (r) => opt.map[r['负责人']] || (r['负责人'] ? opt.owner : '');
/* 花名册校验：没有这个工号就整批拒绝，避免建出一堆没人认领的任务 */
const missing = new Set();
rows.forEach(r => { const no = ownerOf(r); if (r['负责人'] && (!no || !empOf.get(no))) missing.add(r['负责人'] + '→' + (no || '(未映射)')); });
if (missing.size) {
  console.error('这些负责人不在花名册/没有映射，先补人再导入：\n  ' + [...missing].join('\n  '));
  process.exit(2);
}

/* 分类树：每个 owner 各建一棵（原版 cat 按 owner_no 分树） */
const roots = new Map();   // own||l1 -> id
const leaves = new Map();  // own||l1||l2 -> id
rows.forEach(r => {
  const own = ownerOf(r); if (!own) return;
  const l1 = r['一级项目'] || '未分类项目';
  const rk = own + '||' + l1;
  if (!roots.has(rk)) roots.set(rk, 'impc_' + crypto.createHash('sha1').update(rk).digest('hex').slice(0, 12));
  const l2 = r['二级项目'] || r['工作事项'] || '（未命名事项）';
  const lk = rk + '||' + l2;
  if (!leaves.has(lk)) leaves.set(lk, roots.get(rk) + '_' + crypto.createHash('sha1').update(lk).digest('hex').slice(0, 8));
});
const catExists = db.prepare('SELECT id FROM cat WHERE id=? AND owner_no=?');
const insCat = db.prepare('INSERT INTO cat(id,owner_no,lvl,parent_id,name,sort,updated_at) VALUES(?,?,?,?,?,?,?)');
let catNew = 0;
for (const [rk, id] of roots) {
  const [own, l1] = rk.split('||');
  if (!catExists.get(id, own)) { if (!opt.dry) insCat.run(id, own, 1, null, l1, 0, now); catNew++; }
}
for (const [lk, id] of leaves) {
  const [own, l1, l2] = lk.split('||');
  if (!catExists.get(id, own)) { if (!opt.dry) insCat.run(id, own, 2, roots.get(own + '||' + l1), l2, 0, now); catNew++; }
}

const tExists = db.prepare('SELECT id FROM task WHERE owner_no=? AND title=? AND start_date=? AND end_date=?');
const ins = db.prepare(`INSERT INTO task(id,owner_no,assignee_no,type,title,std,start_date,end_date,time,status,cat1,cat2,imp,urg,stages,routine_id,plan_date,source_id,detached,intake_status,created_at,updated_at,publisher_no,due_date,done_at)
VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`);
let added = 0, dup = 0, unassigned = 0;
const per = {};
for (const r of rows) {
  const own = ownerOf(r);
  if (!own) { unassigned++; continue; }
  const l1 = r['一级项目'] || '未分类项目';
  const l2 = r['二级项目'] || r['工作事项'] || '（未命名事项）';
  const wt = r['工作事项'] || '';
  const ct = r['工作内容'] || '（无描述）';
  const title = (wt ? wt + '｜' : '') + ct;
  const start = nd(r['计划开始时间']), due = nd(r['计划完成时间']);
  if (tExists.get(own, title, start, due)) { dup++; continue; }
  const st = ST[r['任务状态']] || 'todo';
  const doneAt = st === 'done' ? nd(r['实际完成时间']) : '';
  const pr = r['优先级'] || '中';
  const id = 'impa_' + crypto.createHash('sha1').update([own, title, start, due].join('|')).digest('hex').slice(0, 16);
  if (!opt.dry) {
    ins.run(id, own, own, 'temp', title, [r['工作频率'], r['任务类型']].filter(Boolean).join('｜'), start, due, '', st,
      roots.get(own + '||' + l1), leaves.get(own + '||' + l1 + '||' + l2), 0,
      pr === '高' ? 2 : (pr === '低' ? 0 : 1), '[]', null, '', null, 0, null,
      now, now, own, due, doneAt);
  }
  added++; per[own] = (per[own] || 0) + 1;
}
if (!opt.dry) {
  const cur = Number(db.prepare("SELECT v FROM meta WHERE k='rev'").get().v) || 0;
  db.prepare("UPDATE meta SET v=? WHERE k='rev'").run(String(cur + 1));
}
db.close();
console.log(JSON.stringify({
  db: opt.db, dry: opt.dry, rows: rows.length,
  tasksAdded: added, duplicatesSkipped: dup, unassignedSkipped: unassigned, perOwner: per,
  cats: { l1: [...roots.keys()].length, l2: [...leaves.keys()].length }, catsNew: catNew
}, null, 2));
