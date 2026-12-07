#!/usr/bin/env node
/* ============================================================================
 * _check_ui_bundle.js —— ui.js 必须是 web/js/ui/*.js 的最新拼接（2026-12-07）
 * ----------------------------------------------------------------------------
 * 界面层拆成 7 个分段源文件后，web/js/ui.js 变成**生成物**。
 * 这道门禁防两种事故：
 *   ① 改了分段忘记拼（浏览器/构建还在跑旧 ui.js）；
 *   ② 有人直接改 ui.js（下次构建会被覆盖，改动丢失）。
 * 拼接器：tools/ui_bundle.py（顺序 = 文件名排序，00-core → 60-init）。
 *
 * 跑法：node 校验/_check_ui_bundle.js
 * ========================================================================== */
'use strict';
const fs = require('fs'), path = require('path');
const { execFileSync } = require('child_process');

const ROOT = path.join(__dirname, '..');
const SRC = path.join(ROOT, 'web', 'js', 'ui');
let pass = 0, fail = 0;
const ok = (c, m) => { c ? pass++ : (fail++, console.log('  ✗ ' + m)); };

/* ① 分段存在且顺序可预期 */
const files = fs.existsSync(SRC)
  ? fs.readdirSync(SRC).filter(f => f.endsWith('.js')).sort()
  : [];
ok(files.length >= 5, 'web/js/ui/ 分段文件太少（' + files.length + ' 个），是不是被清空了？');
ok(files[0] === '00-core.js', '第一段必须是 00-core.js（实际 ' + files[0] + '）');
ok(files[files.length - 1] === '60-init.js', '最后一段必须是 60-init.js（实际 ' + files[files.length - 1] + '）');

/* ② 拼接器校验：ui.js 与分段逐字一致 */
try {
  const out = execFileSync('python3', [path.join(ROOT, 'tools', 'ui_bundle.py'), '--check'],
    { cwd: ROOT, encoding: 'utf8' });
  ok(true, '');
  process.stdout.write('  ✓ ' + out.trim() + '\n');
} catch (e) {
  const msg = ((e.stderr || '') + (e.stdout || '')).trim().split('\n')[0] || '未知错误';
  ok(false, msg);
}

/* ③ 生成物要有横幅，提醒别手改 */
const ui = fs.readFileSync(path.join(ROOT, 'web', 'js', 'ui.js'), 'utf8');
ok(/tools\/ui_bundle\.py/.test(ui.slice(0, 400)), 'ui.js 顶部缺少「由 ui_bundle.py 生成」横幅');

/* ④ index.html 仍然只加载 ui.js（别改成逐个加载分段：file:// 下它们不共享闭包） */
const idx = fs.readFileSync(path.join(ROOT, 'web', 'index.html'), 'utf8');
ok(indexOfScript(idx, 'js/ui.js'), 'index.html 没有加载 js/ui.js');
ok(!indexOfScript(idx, 'js/ui/00-core.js'), 'index.html 不应直接加载分段（会丢共享闭包）');
function indexOfScript(s, src) { return s.indexOf('src="' + src + '"') >= 0; }

console.log(`\nui.js 拼接门禁：${pass} 过 / ${fail} 败`);
process.exit(fail ? 1 : 0);
