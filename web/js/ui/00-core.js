/* ============================================================================
 * ui.js —— 星曜奇门 · 界面层（页面逻辑）
 * 流程：主页选起局方式 → 起盘 → 盘面页（四柱 + 值符值使 + 九宫盘 + 截图）
 *   起局三种：按时刻（此刻/选时刻）· 自选局（遁+局数+时干支）· 随机（时刻/局）
 * 整屏不滚动；盘面页把底栏收掉，把空间全给盘子。
 * ★ 2026-10-21 拆分第 1 步：共享状态与工具已抽到 core.js（window.App），
 *   本文件只留页面逻辑；后续按页面继续拆到 view-*.js。
 * ========================================================================== */
(function () {
  'use strict';
  var App = window.App;
  var Q = App.Q, P = App.P, S = App.S, Lunar = App.Lunar, Snap = App.Snap, Stars = App.Stars;
  /* 共享随机源（web/js/rng.js）：起盘页的「随机一局 / 随机时刻」与串星课的随机四数
     共用同一份熵（crypto.getRandomValues 无偏采样）。
     ⚠ **本文件里不许再出现内置伪随机**（连注释里的字面量也别写，门禁会按源码 grep 数它）。
     加载顺序由 index.html 保证：… → rng.js → cx.js → cxhelp.js → ui.js。 */
  var RNG = window.RNG;
  /* 五行色**主题化**（2026-11-13 用户定：五色 × 四主题一律取 --el-*，不做"素白回退旧值"的特例）。
     盘面早就在用同一组值（pan.css 的 --qm-el-* 逐个等于 app.css 的 --el-*），
     串星课原来那套写死的浅色调色板（水 #2b3440）是全 App 唯一异类 ——
     在玄夜/墨玉上对比只有 1.41:1，等于看不见。
     所以：真实上屏一律取当前主题的 token，引擎给的 color 只当兜底（取不到 token 时才用）。 */
  var WX_VAR = { '木': '--el-wood', '火': '--el-fire', '土': '--el-earth', '金': '--el-metal', '水': '--el-water' };
  function wxColor(el, fb) {
    var v = '';
    try {
      var n = WX_VAR[el];
      if (n) v = (getComputedStyle(document.documentElement).getPropertyValue(n) || '').trim();
    } catch (e) { /* 没有 DOM（node 自测）就走兜底 */ }
    return v || fb || '';
  }
  var CELL = App.CELL, CELL_ORDER = App.CELL_ORDER, EL = App.EL,
    ZHI_WX = App.ZHI_WX, JU_CN = App.JU_CN, GAN10 = App.GAN10;
  var $ = App.$;
  var state = App.state;
  /* 2026-11-13：马星剪影只有一份数据（marks.js 的 data URI）——
     挂成 CSS 变量给屏幕的 mask 用，导出图那边读同一个常量。
     放在 IIFE 顶部，保证首帧渲染前就位。 */
  try {
    if (window.QM_MARKS && QM_MARKS.horse) {
      document.documentElement.style.setProperty('--qm-horse-mask', 'url("' + QM_MARKS.horse + '")');
      /* 让导出图那份 Image 也在启动时就解码好（snapshot.js 比 marks.js 先加载，取不到） */
      if (window.Snapshot && Snapshot.preloadMarks) Snapshot.preloadMarks();
    }
  } catch (e) {}

  /* 共享工具转一手：其余代码不用改（仍按原来的名字调用） */
  function esc(s) { return App.esc(s); }

  /* 滑动条：把当前值换算成「已选比例」写进 CSS 变量 --p。
     B 方案的刻度轨靠 linear-gradient 画已选段，CSS 自己读不到 range 的 value（2026-11-23）。 */
  function syncRange(el) {
    if (!el || el.type !== 'range') return;
    var min = +(el.min || 0), max = +(el.max || 100), v = +el.value;
    el.style.setProperty('--p', (max > min ? (v - min) / (max - min) * 100 : 0).toFixed(2) + '%');
  }
  function pad(n) { return App.pad(n); }
  function elClass(wx) { return App.elClass(wx); }
  function fmtLL(lat, lon) { return App.fmtLL(lat, lon); }
  function locTitle() { return App.locTitle(); }
  function toast(msg) { return App.toast(msg); }


