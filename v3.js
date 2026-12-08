'use strict';
/* ================= Cadence v3 适配层 =================
   v3 前端（public/v3.html）只认一份 S（和旧原型同一套结构）。
   这个文件负责 S ←→ SQLite 的双向翻译：
     GET  /api/v3/state  → { ok, rev, S }
     POST /api/v3/sync   → { ok, rev, written, errors, skipped }
   设计约束：
   1) 只写「owner_no = 我」的任务；别人的活一律只读（这是原版 Cadence 的硬规矩）。
   2) 不绕过 upsertTask：阶段区间、总截止、派段这些判定仍由原版服务端说了算。
   3) 冲突用 meta.rev 挡：客户端带着旧 rev 提交 → 409，让它重新拉一次。
*/

const REC = { day: '每日', week: '每周', month: '每月', quarter: '每季度', half: '每半年', year: '每年' };
/* 服务端的 stages 是 JSON 文本列；这里自己解析，别依赖 server.js 的内部函数 */
function parseStagesLocal(raw) {
  try { const a = JSON.parse(raw || '[]'); return Array.isArray(a) ? a : []; } catch (e) { return []; }
}

function cycleToRec(c) { return REC[String(c || '').toLowerCase()] || ''; }

/* ---------- 读：服务端任务 → S ---------- */
function buildState(ctx) {
  const { db, me, st, today } = ctx;
  const roster = st.roster || [];
  const emp = {};
  roster.forEach(e => { emp[e.no] = e; });

  const catNames = {};
  db.prepare('SELECT id,name FROM cat').all().forEach(c => { catNames[c.id] = c.name; });

  const users = {};
  roster.forEach(e => {
    users[e.no] = {
      no: e.no, n: e.name, dept: e.dept,
      role: (st.subs || []).some(s => s.no === e.no) ? 'member' : e.role,
      home: 'home', sup: e.mgrNo || '', team: ''
    };
  });
  /* 自己对不对得上主管：有下属的人按 lead 显示，其余 member */
  const isLead = (st.subs || []).length > 0;
  const myDept = (emp[me] || {}).dept || '';

  /* 分类：原版按 owner_no 每人一棵树，成员自己往往没有树（1002 一棵都没有），
     所以要把「我可见任务所引用到的分类」的属主树也并进来，否则别人的任务只剩 id。
     0.17.5：同部门成员的树也并进来——部门通用分类树挂在一个人名下，组内都能选、都能读；
     写仍然只写 owner_no=我 的那一棵。 */
  const catOwners = new Set([me]);
  (st.tasks || []).forEach(t => { if (t.ownerNo) catOwners.add(t.ownerNo); if (t.publisherNo) catOwners.add(t.publisherNo); });
  const deptNos = new Set((roster || []).filter(e => e.dept === myDept).map(e => e.no));
  deptNos.forEach(no => catOwners.add(no));
  const catRows = [];
  const catSeen = new Set();
  const qCat = db.prepare('SELECT id,owner_no,name,parent_id,sort FROM cat WHERE owner_no=? ORDER BY sort,id');
  catOwners.forEach(no => qCat.all(no).forEach(r => { if (!catSeen.has(r.id)) { catSeen.add(r.id); catRows.push(r); } }));
  const byId = {}; catRows.forEach(r => { byId[r.id] = r; });
  const sorted = catRows.slice().sort((a, b) => (Number(a.sort) || 0) - (Number(b.sort) || 0) || String(a.id).localeCompare(String(b.id)));
  const cats = [];
  sorted.filter(r => !r.parent_id || !byId[r.parent_id]).forEach(r => {
    cats.push({ id: r.id, p: null, n: r.name, d: 1, own: r.owner_no === me, by: r.owner_no, sort: Number(r.sort) || 0 });
  });
  sorted.filter(r => r.parent_id && byId[r.parent_id]).forEach(r => {
    cats.push({ id: r.id, p: r.parent_id, n: r.name, d: 2, own: r.owner_no === me, by: r.owner_no, sort: Number(r.sort) || 0 });
  });

  const recById = {};
  (st.routines || []).forEach(r => { recById[r.id] = cycleToRec(r.cycle); });
  /* 常规模板：规则步数要能回到页面上，否则「我设了 17 段」在 v3 只剩一条空壳。 */
  const ruleSteps = new Map();
  const ruleMeta = new Map();
  (st.rules || []).forEach(r => { ruleSteps.set(r.id, Array.isArray(r.steps) ? r.steps : []); ruleMeta.set(r.id, { cycle: r.cycle, policy: r.policy || 'prev' }); });
  (st.routines || []).forEach(r => {
    if (!ruleSteps.has(r.id)) ruleSteps.set(r.id, Array.isArray(r.steps) ? r.steps : []);
    if (!ruleMeta.has(r.id)) ruleMeta.set(r.id, { cycle: r.cycle, policy: r.policy || 'prev' });
  });

  const tasks = [];
  const units = [];
  (st.tasks || []).forEach(t => {
    const rec = t.type === 'routine' ? (recById[t.routineId] || '每月') : '';
    tasks.push({
      id: t.id, t: t.title,
      owner: t.ownerNo, assignee: t.assigneeNo || '', by: t.publisherNo || t.ownerNo,
      dept: (emp[t.assigneeNo] || {}).dept || '',
      cat: t.cat2 || t.cat1 || '',
      st: t.status, start: t.start || '', due: t.end || '', plan: t.planDate || '',
      doneAt: t.doneAt || '', createdAt: t.createdAt || '',
      rec, rmode: 'chain',
      imp: !!t.imp, pri: Number(t.urg) >= 2 ? '高' : (Number(t.urg) === 0 && t.urg != null ? '低' : '中'),
      tags: [], ck: [], note: '', nx: '', seen: true, wf: '', wfSince: '',
      ins: (t.observers || []).map(no => (emp[no] || {}).name).filter(Boolean),
      v3type: t.type, v3depth: t.depth || 0, v3parent: t.parentTaskId || ''
    });
    (t.stages || []).forEach((s, i) => {
      const sid = t.id + '#' + (s.id || ('s' + i));
      units.push({
        id: sid, task: t.id,
        kind: s.pid ? 'occ' : 'stage',
        parent: s.pid ? (t.id + '#' + s.pid) : '',
        seq: i + 1,
        t: s.name || ('段 ' + (i + 1)),
        start: s.start || s.plan || '',
        due: s.end || s.date || '',
        time: s.time || '',
        owner: s.who || '',
        dispatch: s.who ? 'recv' : 'none',
        exec: s.done ? 'done' : 'todo',
        doneAt: s.doneAt || ''
      });
    });
  });

  const star = tasks.filter(t => t.imp && t.owner === me).map(t => t.id);

  const S = {
    ver: 'cadenceUni.v3.a',
    me, view: 'home',
    scope: { mine: 'mine', dept: myDept, rng: 'me' },
    todos: [], vt: { mine: 'list', dept: 'overview' },
    mon: [Number(String(today).slice(0, 4)), Number(String(today).slice(5, 7)) - 1],
    selCat: '', selDay: today, expanded: {},
    f: { q: '', scope: '', shape: '', collab: '', st: '', who: '', imp: false, star: false, pub: false, late: false, over: false },
    starMap: { [me]: star },
    reports: [], logs: {}, pubFold: false, stPop: '', colmode: 'full', logOpen: false,
    cfg: { waitY: 3, waitR: 7, riskDays: 3, mineWorkday: true, todoInDept: false },
    users, cats, catNames,
    deptCat: myDept ? { [myDept]: catRows.filter(r => deptNos.has(r.owner_no) || r.owner_no === me).map(r => r.id) } : {},
    tasks, units, series: []
  };
  S.users[me] = Object.assign({}, S.users[me], { role: isLead ? 'lead' : (S.users[me] || {}).role || 'member' });

  /* 周期实例折叠：原版一个 rule 生成几十上百期（每日站会 101 期），
     全平铺到「今日」会变成 100 条同名任务。这里按 routineId 归成一个系列：
       serCur=1 的那一期正常显示，其余只作为系列历史（列表过滤掉、系列视图仍能数期次）。 */
  const groups = new Map();
  (st.tasks || []).forEach(t => {
    if (t.type === 'routine' && t.routineId) {
      if (!groups.has(t.routineId)) groups.set(t.routineId, []);
      groups.get(t.routineId).push(t);
    }
  });
  groups.forEach((rows, rid) => {
    const sid = 'ser_' + rid;
    /* 「当期」不是日历上的今天，而是「这一系列还欠着的最早一期」。
       旧写法拿 start<=today<=end 找，但 routine 的 start 存的是计划完成日（end 常为空），
       会把已经做完的 11-30 期当当期，同时期系列里 07-31 的欠账被藏起来。 */
    const cycle = (ruleMeta.get(rid) || {}).cycle || '';
    const at = r => {
      const p = String(r.id || '').split('_').slice(-1)[0] || '';
      /* 周/日的实例 id 本身就是周期锚点（2026-12-07）；月/年的 planDate 是本次周期起点。
         不能一律用 start/due：周报的 start 存的是本周截止（12-11），会把 12-07 这一周漏掉。 */
      if ((cycle === 'week' || cycle === 'day') && /^\d{4}-\d{2}-\d{2}$/.test(p)) return p;
      return String(r.planDate || r.start || r.end || '');
    };
    const open = rows.filter(r => r.status !== 'done').sort((a, b) => at(a).localeCompare(at(b)));
    const past = rows.filter(r => at(r) && at(r) <= today).sort((a, b) => at(a).localeCompare(at(b)));
    const current = past[past.length - 1];
    const openPast = open.filter(r => at(r) && at(r) <= today);
    /* 当期仍按日期切（月薪 11 月期就是 11 月期），但当期已做完时要退到最早的欠账，
       否则周报会拿已完成的 11-30 期当「当期」，把 07-31 的欠账藏掉。 */
    const cur = (current && current.status !== 'done') ? current
      : (openPast[0] || current || open[0] || rows.slice().sort((a, b) => at(a).localeCompare(at(b)))[0]);
    rows.forEach(r => {
      const t = tasks.find(x => x.id === r.id);
      if (t) { t.series = sid; t.ser = sid; t.serCur = r.id === cur.id ? 1 : 0; }
    });
    const rawTitle = String(cur.title || '');
    const clean = rawTitle.replace(/\s*\d{4}[-/]\d{1,2}([-/]\d{1,2})?\s*$/, '').trim() || rawTitle;
    S.series.push({
      id: sid, owner: cur.ownerNo, t: clean, freq: recById[rid] || '每月',
      cycle: (ruleMeta.get(rid) || {}).cycle || '',
      policy: (ruleMeta.get(rid) || {}).policy || 'prev',
      steps: ruleSteps.get(rid) || [],
      curFallback: !!(current && cur.id !== current.id),
      n: rows.length, done: rows.filter(r => r.status === 'done').length
    });
  });
  return S;
}

/* ---------- 写：S → 服务端 ---------- */
function stageSnapshot(list) {
  return list.map(s => [s.id || '', s.name || '', s.start || '', s.end || '', s.date || '', s.time || '', s.done ? 1 : 0, s.pid || '']);
}

function sync(ctx) {
  const { db, me, body, upsertTask, applySync, upsertCat } = ctx;
  const S = body.S || {};
  const rev = Number(body.rev || 0);
  const cur = Number(db.prepare("SELECT v FROM meta WHERE k='rev'").get().v);
  if (rev && rev !== cur) return { ok: false, conflict: true, rev: cur, msg: '数据已被别人改过，已重新加载' };

  const myRows = new Map(db.prepare('SELECT * FROM task WHERE owner_no=?').all(me).map(r => [r.id, r]));
  const myCatRows = db.prepare('SELECT id,parent_id FROM cat WHERE owner_no=?').all(me);
  const myCatIds = new Set(myCatRows.map(r => r.id));
  const unitsBy = {};
  (S.units || []).forEach(u => { (unitsBy[u.task] = unitsBy[u.task] || []).push(u); });

  const catMap = {};
  (S.cats || []).forEach(c => { catMap[c.id] = c; });

  let written = 0, changed = 0;
  const errors = [];
  const skipped = [];
  const keep = new Set();

  for (const t of (S.tasks || [])) {
    if (myRows.has(t.id)) keep.add(t.id);          // 我的行：留着（含"转交出去"的情况，不允许靠 sync 悄悄换人）
    if (t.owner !== me) { if (myRows.has(t.id)) skipped.push('「' + t.t + '」不是你的任务，改动没有提交'); continue; }
    /* 原版 stateFor 会按窗口在内存里铺「未来期」（如 2027-02 的每日站会），
       这些行库里还没有；v3 绝不能把它们当新任务插进去，否则每保存一次就长一批。 */
    if (!myRows.has(t.id) && (t.v3type === 'routine' || t.rec)) continue;
    keep.add(t.id);

    const us = (unitsBy[t.id] || []).slice().sort((a, b) => a.seq - b.seq);
    const tops = us.filter(u => !u.parent);
    let start = t.start || '', end = t.due || '';
    tops.forEach(u => {
      if (u.start && (!start || u.start < start)) start = u.start;
      if (u.due && (!end || u.due > end)) end = u.due;
    });

    const row0 = myRows.get(t.id);
    const oldById = new Map((row0 ? parseStagesLocal(row0.stages) : []).map(x => [x.id, x]));
    const stages = us.map(u => {
      const sid = String(u.id).replace(t.id + '#', '');
      const o = oldById.get(sid) || {};
      const done = u.exec === 'done';
      return Object.assign({}, o, {
        id: sid,
        name: u.t || '',
        start: u.start || '',
        end: u.due || '',
        date: u.due || u.start || o.date || '',
        time: u.time || o.time || '',
        done,
        pid: u.parent ? String(u.parent).replace(t.id + '#', '') : null,
        /* 段负责人 / 完成人 / 完成时间不归 v3 管，原样带回去，别在整段回传时抹掉 */
        who: o.who == null ? null : o.who,
        doneAt: done ? (o.doneAt || new Date().toISOString()) : null
      });
    });

    const c = catMap[t.cat] || null;
    const payload = {
      id: t.id, title: t.t, start, end,
      status: t.st, cat1: c ? (c.p || c.id) : null, cat2: c ? c.id : null,
      imp: t.imp ? 1 : 0,
      urg: t.pri === '高' ? 2 : (t.pri === '低' ? 0 : 1),
      dueDate: end,
      stages
    };

    const row = row0;
    if (row) {
      const same = String(row.title || '') === String(payload.title || '')
        && String(row.start_date || '') === String(start || '')
        && String(row.end_date || '') === String(end || '')
        && String(row.status || '') === String(t.st || '')
        && String(row.cat2 || '') === String(payload.cat2 || '')
        && String(row.cat1 || '') === String(payload.cat1 || '')
        && Number(row.imp || 0) === Number(payload.imp)
        && Number(row.urg == null ? 1 : row.urg) === Number(payload.urg)
        && JSON.stringify(stageSnapshot(ctx.parseStages(row.stages))) === JSON.stringify(stageSnapshot(stages));
      if (same) continue;
    }
    const r = upsertTask(me, payload);
    if (r && r.ok) { written++; changed++; }
    else errors.push((r && r.msg) || ('「' + t.t + '」保存失败'));
  }

  /* 删除：库里我有、但 S 里已经没有的。走原版 applySync，墓碑/脱钩/知情人都由它处理 */
  const gone = [...myRows.keys()].filter(id => !keep.has(id));
  if (gone.length) {
    const r = applySync(me, { del: { tasks: gone } });
    written += r.n || 0; changed += r.n || 0;
  }
  /* 分类树：只写「我的」那棵。S.cats 里还并着同部门/别人任务引用的分类，
     那些只用于显示和选，不能借一次 sync 改到自己名下。 */
  let catWritten = 0;
  if (Array.isArray(S.cats) && typeof upsertCat === 'function') {
    const incoming = new Map();
    (S.cats || []).forEach(c => { if (c && c.id) incoming.set(String(c.id), c); });
    for (const c of incoming.values()) {
      const id = String(c.id);
      if (!/^[A-Za-z0-9_-]{1,64}$/.test(id)) continue;
      const exists = db.prepare('SELECT owner_no FROM cat WHERE id=?').get(id);
      if (exists && exists.owner_no !== me) continue;
      if (!exists && !c.own) continue;              // 别人的树，不落库
      const name = String(c.n || '').trim().slice(0, 40);
      if (!name) continue;
      const parent = c.p ? String(c.p) : null;
      if (parent === id) continue;
      if (parent && !myCatIds.has(parent) && !(incoming.get(parent) || {}).own) continue;
      const sort = Number(c.sort) || 0;
      const old = db.prepare('SELECT name,parent_id,sort FROM cat WHERE id=?').get(id);
      if (old && old.name === name && (old.parent_id || null) === parent && (Number(old.sort) || 0) === sort) continue;
      const ok = upsertCat(me, {
        id, name,
        level: Number(c.d) === 2 ? 2 : 1,
        parentId: parent,
        sort
      });
      if (ok) catWritten++;
    }
    /* 删除：只删自己的、S 里已经没有的；被 task/rule 引用的一律留着，宁可留一个空节点，不弄丢挂账。 */
    for (const id of myCatIds) {
      if (incoming.has(id)) continue;
      const used = db.prepare('SELECT 1 FROM task WHERE cat1=? OR cat2=? LIMIT 1').get(id, id)
        || db.prepare('SELECT 1 FROM rule WHERE cat1=? OR cat2=? LIMIT 1').get(id, id);
      if (used) continue;
      catWritten += db.prepare('DELETE FROM cat WHERE id=? AND owner_no=?').run(id, me).changes;
    }
  }
  if (changed || catWritten) {
    if (typeof ctx.bumpRev === 'function') ctx.bumpRev();
  }

  return { ok: true, rev: Number(db.prepare("SELECT v FROM meta WHERE k='rev'").get().v), written, cats: catWritten, errors, skipped: skipped.slice(0, 5) };
}

module.exports = { buildState, sync, cycleToRec };
