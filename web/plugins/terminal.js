/* ============================================================================
 * 插件 · 终端（plugins/terminal.js）
 * ----------------------------------------------------------------------------
 * 跟浑仪同一类：声明 poster 钩子，**只接管导出截图**，屏幕端仍是九宫盘。
 * 2026-12-14 定版（用户选了 A）：黑客终端日志流 —— ASCII 横幅 + 系统日志，
 * 终端符号搭结构、盘面符号当内容，彩色 ANSI。
 *
 * 已对齐：
 *   · 固定 1000 × 1370（dpr 2），不做 3×3 九宫格
 *   · 宫位按方位顺时针：坎1 → 艮8 → 震3 → 巽4 → 离9 → 坤2 → 兑7 → 乾6，中5最后
 *   · 完整字段：八神/九星/八门、天盘/地盘干、寄干、值符/值使/空亡/驿马、星曜
 *   · 不输出格局；保留顶部命令、横幅、底部 $ 光标与 [EOF]
 *   · 已选版式：终端入侵日志（hacker）
 * ========================================================================== */
(function (root) {
  'use strict';

  var W = 1000, H = 1370, SCALE = 2;
  var ORDER = [1, 8, 3, 4, 9, 2, 7, 6, 5];
  var TRIGRAM = { 1: '☵', 2: '☷', 3: '☳', 4: '☴', 5: '○', 6: '☰', 7: '☱', 8: '☶', 9: '☲' };
  var SYSTEM_CN = { chaibu: '拆补', zhirun: '置闰', maoshan: '茅山', yinpan: '阴盘', xinpan: '心盘' };
  var MONO = '"JetBrains Mono","DejaVu Sans Mono","SFMono-Regular",Menlo,Consolas,"Courier New","Droid Sans Mono",monospace';
  var CJK = '"Noto Sans CJK SC","HarmonyOS Sans SC","PingFang SC","Microsoft YaHei",sans-serif';
  var FONT = MONO + ',' + CJK;

  var BANNER_STD = [
    '__  _____ _   _  ______   __ _    ___  ',
    '\\ \\/ /_ _| \\ | |/ ___\\ \\ / // \\  / _ \\ ',
    ' \\  / | ||  \\| | |  _ \\ V // _ \\| | | |',
    ' /  \\ | || |\\  | |_| | | |/ ___ \\ |_| |',
    '/_/\\_\\___|_| \\_|\\____| |_/_/   \\_\\___/ '
  ];

  var T = {
    fg: '#c6d1cd', bright: '#f4fff8', dim: '#6a7e75', faint: '#3c5147',
    green: '#4dff9a', cyan: '#4be3ff', blue: '#6ea8ff', yellow: '#ffe066',
    red: '#ff6b81', magenta: '#ff79c6', purple: '#b392f0', orange: '#ffb86c',
    el: { '木': '#4dff9a', '火': '#ff7b81', '土': '#ffe066', '金': '#e6edf3', '水': '#4be3ff' }
  };

  var LAYOUTS = {
    hacker: {
      label: '终端入侵日志',
      bg: '#040806', glow: 'rgba(52,255,143,.12)', rule: '#1b3a2b',
      fs: 17, lineH: 30, margin: 40,
      banner: 'std', bannerFs: 36, bannerGap: 38, bannerGlow: 'rgba(62,255,170,.38)',
      bannerColors: ['#63ffae', '#5bffbd', '#4ff6d1', '#44e8ff', '#3ed5ff']
    }
  };
  var DEFAULT_LAYOUT = 'hacker';

  /* ───────────────────────── 数据 ───────────────────────── */
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function hex2(n) { return '0x' + (n < 16 ? '0' : '') + n.toString(16).toUpperCase(); }
  function fmtTime(inp) {
    if (!inp) return '';
    return inp.y + '-' + pad(inp.m) + '-' + pad(inp.d) + ' ' + pad(inp.h) + ':' + pad(inp.mi);
  }
  function modeText(chart) {
    if (chart.yinpan) return '阴盘';
    if (chart.xinpan) return '心盘';
    var kind = chart.layer ? ({ nian: '年家', yue: '月家', ri: '日家' }[chart.layer] || '') : '时家';
    var f = chart.fly || {};
    var fly = !!(f.star || f.gate || f.god);
    return kind + (fly ? ' · 飞盘' : ' · 转盘');
  }
  function versionText() {
    var v = root.XYQ_VER;
    return (v && v.version) ? 'v' + v.version : '';
  }
  function latText(lat, lon) {
    if (lat == null || lon == null) return '';
    return Math.abs(lat).toFixed(2) + (lat >= 0 ? 'N' : 'S') + ' ' +
      Math.abs(lon).toFixed(2) + (lon >= 0 ? 'E' : 'W');
  }
  function build(chart, starMap) {
    var Q = root.Qimen;
    var cells = {};
    var zhiFuPal = '', zhiShiPal = '';
    chart.plate.forEach(function (p) {
      var palName = (Q.PAL_NAME[p.pal] || '') + p.pal;
      if (p.dutyStar) zhiFuPal = palName;
      if (p.dutyGate) zhiShiPal = palName;
      cells[p.pal] = {
        name: Q.PAL_NAME[p.pal] || '',
        wx: p.wuxing || '',
        deity: Q.DEITY[p.deity] || '',
        star: p.star ? Q.starLabel(p.star, !!(chart.fly && chart.fly.star)) : '',
        gate: p.gateMid ? Q.GATE[10] : (Q.GATE[p.gate] || ''),
        heaven: Q.STEM[p.heaven] || '',
        earth: Q.STEM[p.earth] || '',
        mid: Q.STEM[p.mid] || '',
        earth2: Q.STEM[p.earth2] || '',
        kong: !!p.kong, ma: !!p.ma,
        dutyStar: !!p.dutyStar, dutyGate: !!p.dutyGate,
        astro: ((starMap && starMap.byPal && starMap.byPal[p.pal]) || []).map(function (x) {
          return { name: x.name || '', short: x.short || x.name || '', up: !!x.up };
        })
      };
    });
    var cal = chart.calendar || {}, gz = cal.ganzhi || {}, ju = chart.ju || {}, meta = chart.meta || {};
    return {
      cells: cells,
      time: fmtTime(chart.input),
      mode: modeText(chart),
      pillars: [gz.year, gz.month, gz.day, gz.hour].map(function (x) { return x || '-'; }),
      season: cal.seasonText || ju.seasonName || '',
      yuan: ju.yuanName || '',
      ju: ju.juText || '',
      fuTou: ju.fuTou || '',
      system: SYSTEM_CN[ju.system] || ju.system || '',
      zhiFu: meta.zhiFuStar || '', zhiShi: meta.zhiShiGate || '',
      zhiFuPal: zhiFuPal, zhiShiPal: zhiShiPal,
      xunShou: meta.xunShou || '', xunKong: meta.xunKong || '',
      lat: starMap ? starMap.lat : null, lon: starMap ? starMap.lon : null,
      starCount: starMap && starMap.all ? starMap.all.length : 0,
      hasStars: !!(starMap && starMap.all)
    };
  }

  /* ───────────────────────── 等宽字符网格 ───────────────────────── */
  function isWide(c) {
    return c >= 0x1100 && (
      c <= 0x115F || c === 0x2329 || c === 0x232A ||
      /* 八卦符 ☰…☷ 字形比等宽一格宽（17px：15.24px > 10.23px），按 2 格计，避免压到后面的五行字；
         中宫的占位 ○（U+25CB）在 Android 回退字体里同样比一格宽，也按 2 格计 */
      (c >= 0x2630 && c <= 0x2637) || c === 0x25CB ||
      (c >= 0x2E80 && c <= 0xA4CF && c !== 0x303F) ||
      (c >= 0xAC00 && c <= 0xD7A3) ||
      (c >= 0xF900 && c <= 0xFAFF) ||
      (c >= 0xFE30 && c <= 0xFE4F) ||
      (c >= 0xFF00 && c <= 0xFF60) ||
      (c >= 0xFFE0 && c <= 0xFFE6) ||
      (c >= 0x20000 && c <= 0x3FFFD)
    );
  }
  function colOf(ch) { return isWide(ch.charCodeAt(0)) ? 2 : 1; }
  function colsOf(text) {
    var n = 0;
    for (var i = 0; i < text.length; i++) n += colOf(text.charAt(i));
    return n;
  }
  function rep(ch, n) { return n > 0 ? new Array(n + 1).join(ch) : ''; }
  function partsCols(parts) {
    var n = 0;
    parts.forEach(function (p) { n += colsOf(typeof p === 'string' ? p : p.t); });
    return n;
  }
  function measureCw(g, fs) {
    g.save();
    g.font = '400 ' + fs + 'px ' + FONT;
    var w = g.measureText('M').width;
    g.restore();
    return w;
  }
  function drawParts(g, parts, col, baseline, cw, x0, fs, glow) {
    var c = col;
    g.save();
    if (glow) { g.shadowColor = glow.color; g.shadowBlur = glow.blur || 12; }
    for (var p = 0; p < parts.length; p++) {
      var part = parts[p];
      if (typeof part === 'string') part = { t: part, c: T.fg };
      var text = part.t;
      g.font = (part.w || 400) + ' ' + fs + 'px ' + FONT;
      g.fillStyle = part.c || T.fg;
      g.textAlign = 'left';
      g.textBaseline = 'alphabetic';
      for (var i = 0; i < text.length; i++) {
        var ch = text.charAt(i);
        g.fillText(ch, x0 + c * cw, baseline);
        c += colOf(ch);
      }
    }
    g.restore();
    return c;
  }
  function tagName(name) {
    return name.length >= 4 ? name : (' ' + name + ' ').slice(0, 4);
  }
  function tag(parts, name, color) {
    return parts.concat([
      { t: '[', c: T.dim },
      { t: tagName(name), c: color, w: 700 },
      { t: '] ', c: T.dim }
    ]);
  }
  function kv(parts, key, value, color) {
    parts.push({ t: key + ' ', c: T.dim });
    parts.push({ t: value, c: color || T.bright });
    return parts;
  }
  function sampleText(parts, key, value, color) {
    parts.push({ t: key, c: T.dim });
    parts.push({ t: ':', c: T.dim });
    parts.push({ t: value, c: color || T.bright });
    return parts;
  }

  /* ───────────────────────── 公共绘制 ───────────────────────── */
  function paintBg(g, cfg) {
    g.fillStyle = cfg.bg;
    g.fillRect(0, 0, W, H);
    var gr = g.createRadialGradient(W * 0.5, 80, 10, W * 0.5, 80, 820);
    gr.addColorStop(0, cfg.glow);
    gr.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = gr;
    g.fillRect(0, 0, W, H);
  }
  function drawRule(g, color, y, cw, x0, totalCols, fs) {
    drawParts(g, [{ t: rep('─', totalCols), c: color }], 0, y, cw, x0, fs);
  }
  function bannerLines() {
    return BANNER_STD.map(function (s) { return s.replace(/\s+$/g, ''); });
  }
  function drawBanner(g, cfg, kind, startY) {
    var lines = bannerLines();
    var bCw = measureCw(g, cfg.bannerFs);
    var maxLen = 0;
    lines.forEach(function (l) { if (l.length > maxLen) maxLen = l.length; });
    var x0 = (W - maxLen * bCw) / 2;
    lines.forEach(function (line, i) {
      var p = {
        t: line,
        c: cfg.bannerColors[i % cfg.bannerColors.length],
        w: 700
      };
      drawParts(g, [p], 0, startY + i * cfg.bannerGap, bCw, x0, cfg.bannerFs,
        { color: cfg.bannerGlow, blur: 14 });
    });
  }
  function astroLabel(a, full) { return (full ? a.name : a.short) || '-'; }
  function markerParts(cell) {
    var out = [];
    if (cell.dutyStar) out.push({ t: '值符', c: T.yellow });
    if (cell.dutyGate) out.push({ t: '值使', c: T.yellow });
    if (cell.kong) out.push({ t: '空亡', c: T.red });
    if (cell.ma) out.push({ t: '驿马', c: T.blue });
    return out;
  }
  function arrayParts(items, sep) {
    var out = [{ t: '[', c: T.dim }];
    items.forEach(function (it, i) {
      if (i) out.push({ t: sep || ',', c: T.dim });
      if (typeof it === 'string') out.push({ t: it, c: T.bright });
      else out.push(it);
    });
    out.push({ t: ']', c: T.dim });
    return out;
  }
  function astroColorParts(cell) {
    var full = cell.astro.length <= 3;
    return cell.astro.map(function (a) {
      return { t: astroLabel(a, full), c: a.up ? T.blue : T.faint };
    });
  }
  function drawTokensWrap(g, tokens, startCol, startY, maxCols, lineH, contCol, cw, x0, fs) {
    var col = startCol, y = startY;
    tokens.forEach(function (tk) {
      if (col > startCol && col + tk.w > maxCols) {
        y += lineH;
        col = contCol;
      }
      drawParts(g, tk.parts, col, y, cw, x0, fs);
      col += tk.w;
    });
    return { y: y, col: col };
  }
  function makeToken(parts) { return { parts: parts, w: partsCols(parts) }; }
  function cmdPrompt(parts) {
    return parts.concat([
      { t: 'root@xingyao', c: T.green, w: 700 },
      { t: ':', c: T.dim },
      { t: '~', c: T.cyan },
      { t: '#', c: T.bright, w: 700 },
      { t: ' ', c: T.fg }
    ]);
  }

  /* ───────────────────────── 布局 A：黑客终端日志 ───────────────────────── */
  function renderHacker(g, d, cfg) {
    var fs = cfg.fs, lineH = cfg.lineH;
    var cw = measureCw(g, fs);
    var totalCols = Math.floor((W - 2 * cfg.margin) / cw);
    var x0 = (W - totalCols * cw) / 2;
    var ver = versionText();
    function put(parts, y, col) { return drawParts(g, parts, col || 0, y, cw, x0, fs); }
    function putCentered(parts, y) {
      var w = partsCols(parts);
      return put(parts, y, Math.max(0, Math.round((totalCols - w) / 2)));
    }
    function putRight(parts, y, endCol) {
      return put(parts, y, Math.max(0, endCol - partsCols(parts) + 1));
    }

    /* 顶栏 */
    put([
      { t: '[ ', c: T.dim }, { t: 'tty0', c: T.green, w: 700 }, { t: ' ]', c: T.dim },
      { t: ' :: ', c: T.dim }, { t: 'xingyao-qimen', c: T.bright, w: 700 },
      { t: ' ' + ver, c: T.dim }
    ], 54, 0);
    putRight([
      { t: 'ANSI', c: T.cyan }, { t: ' :: ', c: T.dim }, { t: 'root@xingyao', c: T.green }
    ], 54, totalCols - 1);
    drawRule(g, cfg.rule, 70, cw, x0, totalCols, fs);

    /* ASCII 横幅 */
    drawBanner(g, cfg, 'std', 110);
    var subY = 110 + 4 * cfg.bannerGap + 42;
    putCentered([
      { t: '[ ', c: T.dim }, { t: 'XINGYAO QIMEN', c: T.bright, w: 700 }, { t: ' ]', c: T.dim },
      { t: ' :: ', c: T.dim }, { t: ver || 'v?', c: T.yellow },
      { t: ' :: ', c: T.dim }, { t: d.mode, c: T.cyan }
    ], subY);

    /* 提示符 */
    var promptY = subY + 42;
    var arg = d.time ? '"' + d.time + '"' : '--manual';
    put(cmdPrompt([]).concat([
      { t: './qimen', c: T.cyan, w: 700 },
      { t: ' cast ', c: T.bright },
      { t: arg, c: T.yellow },
      { t: ' --trace ', c: T.dim },
      { t: '--ansi', c: T.dim }
    ]), promptY, 0);

    /* 系统日志 */
    var logs = [];
    logs.push(tag([], 'boot', T.purple).concat([
      { t: 'xingyao-qimen', c: T.bright, w: 700 }, { t: ' ' + ver, c: T.dim },
      { t: ' :: ', c: T.dim }, { t: d.mode, c: T.cyan }
    ]));
    logs.push(tag([], 'ok', T.green).concat(kv([], '时间', d.time || '手动')));
    logs.push(tag([], 'ok', T.green).concat(kv([], '四柱', d.pillars.join(' '), T.bright)));
    logs.push(tag([], 'ok', T.green).concat(kv([], '节气', [d.season, d.yuan].filter(Boolean).join(' · ') || '-', T.cyan))
      .concat([{ t: ' :: ', c: T.dim }]).concat(kv([], '局', d.ju || '-')));
    logs.push(tag([], 'ok', T.green).concat(kv([], '值符', (d.zhiFu || '-') + (d.zhiFuPal ? '@' + d.zhiFuPal : '')))
      .concat([{ t: ' :: ', c: T.dim }]).concat(kv([], '值使', (d.zhiShi || '-') + (d.zhiShiPal ? '@' + d.zhiShiPal : ''))));
    logs.push(tag([], 'ok', T.green).concat(kv([], '旬首', d.xunShou || '-'))
      .concat([{ t: ' :: ', c: T.dim }]).concat(kv([], '旬空', d.xunKong || '-')));
    if (d.fuTou || d.system) {
      logs.push(tag([], 'ok', T.green).concat(kv([], '符头', d.fuTou || '-'))
        .concat([{ t: ' :: ', c: T.dim }]).concat(kv([], '法', d.system || '-')));
    }
    logs.push(tag([], 'info', T.cyan).concat(kv([], '星曜', d.hasStars ? d.starCount + ' 颗' : '-'))
      .concat([{ t: ' :: ', c: T.dim }]).concat(kv([], '观测', latText(d.lat, d.lon) || '-', T.dim)));
    logs.push(tag([], 'scan', T.blue).concat(kv([], '宫位', '9'))
      .concat([{ t: ' :: ', c: T.dim }]).concat(kv([], '方位', '顺时针')));
    logs.push(tag([], 'scan', T.blue).concat([
      { t: '[', c: T.dim }, { t: rep('█', 20), c: T.green }, { t: '] ', c: T.dim },
      { t: '9/9', c: T.bright, w: 700 }, { t: ' :: ', c: T.dim }, { t: '100%', c: T.green, w: 700 }
    ]));

    var logStart = promptY + 40;
    logs.forEach(function (ln, i) { put(ln, logStart + i * lineH, 0); });
    var afterLog = logStart + logs.length * lineH;
    drawRule(g, cfg.rule, afterLog + 6, cw, x0, totalCols, fs);

    /* 顺序注释 */
    var orderY = afterLog + 6 + lineH + 4;
    put([
      { t: '// ', c: T.dim },
      { t: 'order ', c: T.cyan },
      { t: '坎1 -> 艮8 -> 震3 -> 巽4 -> 离9 -> 坤2 -> 兑7 -> 乾6 -> 中5', c: T.dim }
    ], orderY, 0);

    /* 逐宫记录：一行代码式日志，必要时自动换行 */
    var recY = orderY + lineH + 6;
    ORDER.forEach(function (pal) {
      var cell = d.cells[pal] || {};
      var prefix = tag([], 'ok', T.green).concat([
        { t: hex2(pal), c: T.dim }, { t: ' ', c: T.dim },
        { t: (cell.name || '') + pal, c: T.bright, w: 700 },
        { t: TRIGRAM[pal] || '', c: T.cyan },
        { t: cell.wx || '-', c: T.el[cell.wx] || T.fg },
        { t: ' ', c: T.dim }, { t: '{', c: T.dim }, { t: ' ', c: T.dim }
      ]);
      var fields = [];
      function pushField(parts) { fields.push(parts); }
      pushField(sampleText([], '神', cell.deity || '-', T.magenta));
      pushField(sampleText([], '星', cell.star || '-', T.cyan));
      pushField(sampleText([], '门', cell.gate || '-', T.green));
      pushField(sampleText([], '天', cell.heaven || '-', T.bright));
      pushField(sampleText([], '地', cell.earth || '-', T.yellow));
      var ji = cell.mid || cell.earth2;
      if (ji) pushField(sampleText([], '寄', ji, T.dim));
      var marks = markerParts(cell);
      pushField([{ t: '标', c: T.dim }, { t: ':', c: T.dim }].concat(arrayParts(marks, ',')));
      pushField([{ t: '曜', c: T.dim }, { t: ':', c: T.dim }].concat(arrayParts(astroColorParts(cell), ',')));

      var tokens = [makeToken(prefix)];
      fields.forEach(function (field, i) {
        var parts = field.slice();
        if (i < fields.length - 1) parts.push({ t: ',', c: T.dim });
        tokens.push(makeToken(parts));
      });
      tokens.push(makeToken([{ t: ' ', c: T.dim }, { t: '}', c: T.dim }]));
      var res = drawTokensWrap(g, tokens, 0, recY, totalCols, lineH, 10, cw, x0, fs);
      recY = res.y + lineH + 2;
    });

    /* 收尾 */
    var doneY = Math.min(recY + 6, H - 150);
    put(tag([], 'done', T.green).concat([
      { t: '9/9 palaces parsed :: ', c: T.dim },
      { t: 'exit 0', c: T.green, w: 700 }
    ]), doneY, 0);
    put([
      { t: '// ', c: T.dim },
      { t: '曜名暗显 = 沉', c: T.dim }, { t: ' · ', c: T.dim },
      { t: '标 = 角标', c: T.dim }
    ], doneY + 26, 0);

    /* 尾部提示符 + [EOF] */
    var footerY = H - 46;
    var p = cmdPrompt([]);
    put(p, footerY, 0);
    g.save();
    g.fillStyle = T.bright;
    g.fillRect(x0 + (partsCols(p) + 1) * cw, footerY - fs + 2, cw - 1.5, fs);
    g.restore();
    putRight([{ t: '[EOF]', c: T.faint }], footerY, totalCols - 1);
  }

  /* ───────────────────────── 主入口 ───────────────────────── */
  function render(chart, analysis, starMap, opts) {
    opts = opts || {};
    var cfg = LAYOUTS.hacker;
    var d = build(chart, starMap);
    var cv = document.createElement('canvas');
    cv.width = W * SCALE; cv.height = H * SCALE;
    var g = cv.getContext('2d');
    g.scale(SCALE, SCALE);
    g.textBaseline = 'alphabetic';
    paintBg(g, cfg);
    renderHacker(g, d, cfg);
    return cv;
  }

  root.TerminalPoster = {
    render: render,
    LAYOUTS: LAYOUTS,
    DEFAULT_LAYOUT: DEFAULT_LAYOUT
  };
  if (root.Plugins && root.Plugins.register) {
    root.Plugins.register({
      id: 'terminal',
      name: '终端',
      brief: '导出图换成黑客终端海报',
      caveat: '只接管导出图 · 屏幕仍是九宫盘',
      desc: '把截图整张换成<b>黑客终端</b>：ASCII 横幅、系统日志、源码/伪代码式排版，' +
        '终端符号搭结构、盘面符号当内容；不排 3×3 九宫格、不输出格局。',
      note: '只接管<b>截图</b>；屏幕仍是九宫盘。关掉即回九宫图。',
      poster: function (chart, analysis, starMap) {
        return render(chart, analysis, starMap, {});
      }
    });
  }
}) (typeof window !== 'undefined' ? window : globalThis);
