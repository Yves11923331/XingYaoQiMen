#!/usr/bin/env node
/* ============================================================================
 * _check_backup.js —— 设置备份 / 导入的自测（jsdom，走真 index.html）
 * ----------------------------------------------------------------------------
 * 2026-12-07 新增「设置 → 数据 → 导出 / 导入」。导入等于接受一份外部文件，
 * 所以这里钉住四件事：
 *   ① 导出的 JSON 形状（format / version / settings）；
 *   ② 往返：导出 → 改 → 导入，主题 / 不透明度真的回来；
 *   ③ 拒绝：非 JSON、不是本 App 的备份、settings 为 null/数组；
 *   ④ 收口：数值夹紧、插件键只收布尔、非 data:image 的字符串不进背景图。
 *
 * 跑法：NODE_PATH=/root/dsh-dom/node_modules node 校验/_check_backup.js
 * ========================================================================== */
'use strict';
const fs = require('fs'), path = require('path');
const { JSDOM } = require('jsdom');

const ROOT = path.join(__dirname, '..');
const html = fs.readFileSync(path.join(ROOT, 'web', 'index.html'), 'utf8');
const dom = new JSDOM(html, { runScripts: 'dangerously', pretendToBeVisual: true, url: 'http://127.0.0.1:8766/index.html' });
const win = dom.window, doc = win.document;
for (const s of [...doc.querySelectorAll('script[src]')].map(x => x.getAttribute('src')).filter(x => !/^https?:/.test(x))) {
  win.eval(fs.readFileSync(path.join(ROOT, 'web', s.replace(/\?.*$/, '')), 'utf8'));
}
win.document.dispatchEvent(new win.Event('DOMContentLoaded', { bubbles: true }));

let pass = 0, fail = 0;
const ok = (c, m) => { c ? pass++ : (fail++, console.log('  ✗ ' + m)); };
const S = win.Store;
const text = S.exportText();
let d = null;
try { d = JSON.parse(text); } catch (e) {}

/* ---------- ① 导出形状 ---------- */
ok(!!d, 'exportText() 必须是合法 JSON');
ok(d && d.format === 'xingyao.settings', 'format 应为 xingyao.settings');
ok(d && d.version === win.XYQ_VER.version, '导出应带 version（来自 version.js）');
ok(d && d.settings && typeof d.settings === 'object', '导出应带 settings 对象');

/* ---------- ② 往返 ---------- */
d.settings.theme = 'slate';
d.settings.opacity = 33;
const r = S.importSettings(JSON.stringify(d));
ok(S.settings.theme === 'slate', '导入后主题应为 slate');
ok(S.settings.opacity === 33, '导入后不透明度应为 33');
ok(r.count > 10, '返回值应带导入键数（实际 ' + r.count + '）');

/* ---------- ③ 拒绝非法文件 ---------- */
const rejects = (s, why) => {
  try { S.importSettings(s); ok(false, why + '：本该被拒'); }
  catch (e) { ok(true, why); }
};
rejects('not json', '非 JSON');
rejects('{"a":1}', '缺 format');
rejects(JSON.stringify({ format: 'xingyao.settings', settings: null }), 'settings 为 null');
rejects(JSON.stringify({ format: 'xingyao.settings', settings: [] }), 'settings 为数组');

/* ---------- ④ 收口 ---------- */
const evil = JSON.parse(text);
evil.settings = {
  opacity: 999, lat: -999, plugins: { mu: true, junk: 'x' },
  bgImage: 'javascript:alert(1)', rendImage: 'data:image/png;base64,AAAA'
};
S.importSettings(JSON.stringify(evil));
ok(S.settings.opacity === 100, '不透明度 999 应夹到 100（实际 ' + S.settings.opacity + '）');
ok(S.settings.lat === -90, '纬度 -999 应夹到 -90（实际 ' + S.settings.lat + '）');
ok(S.settings.plugins.mu === true && S.settings.plugins.junk === undefined, '插件键只收布尔白名单');
ok(S.settings.bgImage === '', '非 data:image 的 bgImage 应被拒');
ok(S.settings.rendImage === 'data:image/png;base64,AAAA', '合法 dataURL 应保留');

/* ---------- ⑤ 缺键回默认（老备份也能导） ---------- */
S.importSettings(JSON.stringify({ format: 'xingyao.settings', settings: { theme: 'blue' } }));
ok(S.settings.theme === 'blue' && S.settings.opacity === 75 && S.settings.lat === 39.9348,
  '缺键应回默认值（opacity=75 / 北京坐标）');

console.log(`\n设置备份自测：${pass} 过 / ${fail} 败`);
process.exit(fail ? 1 : 0);
