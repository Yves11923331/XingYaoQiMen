#!/usr/bin/env node
/* ============================================================================
 * _check_rules.js —— 三条「注释型硬规则」的机器门禁（2026-12-07）
 * ----------------------------------------------------------------------------
 * 00-接手先读 §5 的坑，过去只写在文档里：
 *   ④ 老 UI 判定有两份（ui.js 与 snapshot.js），必须同口径；
 *   ⑥ 格子底色只能写 style.backgroundColor（style.background 会清掉星野/辉光）；
 *   ② 中宫课（#xkMini）的屏上字号改了，snapshot.js 的 XK 必须同步。
 * 文档靠人记，这里把它们变成退出码。
 *
 * 跑法：node 校验/_check_rules.js
 * ========================================================================== */
'use strict';
const fs = require('fs'), path = require('path');

const ROOT = path.join(__dirname, '..');
const WEB = path.join(ROOT, 'web');
const read = f => fs.readFileSync(path.join(WEB, f), 'utf8');

let pass = 0, fail = 0;
const ok = (c, m) => { c ? pass++ : (fail++, console.log('  ✗ ' + m)); };

function walk(dir, out) {
  for (const n of fs.readdirSync(dir)) {
    const p = path.join(dir, n);
    if (fs.statSync(p).isDirectory()) walk(p, out);
    else if (n.endsWith('.js')) out.push(p);
  }
  return out;
}
/* web/js/ui/*.js 是 ui.js 的分段源（由 tools/ui_bundle.py 拼回），运行时只有 ui.js。
   规则扫运行时那份就够，扫分段会把同一段代码数成两份。 */
const jsFiles = walk(path.join(WEB, 'js'), []).concat(walk(path.join(WEB, 'plugins'), []))
  .filter(f => !f.includes(path.sep + 'js' + path.sep + 'ui' + path.sep));
const idx = f => f.replace(WEB + path.sep, '').replace(/\\/g, '/');

/* ---------- ① oldUIOn：判据只允许一份实现（ui.js 只准转发） ---------- */
const defs = [];
for (const f of jsFiles) {
  const s = fs.readFileSync(f, 'utf8');
  const n = (s.match(/function\s+oldUIOn\s*\(/g) || []).length;
  if (n) defs.push({ file: idx(f), n: n });
}
const impls = defs.filter(d => d.file !== 'js/ui.js');
ok(impls.length === 1 && impls[0].file === 'js/snapshot.js',
  'oldUIOn 的判据实现应只有 js/snapshot.js 一份，实际：'
  + (impls.map(d => d.file + '×' + d.n).join('、') || '无'));

const ui = read('js/ui.js');
/* ui.js 允许有同名函数，但函数体只能是一句转发；出现别的逻辑就报红 */
ok(/function\s+oldUIOn\s*\(\)\s*\{\s*return[^}]*Snap\.oldUIOn/.test(ui),
  'ui.js 的 oldUIOn 只能转发 Snap.oldUIOn（别再各写一份判据）');
ok(/oldUIOn:\s*oldUIOn/.test(read('js/snapshot.js')), 'snapshot.js 应把 oldUIOn 挂到 window.Snapshot 上');

/* ---------- ② 格子底色：禁止 style.background 赋值 ---------- */
const bad = [];
for (const f of jsFiles) {
  const s = fs.readFileSync(f, 'utf8');
  const re = /\.style\.background\s*=(?!=)/g;
  let m;
  while ((m = re.exec(s))) {
    const line = s.slice(0, m.index).split('\n').length;
    bad.push(idx(f) + ':' + line);
  }
}
ok(bad.length === 0, '这些地方用了 style.background（会清掉星野/辉光），改成 backgroundColor/backgroundImage：'
  + bad.join('、'));

/* ---------- ③ 中宫课 XK ↔ CSS 字号同步 ---------- */
const snap = read('js/snapshot.js');
const css = read('css/app.css');
const numOf = (obj, key) => {
  const m = snap.match(new RegExp(key + ':\\s*\\{[^}]*?fs:\\s*([\\d.]+)'));
  return m ? +m[1] : NaN;
};
const cssFS = sel => {
  const i = css.indexOf(sel + ' {');
  if (i < 0) return NaN;
  const blk = css.slice(i, css.indexOf('}', i));
  const m = blk.match(/font-size:\s*([\d.]+)px/);
  return m ? +m[1] : NaN;
};
const pairs = [
  ['XK.name.fs ↔ #xkMiniGrid .xcell .nm', numOf('name', 'name'), cssFS('#view-chart.lesson-on #xkMiniGrid .xcell .nm')],
  ['XK.qin.fs ↔ #xkMiniGrid .xcell.qin .nm', numOf('qin', 'qin'), cssFS('#view-chart.lesson-on #xkMiniGrid .xcell.qin .nm')],
  ['XK.mark.fs ↔ #xkMini .xkmark', numOf('mark', 'mark'), cssFS('#view-chart.lesson-on #xkMini .xkmark')],
  ['XK.stem.fs ↔ 时干 .nm', numOf('stem', 'stem'), cssFS('#view-chart.lesson-on #xkMiniGrid .xcell:nth-child(4) .nm')]
];
for (const [label, a, b] of pairs) {
  ok(isFinite(a) && isFinite(b) && a === b,
    label + ' 不同步：snapshot ' + a + 'px / CSS ' + b + 'px（改一处要改两处）');
}

if (!fail) console.log('三条硬规则一致：oldUIOn 单份 · 无 style.background · XK 字号与 CSS 同步');
console.log(`\n硬规则门禁：${pass} 过 / ${fail} 败`);
process.exit(fail ? 1 : 0);
