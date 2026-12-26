/* 终端 · 导出专用。固定 1000 × 1370 @2x，八方从北顺时针读，中宫收尾。 */
(function (root) {
  'use strict';

  var W = 1000, H = 1370, SCALE = 2;
  var ORDER = [1, 8, 3, 4, 9, 2, 7, 6, 5];
  // 三爻从上往下读，阳爻为 1。画线代替字体里的卦符，避免手机缺字或压字。
  var LINES = ['', '010', '000', '001', '110', '', '111', '011', '100', '101'];
  var SHAN = '子癸丑艮寅甲卯乙辰巽巳丙午丁未坤申庚酉辛戌乾亥壬';
  var SYSTEM_CN = { chaibu: '拆补', zhirun: '置闰', maoshan: '茅山', manual: '手动', yinpan: '阴盘', xinpan: '心盘' };
  var MONO = '"DejaVu Sans Mono","Droid Sans Mono",Menlo,Consolas,monospace';
  var SANS = '"Noto Sans CJK SC","PingFang SC","Microsoft YaHei",sans-serif';
  var SERIF = '"QM Serif","Noto Serif CJK SC","Songti SC",serif';
  var T = {
    bg: '#030e11', fg: '#e0fff4', label: '#90bdb6', dim: '#638f8a', line: '#234542',
    mint: '#56ffbb', cyan: '#64eafa', gold: '#ffd187', red: '#ff786c', violet: '#c6afff',
    el: { '木': '#66efad', '火': '#ff8576', '土': '#efbc76', '金': '#e3eaea', '水': '#62cffa' }
  };
  var LAYOUTS = { hacker: { label: '星曜终端', bg: T.bg } };
  /* ───────────────────────── 数据 ───────────────────────── */
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function fmtTime(inp) {
    if (!inp) return '';
    if (inp.layer === 'nian') return String(inp.y);
    if (inp.layer === 'yue') return inp.y + ' 节气月序 ' + pad(inp.m);
    var date = inp.y + '-' + pad(inp.m) + '-' + pad(inp.d);
    return inp.layer === 'ri' ? date : date + ' ' + pad(inp.h) + ':' + pad(inp.mi);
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
        direction: Q.PAL_DIR[p.pal],
        hidden: (Q.STEM[p.agan] || '') + (Q.STEM[p.agan2] || ''),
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
      system: chart.layer ? '' : SYSTEM_CN[ju.system] || ju.system || '',
      zhiFu: meta.zhiFuStar || '', zhiShi: meta.zhiShiGate || '',
      zhiFuPal: zhiFuPal, zhiShiPal: zhiShiPal,
      xunShou: meta.xunShou || '', xunKong: meta.xunKong || '',
      lat: starMap ? starMap.lat : null, lon: starMap ? starMap.lon : null,
      stars: (starMap && starMap.all) || [],
      hasStars: !!(starMap && starMap.all),
      yinpan: !!chart.yinpan
    };
  }

  /* 文字按实际字宽排，宫位用固定列宽。数字和命令走等宽字体，盘名用随包宋体。 */
  function write(g, str, x, y, size, color, font, bold, align, limit) {
    g.font = (bold ? '700 ' : '400 ') + size + 'px ' + (font || SANS);
    g.textAlign = align || 'left';
    g.fillStyle = color;
    g.fillText(str, x, y, limit || W);
  }
  function command(g, y, parts) {
    var x = 36;
    [['root@xingyao', T.mint], [':', T.label], ['~', T.cyan], ['# ', T.fg]].concat(parts).forEach(function (p) {
      write(g, p[0], x, y, 22, p[1], MONO, true);
      x += g.measureText(p[0]).width;
    });
    return x;
  }
  function rect(g, x, y, w, h, color) {
    g.fillStyle = color;
    g.fillRect(x, y, w, h);
  }
  function circle(g, x, y, r, color, fill) {
    g.beginPath();
    g.arc(x, y, r, 0, 2 * Math.PI);
    if (fill) { g.fillStyle = color; g.fill(); }
    else { g.strokeStyle = color; g.stroke(); }
  }
  function halo(g, x, y, r, color) {
    var grad = g.createRadialGradient(x, y, 0, x, y, r);
    grad.addColorStop(0, color);
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    rect(g, x - r, y - r, r * 2, r * 2, grad);
  }
  function trigram(g, pal, x, y, w, color) {
    if (pal === 5) {
      circle(g, x, y, w * 0.37, color);
      circle(g, x, y, w * 0.14, color, true);
      return;
    }
    for (var i = 0; i < 3; i++) {
      var top = y + (i - 1) * w / 4 - w / 14;
      if (LINES[pal][i] === '1') rect(g, x - w / 2, top, w, w / 7, color);
      else {
        rect(g, x - w / 2, top, w * 0.41, w / 7, color);
        rect(g, x + w * 0.09, top, w * 0.41, w / 7, color);
      }
    }
  }

  /* 引擎以北为 0°，南上投影由外层画布统一处理。邻近的星只沿半径错开。 */
  function drawOrbit(g, stars) {
    var placed = [];
    stars.forEach(function (s) {
      if (!Number.isFinite(s.az)) return;
      var angle = s.az * Math.PI / 180, x, y;
      [149, 158, 140].some(function (r) {
        x = r * Math.sin(angle);
        y = -r * Math.cos(angle);
        return placed.every(function (p) { return Math.hypot(x - p.x, y - p.y) >= 9; });
      });
      placed.push({ x: x, y: y });
      if (s.up) {
        halo(g, x, y, 16, '#48ffbccc');
        circle(g, x, y, 3.5, T.fg, true);
      } else {
        circle(g, x, y, 3.5, T.bg, true);
        circle(g, x, y, 3.5, T.label);
      }
    });
  }
  function drawCompass(g, d) {
    var deg = Math.PI / 180;
    // 字心跟着罗盘转，字面回正。二十四山与宫名共用同一方向。
    function label(text, az, radius, size, color) {
      g.save();
      g.translate(0, -radius);
      g.rotate(-Math.PI - az * deg);
      write(g, text, 0, size * 0.36, size, color, SERIF, true, 'center');
      g.restore();
    }
    g.save();
    g.translate(758, 309);
    // 上南下北、左东右西。卦爻、二十四山、值符值使、北针和星点整体转半圈。
    g.rotate(Math.PI);
    halo(g, 0, 0, 268, '#0c6556');
    [40, 68, 104, 132, 149, 165, 179, 185].forEach(function (r) {
      circle(g, 0, 0, r, r === 149 ? '#2e6159' : '#499483');
    });
    for (var i = 0; i < 180; i++) {
      var major = i % 5 === 0;
      rect(g, -0.65, -178, 1.3, major ? 11 : 5, major ? T.mint : '#519182');
      g.rotate(2 * deg);
    }
    for (var j = 0; j < 24; j++) {
      label(SHAN[j], j * 15, 118, 17, j % 3 ? T.label : T.gold);
      g.rotate(7.5 * deg);
      rect(g, -0.5, -132, 1, j % 3 === 1 ? 92 : 28, '#377366');
      g.rotate(7.5 * deg);
    }
    ORDER.slice(0, 8).forEach(function (pal, k) {
      var c = d.cells[pal];
      var color = c.dutyStar ? T.gold : c.dutyGate ? T.cyan : T.mint;
      if (c.dutyStar || c.dutyGate) {
        g.beginPath();
        g.arc(0, 0, 102, -112 * deg, -68 * deg);
        g.arc(0, 0, 41, -68 * deg, -112 * deg, true);
        g.closePath();
        g.fillStyle = color + '20'; g.fill();
        g.strokeStyle = color; g.stroke();
      }
      trigram(g, pal, 0, -86, 33, color);
      label(c.name, k * 45, 54, 19, T.fg);
      rect(g, -1, -191, 2, 13, T.mint);
      g.rotate(45 * deg);
    });
    // 朱砂北针，盘心阴阳鱼。
    g.beginPath(); g.moveTo(0, -161); g.lineTo(-7, -191); g.lineTo(7, -191); g.closePath();
    g.fillStyle = T.red; g.fill();
    drawOrbit(g, d.stars);
    circle(g, 0, 0, 34, T.bg, true);
    circle(g, 0, 0, 34, T.gold);
    g.rotate(-32 * deg);
    g.beginPath();
    g.arc(0, 0, 30, -Math.PI / 2, Math.PI / 2);
    g.arc(0, 15, 15, Math.PI / 2, -Math.PI / 2);
    g.arc(0, -15, 15, Math.PI / 2, -Math.PI / 2, true);
    g.fillStyle = T.gold; g.fill();
    circle(g, 0, -15, 4.8, T.gold, true);
    circle(g, 0, 15, 4.8, T.bg, true);
    g.restore();
  }

  /* 自绘点阵字标，色带和光晕只铺在标题上。 */
  function drawBanner(g) {
    var letters = [
      ['1100011','1100011','0110110','0011100','0110110','1100011','1100011'],
      ['1111','0110','0110','0110','0110','0110','1111'],
      ['1100011','1110011','1111011','1101111','1100111','1100011','1100011'],
      ['0111110','1100011','1100000','1101111','1100011','1100011','0111110'],
      ['1100011','1100011','0110110','0011100','0011100','0011100','0011100'],
      ['0011100','0110110','1100011','1100011','1111111','1100011','1100011'],
      ['0111110','1100011','1100011','1100011','1100011','1100011','0111110']
    ];
    g.save();
    g.translate(37, 131);
    var grad = g.createLinearGradient(0, 0, 0, 70);
    grad.addColorStop(0, '#caffda'); grad.addColorStop(0.48, T.mint); grad.addColorStop(1, '#28d9bc');
    var x = 0;
    g.beginPath();
    letters.forEach(function (rows) {
      rows.forEach(function (row, i) {
        for (var j = 0; j < row.length; j++) {
          if (row[j] === '1') g.rect(x + j * 8, i * 10, 8, 9);
        }
      });
      x += (rows[0].length + 1) * 8;
    });
    g.shadowColor = '#1dffab77'; g.shadowBlur = 28;
    g.fillStyle = grad; g.fill();
    g.restore();
    // 右起竖读的小印。
    g.save();
    g.translate(502, 166); g.rotate(-0.04);
    rect(g, -34, -34, 68, 68, '#f45c47');
    g.strokeStyle = '#521b17'; g.lineWidth = 2; g.strokeRect(-31, -31, 62, 62);
    ['星','曜','奇','门'].forEach(function (c, i) {
      write(g, c, i < 2 ? 14 : -14, i % 2 ? 23 : -5, 26, '#34130e', SERIF, true, 'center');
    });
    g.restore();
  }
  function statusBar(g) {
    rect(g, 0, 0, W, 51, '#102c2d');
    function segment(x, color) {
      g.beginPath(); g.moveTo(0, 0); g.lineTo(x, 0); g.lineTo(x + 17, 25.5); g.lineTo(x, 51); g.lineTo(0, 51);
      g.fillStyle = color; g.fill();
    }
    segment(403, '#1d4d47'); segment(142, T.mint);
    write(g, '>_ tty1', 32, 33, 22, T.bg, MONO, true);
    write(g, 'xingyao-qimen ' + versionText(), 179, 32, 18, T.fg, MONO, true, 'left', 217);
    circle(g, 643, 25, 4, T.mint, true);
    write(g, 'LOCAL', 660, 32, 18, T.mint, MONO, true);
    write(g, 'UTF-8  |  ' + W * SCALE + 'x' + H * SCALE, 964, 32, 18, T.label, MONO, false, 'right');
  }
  function drawSummary(g, d) {
    command(g, 94, [['./qimen ', T.cyan], ['cast ', T.fg],
      [d.time ? '--at ' : '--manual', T.label], [d.time ? '"' + d.time + '"' : '', T.gold],
      [d.hasStars ? ' --stars' : '', T.mint]]);
    drawBanner(g);
    drawCompass(g, d);
    write(g, d.ju || '—', 36, 262, 48, T.gold, SERIF, true, 'left', 222);
    write(g, [d.season, d.yuan].filter(Boolean).join(' · '), 274, 258, 27, T.fg, SERIF, true);
    function field(key, value, x, y, limit, color, font) {
      write(g, key, x, y, 21, T.label);
      write(g, value || '—', x + 57, y, 24, color || T.fg, font, true, 'left', limit);
    }
    function duty(key, value, palace, x, color) {
      field(key, value, x, 433, 90, color);
      if (palace) write(g, '@' + palace, x + 57 + Math.min(90, g.measureText(value || '—').width) + 6, 433, 21, color, MONO);
    }
    for (var i = 0; i < 5; i++) write(g, '>', 36, 310 + 41 * i, 22, T.mint, MONO, true);
    field('盘式', [d.mode, d.system].filter(Boolean).join(' · '), 64, 310, 420, T.cyan);
    write(g, '四柱', 64, 351, 21, T.label);
    d.pillars.forEach(function (s, i) {
      write(g, s, 121 + i * 97, 351, 28, T.fg, SERIF, true, 'left', 88);
    });
    field('旬首', d.xunShou, 64, 392, 100);
    field('旬空', d.xunKong, 250, 392, 79, T.red);
    field('符头', d.fuTou, 410, 392, 79);
    duty('值符', d.zhiFu, d.zhiFuPal, 64, T.gold);
    duty('值使', d.zhiShi, d.zhiShiPal, 295, T.cyan);
    if (d.hasStars) {
      field('观测', latText(d.lat, d.lon), 64, 474, 261, T.fg, MONO);
      field('星曜', String(d.stars.length), 410, 474, 70, T.mint, MONO);
    } else {
      field('方位', '上南下北 · 左东右西', 64, 474, 395, T.label);
    }
  }

  /* 同宫项目在自己的列里分两行，宫行高度不随星曜数、角标数变化。 */
  function drawItems(g, items, left, y, width, perLine, size) {
    var lines = Math.ceil(items.length / perLine);
    if (lines > 1) perLine = Math.ceil(items.length / lines);
    items.forEach(function (item, i) {
      var row = Math.floor(i / perLine);
      var dy = lines > 1 ? row * 27 - 14 : 0;
      var slot = width / Math.min(perLine, items.length - row * perLine);
      write(g, item[0], left + slot * (i % perLine + 0.5), y + dy, size, item[1], SANS, true, 'center', slot - 3);
    });
  }
  function drawRows(g, d) {
    rect(g, 36, 511, 928, 1, T.line);
    command(g, 550, [['./qimen ', T.cyan], ['dump ', T.fg], ['--clockwise', T.mint]]);
    if (d.hasStars) {
      write(g, '上南下北', 682, 550, 20, T.label);
      circle(g, 834, 542, 5, T.mint, true);
      write(g, '升', 851, 550, 20, T.mint);
      circle(g, 924, 542, 5, T.label);
      write(g, '沉', 941, 550, 20, T.label);
    }
    var xs = [63, 129, 187, 246, 315, 399, 483, 554, 609, 664, 759, 897];
    rect(g, 0, 569, W, 44, '#123330');
    var last = d.hasStars ? '星曜' : d.yinpan ? '暗干' : '方位';
    ['ADDR','卦','宫','五行','八神','九星','八门','天','地','寄','标记',last].forEach(function (key, i) {
      write(g, key, xs[i], 599, 21, T.label, i === 0 ? MONO : SANS, true, 'center');
    });
    ORDER.forEach(function (pal, index) {
      var c = d.cells[pal], top = 613 + index * 69, y = top + 43;
      var focus = c.dutyStar ? T.gold : c.dutyGate ? T.cyan : '';
      if (focus) {
        rect(g, 0, top, W, 69, focus + '0e');
        rect(g, 12, top + 12, 4, 45, focus);
      }
      for (var x = 36; x < 963; x += 8) rect(g, x, top + 68, 4, 1, T.line);
      write(g, '0x' + pad(pal), xs[0], y, 20, focus || T.dim, MONO, false, 'center');
      trigram(g, pal, xs[1], y - 9, 31, T.el[c.wx] || T.fg);
      write(g, c.name + pal, xs[2], y, 27, T.fg, SERIF, true, 'center');
      write(g, c.wx, xs[3], y, 22, T.el[c.wx] || T.fg, SANS, false, 'center');
      var colors = [T.violet, T.cyan, T.mint, T.fg, T.gold, T.label];
      [c.deity, c.star, c.gate, c.heaven, c.earth, c.mid || c.earth2].forEach(function (s, i) {
        write(g, s || '-', xs[i + 4], y, 26, s ? colors[i] : T.dim, s ? SANS : MONO, true, 'center', i < 3 ? 72 : 42);
      });
      var marks = [];
      if (c.dutyStar) marks.push(['值符', T.gold]);
      if (c.dutyGate) marks.push(['值使', T.cyan]);
      if (c.kong) marks.push(['空亡', T.red]);
      if (c.ma) marks.push(['驿马', T.violet]);
      drawItems(g, marks, 704, y, 110, 2, 21);
      if (!d.hasStars) {
        write(g, d.yinpan ? c.hidden : c.direction, xs[11], y, 23, T.label, SANS, true, 'center');
        return;
      }
      var compact = c.astro.length > 6;
      drawItems(g, c.astro.map(function (a) {
        return [compact ? a.short : a.name, a.up ? T.mint : '#799897'];
      }), 821, y, 152, compact ? 6 : 3, 21);
    });
  }
  function drawFooter(g) {
    write(g, '[ OK ]', 36, 1283, 21, T.mint, MONO, true);
    write(g, '9/9 palaces', 139, 1283, 21, T.fg, MONO);
    for (var i = 0; i < 36; i++) rect(g, 316 + i * 11, 1267, 8, 16, T.mint);
    write(g, '100%', 737, 1283, 21, T.mint, MONO, true);
    write(g, 'exit 0', 964, 1283, 21, T.label, MONO, false, 'right');
    var x = command(g, 1335, []);
    halo(g, x + 7, 1327, 24, '#39ffad77');
    rect(g, x, 1316, 13, 23, T.mint);
    write(g, '[EOF]', 964, 1335, 21, T.dim, MONO, false, 'right');
  }

  function render(chart, analysis, starMap) {
    var d = build(chart, starMap);
    var cv = document.createElement('canvas');
    cv.width = W * SCALE; cv.height = H * SCALE;
    var g = cv.getContext('2d');
    g.scale(SCALE, SCALE);
    rect(g, 0, 0, W, H, T.bg);
    halo(g, 280, 140, 590, '#09342b');
    statusBar(g);
    drawSummary(g, d);
    drawRows(g, d);
    drawFooter(g);
    // CRT 扫描线，保留正文的明暗对比。
    for (var y = 0; y < H; y += 3) rect(g, 0, y, W, 0.5, '#00000026');
    return cv;
  }

  root.TerminalPoster = { render: render, LAYOUTS: LAYOUTS, DEFAULT_LAYOUT: 'hacker' };
  if (root.Plugins && root.Plugins.register) {
    root.Plugins.register({
      id: 'terminal',
      name: '终端',
      brief: '导出为带八卦罗盘的终端日志',
      caveat: '只接管导出图 · 屏幕仍是九宫盘',
      desc: '截图用<b>终端日志</b>逐宫列出神、星、门、干与星曜。罗盘上南下北、左东右西，星点按方位角落位，实心为升，空心为沉。',
      note: '用于<b>单盘截图</b>。浑仪优先，盘面同显和卦象地支面保留原图。',
      poster: render
    });
  }
})(typeof window !== 'undefined' ? window : globalThis);
