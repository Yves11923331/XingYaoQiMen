#!/usr/bin/env node
/* ============================================================================
 * _check_version.js —— 版本号「单一真源」门禁（2026-12-07）
 * ----------------------------------------------------------------------------
 * 以前版本要手改两处：app/build_xingyao.py 的 VER/CODE + AndroidManifest.xml。
 * 漏一处就打出版本号错的包（关于写着 3.4.9、包内还是 254 那种）。
 * 现在真源只有 web/js/version.js；构建脚本回写 Manifest。
 *
 * 这道门禁抓三种中间态：
 *   ① version.js 写法坏了 / 缺字段（打包脚本与「关于」都读不到）；
 *   ② 改了 version.js 但 Manifest 没同步（没跑构建、或手改了 Manifest）；
 *   ③ 「关于」又回去写死版本号 / index.html 没在 ui.js 之前加载 version.js。
 *
 * 跑法：node 校验/_check_version.js
 * ========================================================================== */
'use strict';
const fs = require('fs'), path = require('path');

const ROOT = path.join(__dirname, '..');
const read = (...p) => fs.readFileSync(path.join(ROOT, ...p), 'utf8');

let pass = 0, fail = 0;
const ok = (c, m) => { c ? pass++ : (fail++, console.log('  ✗ ' + m)); };

/* ---------- ① 真源本身 ---------- */
const vsrc = read('web', 'js', 'version.js');
const got = k => {
  const m = vsrc.match(new RegExp(k + ":\\s*'([^']+)'"));
  return m ? m[1] : '';
};
const vName = got('name'), vVer = got('version');
const mCode = vsrc.match(/code:\s*(\d+)/);
const vCode = mCode ? +mCode[1] : NaN;

ok(!!vName, 'version.js 缺 name');
ok(!!vVer, 'version.js 缺 version');
ok(Number.isInteger(vCode) && vCode > 0, 'version.js 的 code 必须是正整数');
ok(/^\d+(\.\d+)+$/.test(vVer), 'version 不像版本号（例：3.4.9），实际 ' + JSON.stringify(vVer));

/* ---------- ② Manifest 必须与真源一致 ---------- */
const man = read('app', 'android', 'AndroidManifest.xml');
ok(man.includes('android:versionCode="' + vCode + '"'),
  'AndroidManifest.xml 的 versionCode 不是 ' + vCode + '（改完 version.js 要跑一次构建，脚本会回写）');
ok(man.includes('android:versionName="' + vVer + '"'),
  'AndroidManifest.xml 的 versionName 不是 ' + vVer + '（同上，跑构建回写）');

/* ---------- ③ 网页侧：加载顺序 + 关于读真源 ---------- */
const idx = read('web', 'index.html');
const atVer = idx.indexOf('js/version.js');
const atUi = idx.indexOf('js/ui.js');
ok(atVer >= 0, 'index.html 没有加载 js/version.js');
ok(atVer >= 0 && atUi > atVer, 'js/version.js 必须排在 js/ui.js 之前（否则「关于」读到空值）');

const ui = read('web', 'js', 'ui.js');
ok(/XYQ_VER/.test(ui), '「关于」应读 window.XYQ_VER，而不是写死版本');
ok(!/版本\s+1\.1\.\d+/.test(ui), 'ui.js 里还留着写死的 1.1.x 版本串');

/* ---------- ④ 构建脚本不许再写死版本 ---------- */
const build = read('app', 'build_xingyao.py');
ok(!/NAME,\s*VER,\s*CODE\s*=/.test(build), 'build_xingyao.py 又写死了 NAME/VER/CODE');
ok(/read_version\(/.test(build) && /sync_manifest\(/.test(build),
  'build_xingyao.py 应通过 read_version()/sync_manifest() 使用真源');

if (!fail) console.log('版本真源一致：%s %s（%d）· 关于/Manifest/产物同一份', vName, vVer, vCode);
console.log(`\n版本真源门禁：${pass} 过 / ${fail} 败`);
process.exit(fail ? 1 : 0);
