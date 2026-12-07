  /* ---------------------------------------------------------------- 盘面 */
  /* ---------------------------------------------------------------- 盘面 */
  /* 插件渲染统一走 Plugins（2026-10-25 起改成真插件）：插件本体在 web/plugins/*.js，
     ui.js 只在这里调 Plugins.palaceHTML 聚合所有启用插件的 DOM。
     开关 / 阴盘拦截 / 独占让位 都在 plugins.js 的 active() 里判，这里不再各自写分支。
     契约见 web/plugins/README.md。 */
  function plugCtx(p, c) {
    return {
      chart: c, chartSub: state.chartSub, p: p, pal: p.pal,
      Q: Q, esc: esc
    };
  }

  function ganChip(stemNo, opts) {
    if (!stemNo) return '';
    opts = opts || {};
    var cls = 'qm-gan ' + elClass(Q.STEM_WX[stemNo]);
    if (opts.mid) cls += ' qm-gan-mid';
    if (opts.hour) cls += ' qm-hour';
    return '<span class="' + cls + '">' + Q.STEM[stemNo] + '</span>';
  }

  function cellHTML(p, c) {
    /* 阴盘：整套独立排法（三行），不走时家那套角标 */
    /* 飞盘的中宫是有内容的（星/神/中门都在），不能再走"只画两圈环"那条路 */
    var midHasContent = p.pal === 5 && (p.star || p.deity || p.gate || p.gateMid);
    if (p.pal === 5 && !midHasContent) {
      /* 中宫不放任何字：中心由 pan.css 里那两圈同心环表示 */
      return '<div class="qm-pal">中5</div>' +
        '<div class="qm-line qm-mid-line"><span></span><span class="qm-gans">' + ganChip(p.earth) + '</span></div>';
    }
    var h = '';
    h += '<div class="qm-pal">' + Q.PAL_NAME[p.pal] + p.pal + '</div>';
    /* 空亡 / 马星：2026-11-13 用户定版 —— **空亡画一个圆、马星画奔马剪影**，不再用文字印章。
       空亡是纯 CSS 圆（A1 单环）；马星是 1.7KB 的位图掩膜（web/js/marks.js 的 data URI），
       屏幕用 mask 染色、导出图用 canvas 合成，两处同一份数据。 */
    if (p.kong || p.ma) {
      h += '<div class="qm-void">' +
        (p.kong ? '<i class="qm-seal qm-seal-void" title="空亡"><span class="qm-mark qm-mark-void"></span></i>' : '') +
        (p.ma ? '<i class="qm-seal qm-seal-horse" title="马星"><span class="qm-mark qm-mark-horse"></span></i>' : '') + '</div>';
    }
    /* ★ 每一项都是"有才画"。中宫在转盘下没有八神、也没有门；三层的中宫没有神；
       飞盘的中门也可能飞到这里。原来不管有没有都照样吐一个 span/div 出来 ——
       空 div 照样占 margin 与 padding，会把中宫的排版顶歪，也让人以为有东西。 */
    /* ★ 八神：类名按**神名**挂（qm-shen-gouchen 这类），位置号那个类名一并留着做兼容。
       颜色定义见 pan.css —— 按神名才不会出现"同一个号不同神"的串色。 */
    if (p.deity) h += '<div class="qm-shen qm-shen-' + (Q.DEITY_KEY[p.deity] || p.deity)
      + ' qm-shen-' + p.deity + '">' + Q.DEITY[p.deity] + '</div>';
    var ci = c.calendar.index;
    var hourStem = ci.hourGan === 0 ? c.meta.hourLead : ci.hourGan + 1;
    /* 2026-11-02 用户定：神 / 星 / 门 / 干**回到基准包的排法**（星名左 + 天盘干右、
       门名左 + 地盘干右、寄干仍是天盘干右上角小注），只做三件事：
         ① 全盘去掉加粗（字重 400）；② 字号整体放大到 ×1.16；③ 天地盘干去掉方章（裸字）。 */
    var gans = '';
    gans += ganChip(p.mid, { mid: true, hour: p.mid === hourStem });
    gans += ganChip(p.heaven, { hour: p.heaven === hourStem });
    var starLabel = p.star ? Q.starLabel(p.star, !!(c.fly && c.fly.star)) : '';
    if (p.star || gans) {
      h += '<div class="qm-line">' +
        (p.star ? '<span class="qm-name qm-tian-' + p.star + '">'
          + starLabel + '</span>' : '<span></span>') +
        '<span class="qm-gans">' + gans + '</span></div>';
    }
    if (p.gate || p.gateMid || p.earth) {
      h += '<div class="qm-line qm-men-row">' +
        (p.gateMid
          ? '<span class="qm-name qm-men-mid">' + Q.GATE[10] + '</span>'
          : (p.gate ? '<span class="qm-name qm-men-' + p.gate + '">' + Q.GATE[p.gate] + '</span>' : '<span></span>')) +
        /* 八门行的寄干（`earth2`，只有阴盘坤二有）仍并排在主章左边（2026-10-07 口径） */
        '<span class="qm-gans">' + ganChip(p.earth2, { mid: true }) + ganChip(p.earth) + '</span></div>';
    }
    /* 插件（2026-10-25 起走 Plugins）：墓星、紫微等都在 web/plugins/*.js，
       这里只聚合"启用 + 不入阴盘 + 非独占让位"的插件 DOM，塞进这个宫。 */
    h += Plugins.palaceHTML(p.pal, plugCtx(p, c));

    if (c.yinpan && p.agan && p.pal !== 5) {
      /* ★ 2026-11-12 用户定：暗干直接坐**星曜（政余）那一行**——宫卡左下角、.74em，
         与 .qm-stars 同槽位同字号；阴盘本来就不排政余，这一行空着。
         不再另造宫底居中落款（那版被否）。 */
      h += '<div class="qm-yin-agan" title="暗干">' + Q.STEM[p.agan] +
        (p.agan2 ? '（' + Q.STEM[p.agan2] + '）' : '') + '</div>';
    }
    var sl = !c.yinpan && state.starMap && state.starMap.byPal[p.pal];
    if (sl && sl.length) {
      /* 星多就折行：放满一行后，第二行接在**上面**（贴着一行一行往上长），
         不是搬到宫位正中。上限 9 颗：罗睺/计都、紫炁/月孛 两对反极点，一宫各只能来一颗。
         ★ 2026-11-02 用户：三颗以内用全名（太阳 / 岁星 / 太白 …）；**星太多**（>3 颗）才退到
           单字简称（阳 / 阴 / 岁 / 荧 / 镇 / 白 / 辰，四余照旧 炁 / 罗 / 计 / 孛）。
           简称是用户定的固定对照（见 stars.js 的 STARS），不是「古名首字」的规律。 */
      var full = sl.length <= 3;
      h += '<div class="qm-stars">' + sl.map(function (x) {
        return '<span class="qm-star-' + x.cls + (x.up ? '' : ' down') + '">' + (full ? x.name : x.short) + '</span>';
      }).join('') + '</div>';
    }
    return h;
  }

  /* 卦象·地支面：点中宫切过来（2026-11-14 第六版版式，按用户 2026-11-14 口径重排）。
     ------------------------------------------------------------------
     主信息＝**长生状态**：表格里最重、最亮的字就是阶段名。
     支 / 干只是行列标签，压小、压暗 —— 不写「天/地」，列序即天盘干 → 地盘干 →（寄干）。
         （空）   辛     乙
          戌     冠带   墓
          亥     沐浴   死
     卦符退到右上角当宫位标记；先天/后天压成宫底一行小字。中五宫不配卦、不纳支，只留说明。
     ------------------------------------------------------------------
     列宽定死（阶段列 1.85em），「长生/沐浴」两字与「衰/病」一字都居中，上下行严格对齐。
     寄干作第三列（列数按需 2/3），表头带一个小「寄」记，不再另起一行。
     先后天宫见 qimen.js 的 PAL_XIANTIAN / PAL_HOUTIAN：离 → 先天宫震、后天宫乾。 */
  function faceHTML(p) {
    if (p.pal === 5) {
      return '<div class="qm-pal">中5</div>' +
        '<div class="qm-fx qm-fx-mid">' +
        '<div class="qm-fglb">卦象 · 地支</div>' +
        '<div class="qm-fhint">点中宫回九宫盘</div>' +
        '</div>';
    }
    var zs = Q.PAL_ZHI[p.pal] || [];
    var xt = Q.PAL_XIANTIAN[p.pal], ht = Q.PAL_HOUTIAN[p.pal];
    /* 干列：天盘干 → 地盘干 → 寄干（有才出） */
    /* 干列：天盘干 → 地盘干 → 寄干（有才出），三者**同一规格**，寄干不加任何标记（用户 2026-11-14） */
    var stems = [];
    if (p.heaven) stems.push({ stem: p.heaven, mid: false });
    if (p.earth) stems.push({ stem: p.earth, mid: false });
    if (p.mid) stems.push({ stem: p.mid, mid: true });
    var cols = '1em repeat(' + stems.length + ', 1.66em)';
    var head = '<span></span>' + stems.map(function (it) {
      return '<span class="qm-cs4-h">' + Q.STEM[it.stem] + '</span>';
    }).join('');
    var body = zs.map(function (z) {
      var zi = Q.CS_ZHI.indexOf(z);
      return '<span class="qm-cs4-z">' + z + '</span>' + stems.map(function (it) {
        return '<span class="qm-cs4-s">' + Q.changSheng(it.stem, zi) + '</span>';
      }).join('');
    }).join('');
    return '<div class="qm-pal">' + Q.PAL_NAME[p.pal] + p.pal + '</div>' +
      '<div class="qm-fgua" title="本宫卦象">' + Q.PAL_TRIGRAM[p.pal] + '</div>' +
      '<div class="qm-fx">' +
      '<div class="qm-cs4" style="grid-template-columns:' + cols + '">' + head + body + '</div>' +
      '<div class="qm-fxn2">' +
      '<span><i>先天</i><b>' + Q.TRIGRAM_SYM[xt] + '</b>' + xt + '</span>' +
      '<span><i>后天</i><b>' + Q.TRIGRAM_SYM[ht] + '</b>' + ht + '</span>' +
      '</div>' +
      '</div>';
  }
  function cycleFace() {
    state.face = (state.face === 'pan') ? 'both' : 'pan';
    renderPan();
    renderChart();
    toast(state.face === 'pan' ? '九宫盘' : '卦象 · 地支面（再点中宫回来）');
  }

  /* 阴盘外圈那套（#qmRing / .qm-rg / has-ring / renderRing / paintRing / RING_W）
     2026-11-12 全部删除：暗干现在就在宫内「星曜（政余）」那一行，盘面不再为外圈收小。 */
  function buildPan() {
    if (state.panBuilt) return;
    $('panHost').innerHTML = '<div class="qm-text-pan" id="qm_text_pan">' +
      CELL_ORDER.map(function (pal) {
        return '<div class="qm-cell' + (pal === 5 ? ' qm-mid' : '') + '" id="' + CELL[pal] + '" data-pal="' + pal + '"></div>';
      }).join('') + '</div>';
    $('qm_text_pan').addEventListener('click', function (e) {
      var cell = e.target.closest('.qm-cell');
      if (!cell) return;
      var pal = +cell.dataset.pal;
      /* 转盘里中宫是空的，点它当「九宫盘 ⇄ 卦象·地支面」的开关最顺手；
         但**飞盘的中宫有星有神有门位**，是正经一宫 —— 那时就把切换让开，跟别的宫一样开详情。 */
      if (state.chartSub === 'xin') {                 /* 心盘：点宫位＝改这一宫的符号 */
        if (pal === 5) { toast('心盘不列中五（中五之干寄坤二）'); return; }
        xpEdit(pal); return;
      }
      /* 2026-11-13 用户：**盘面同显开着时，点中宫不切换界面** —— 同显下中宫已清空
         （地盘干 / 金环 / 中心晕染都不画），再点它去切「卦象·地支面」只是误触，直接无操作。 */
      if (pal === 5 && !flyMode()) {
        if (panLessonOn()) return;
        cycleFace(); return;
      }
      openPalace(pal);
    });
    state.panBuilt = true;
  }

  function applyOpacity() {
    var pan = $('qm_text_pan');
    if (!pan) return;
    var a = Math.max(0, Math.min(100, S.settings.opacity)) / 100;
    /* 盘面整体那层（星野/光晕/暗角）跟着一起淡 —— 底图才透得匀 */
    pan.style.setProperty('--qm-cell-a', a);
    var rgb = { blue: '10,15,28', slate: '11,19,16', brown: '21,15,10', white: '255,255,255' }[S.settings.theme] || '255,255,255';
    /* ★ 寄干角注的描边色：必须与每宫底色**完全同色同透明度**，
       这样小字压在天盘干章的右上角时，章边框在字轮廓处被"咬开"一圈却不留色差。
       （pan.css 的 .qm-gan-mid 用 --qm-cell-mask 做 8 向 text-shadow） */
    pan.style.setProperty('--qm-cell-mask', 'rgba(' + rgb + ',' + a + ')');
    /* 素白下中宫原来是 250,250,252 的偏蓝假白 —— 比旁边格子显脏，改成纯白 255,255,255 */
    var midRgb = { blue: '7,11,22', slate: '9,15,13', brown: '17,12,9', white: '255,255,255' }[S.settings.theme] || rgb;
    var cells = pan.getElementsByClassName('qm-cell');
    for (var i = 0; i < cells.length; i++) cells[i].style.backgroundColor = 'rgba(' + rgb + ',' + a + ')';
    var mid = $('qm_mid');
    if (mid) mid.style.backgroundColor = 'rgba(' + midRgb + ',' + a + ')';
  }

  /* 老 UI 开关（2026-11-02 起：长生尺曾把整盘切回基准包；2026-11-14 起恒 false，
     只留 CSS 的 [data-ui="old"] 段作兼容）。
     ⚠ 实现只有一份：snapshot.js 的 Snap.oldUIOn(chart)。以前这里和导出图各判一次，
       改口径必漏一边（00-接手先读 的「八个坑」第 4 条）；2026-12-07 起这里只转发。 */
  function oldUIOn() {
    return !!(Snap.oldUIOn && Snap.oldUIOn(state.chart));
  }

  function renderPan() {
    buildPan();
    var c = state.chart;
    if (!c) return;
    var byPal = state.analysis.byPal;
    var face = state.face === 'both';
    var pan = $('qm_text_pan');
    if (pan) {
      pan.dataset.face = state.face;
      /* 按**中宫实际有没有内容**来定，而不是按设置 —— 这样四层、部分飞盘、
         以及"开了飞盘但这一盘中宫恰好空着"都能判对。 */
      var mid = null;
      if (state.chart) state.chart.plate.forEach(function (x) { if (x.pal === 5) mid = x; });
      pan.dataset.fly = (mid && (mid.star || mid.deity || mid.gate || mid.gateMid)) ? '1' : '0';
      /* 阴盘要单独一套宫内排布（内容下移 + 暗干进角），给 CSS 一个钩子 */
      pan.dataset.sub = state.chartSub || '';
      /* 寄干形制设置已在 2026-11-02 撤掉（改为固定的「右挂灰墨小字」），不再写 data-foot */
      /* 老 UI 钩子：只有长生尺还在用（见 CSS 尾部 [data-ui="old"]） */
      pan.dataset.ui = oldUIOn() ? 'old' : '';
    }
    c.plate.forEach(function (p) {
      var cell = $(CELL[p.pal]);
      if (!cell) return;
      cell.innerHTML = face ? faceHTML(p) : cellHTML(p, c);
      /* 宫卡外壳类名交给插件（2026-11-12：虚实法改边框色）。
         每轮整串重写，插件一关残类自己就没了；qm-cell / qm-mid 是宿主的底类。 */
      var pcls = face ? '' : Plugins.cellClass(p.pal, plugCtx(p, c));
      cell.className = 'qm-cell' + (p.pal === 5 ? ' qm-mid' : '') + (pcls ? ' ' + pcls : '');
      /* 面模式下不点亮格局标（那一层信息跟卦象/地支无关）。
         原 has-pat 类在 CSS 里没有任何规则、全库仅此一处挂载，2026-11-23 一并删掉。 */

    });
    applyOpacity();
    fitStars();
  }

  /* 星曜那一行是 nowrap + overflow:hidden：单宫星多时会被切在半截上，很难看。
     这里"尽力放"：能放几颗放几颗，末尾补一个简短的省略号，表示还有没列完的
     （点这一宫看详情，那里面是全部星曜 + 方位角 + 地平线上/下）。
     原始那一份星名缓存在 dataset.full 上 —— 换屏、切页会重来一遍，不会越摘越少。 */
  /* 星曜那一行放不下时要分两排：**前段在上、后段在下**（用户 2026-11-02 晚点名）。
     例：一宫 8 颗、一行只容 6 颗 → 太阳/太阴在上排，其余 6 颗在下排；
     不是「浏览器折行 + 最后 2 颗被顶上去」那种相反的顺序。
     做法：先按每颗的实际字宽（含列间距）算出「下排最多能放几颗」，
     再把尾段 append 给下排、头段 append 给上排；容器是 column-reverse，先 append 的在下面。
     ⚠ 改这里要同步 snapshot.js 的 starLines 分排，两套必须同一顺序。 */
  function fitStars() {
    var rows = document.querySelectorAll('#qm_text_pan .qm-stars');
    for (var i = 0; i < rows.length; i++) {
      var el = rows[i], w = el.clientWidth;
      if (!el.dataset.full) el.dataset.full = el.innerHTML;
      else el.innerHTML = el.dataset.full;                 /* 每轮从原始那份重来 */
      if (!w) continue;
      var spans = Array.prototype.slice.call(el.children).filter(function (s) {
        return s.tagName === 'SPAN' && !s.classList.contains('qm-star-more');
      });
      if (!spans.length) continue;
      var GAP = 5;                                         /* 与 .qm-star-row 的 column-gap 同值 */
      var widths = spans.map(function (s) { return s.getBoundingClientRect().width; });
      function rowW(from, count) {
        var t = 0;
        for (var k = 0; k < count; k++) t += (k ? GAP : 0) + widths[from + k];
        return t;
      }
      var n = spans.length, bottom = n;
      if (rowW(0, n) > w) {
        /* 找「下排最大颗数」：下排取尾部 cand 颗、上排取头部 n−cand 颗，两排都要放得下 */
        bottom = 0;
        for (var cand = n - 1; cand >= 1; cand--) {
          if (rowW(n - cand, cand) <= w && rowW(0, n - cand) <= w) { bottom = cand; break; }
        }
      }
      function makeRow(list) {
        var r = document.createElement('div');
        r.className = 'qm-star-row';
        list.forEach(function (s) { r.appendChild(s); });
        return r;
      }
      el.innerHTML = '';
      if (bottom > 0 && bottom < n) {
        el.appendChild(makeRow(spans.slice(n - bottom)));   /* 下排（先 append） */
        el.appendChild(makeRow(spans.slice(0, n - bottom)));/* 上排 */
      } else if (bottom === n) {
        el.appendChild(makeRow(spans));                     /* 一行放得下：原样 */
      } else {
        /* 两排都放不下（极窄屏兜底）：下排尽量多放，末尾补省略号，余下的点宫位看详情 */
        var keep = 0, sum = 0;
        for (var k2 = 0; k2 < n; k2++) {
          var add = widths[k2] + (k2 ? GAP : 0);
          if (sum + add > w) break;
          sum += add; keep++;
        }
        var dots = document.createElement('span');
        dots.className = 'qm-star-more';
        dots.textContent = '…';
        var list = spans.slice(0, Math.max(0, keep - 1));
        list.push(dots);
        el.appendChild(makeRow(list));
      }
    }
    /* 同显（课放进中宫）：renderPan 会重建各宫内容，而课块是挂在盘容器 .qm-text-pan 上的 ——
       这里再走一遍，防止"renderMiniLesson 先跑、buildPan 后建"时课块留在抬头带里。 */
    if (panLessonOn()) renderMiniLesson(state.chart);
  }

  /* ---------------------------------------------------- 长方形盘自适应 */
  /* 密度分档。卦象已经去掉，底边只需要留住星曜那一行：
     pb ＝ 星曜底距 .74em + 星曜行高 .851em + 4px 余量 ≈ 1.591em + 4px。 */
  var DENSITY = [
    /* ★ 2026-11-02：sm（八神上边距）是**真正生效**的那份 —— fitPan() 会把它写进
       --qm-shen-mt，CSS 里的 37/30px 只是兜底（之前只改 CSS 没生效，就是被这里盖掉的）。
       用户定：390 屏这一档（min 108）＝ 30px，其余档按原相对差同步 +14。 */
    { min: 122, fs: .88, pt: 8, pb: 26, sm: 32, lm: 4 },
    { min: 114, fs: .84, pt: 8, pb: 25, sm: 31, lm: 3 },
    { min: 108, fs: .80, pt: 7, pb: 24, sm: 30, lm: 3 },
    { min: 100, fs: .74, pt: 6, pb: 23, sm: 29, lm: 2 },
    { min: 0,   fs: .70, pt: 6, pb: 22, sm: 27, lm: 2 }
  ];
  var PAN_MIN = 288;   /* 单卡宽 ≥ 95px，正好装下最密一档 */
  /* ★ 长方形盘的三个死数（2026-10-07 用户定版）：
     整盘 **350×509**（高 > 宽）、九张卡片之间缝 7px。
     宽度走过三档：370（正方形盘时代）→ 365（跟上方信息区那行对齐，x=14→379，
     看着跟没动一样、而且离屏幕边只剩 14px）→ **350**：左右各留 21.5px，
     是常规手机边距，不再追求跟信息区对齐（用户明确说 365「太近」）。
     高度一直是 509 —— 它跟「上移 62% ＝ 盘顶 218 / 盘底 727」绑定，不动。
     单卡于是 = (350−14)/3 × (509−14)/3 = **112 × 165**（都是整数，严格等大）。
     屏幕（这里）与导出图（snapshot.js）共用这一组比例，改一处要改两处。 */
  var PAN_W = 350, PAN_H = 509, GAP = 7;
  /* 上移读数：量得到就把 px 写出来，量不到（没起过盘／盘面页没显示）就只写百分比 ——
     不能因为"还没量到"就显示成"居中"，那会让人以为设置没生效。 */
  /* 「加串星课」时课块占掉一截，抬头角度要另算 —— 所以盘面上移分两套值 */
  /* 盘面同显三档（2026-11-23 用户定）：'off' | 'time' | 'rand'。
     旧存档里是 true/false，true 迁移成 'rand'（原来开启就是随机取数）。 */
  function panLessonSrc() {
    var v = S.settings.panLesson;
    if (v === 'time' || v === 'rand' || v === 'off') return v;
    return (v === true || v === 1) ? 'rand' : 'off';
  }
  function panLessonOn() { return panLessonSrc() !== 'off'; }
  function lessonOn() {
    var m = $('xkMini');
    return !!(m && panLessonOn() && m.style.display !== 'none');
  }
  /* 「加串星课」不再占抬头带的高度（课已放进中宫）→ 盘的"上移"只有一套值，
     开/关同显完全一致；lessonOn() 仍保留给别处判断用。 */
  function liftPctNow() {
    var v = S.settings.liftPct;
    return Math.max(0, Math.min(100, +v || 0));
  }
  function updateLiftLabel() {
    var hint = $('liftVal');
    if (!hint) return;
    var pct = liftPctNow();
    var rng = $('rngLift');
    if (rng && +rng.value !== pct) rng.value = pct;
    var tag = '';   /* 课已放进中宫，不再占抬头带高度 → 不再区分「加串星课」的上移档 */
    if (pct === 0) { hint.textContent = '居中' + tag; return; }
    hint.textContent = lastLift.max
      ? ('上移 ' + pct + '% · ' + lastLift.lift + 'px / 最多 ' + lastLift.max + 'px' + tag)
      : ('上移 ' + pct + '%' + tag);
  }
  var lastLift = { size: 0, max: 0, lift: 0 };
  function fitPan() {
    var view = $('view-chart'), wrap = document.querySelector('#view-chart .panwrap');
    var pan = $('qm_text_pan'), box = $('qmBox');
    if (!view || !wrap || !pan || !box || !view.classList.contains('on')) return;
    /* 盘盒不再带内边距（阴盘暗干已进宫，外圈那套删了）：可用宽高直接吃 wrap 的。 */
    var minW = PAN_MIN;
    /* ★ 2026-10-07 用户第 4 条：**盘面同显时把盘缩一档** ——
       课块加上来之后，盘底正好顶到屏幕轮廓/底栏，看着很挤。
       这里按 0.9 缩"目标尺寸"（宽高一起缩，单卡仍严格等大），下面的夹取逻辑
       就会自动把盘算小一档，底部留出一条空白。只影响同显那一档，纯盘一点不动。 */
    /* 用户第 4 条挑的是「**减少高度**」那一版：宽度照旧 350（九张卡仍然严格等大），
       只把高度压到 85% —— 卡片于是从 112×165 变成 112×140 左右，盘底就不再贴着屏幕轮廓。
       （不要改成等比缩小：那样宽度也跟着窄，卡的观感会变。） */
    /* ★ 2026-11-13 用户定稿「课放进中宫」：同显**不再占抬头带的高度**，
       所以盘的尺寸系数恒为 1 —— 开/关同显，盘的宽高与位置完全一样。 */
    var kLessonH = 1;
    var TW = PAN_W, TH = Math.round(PAN_H * kLessonH);
    var availW = wrap.clientWidth - 8 - 6;
    var availH = wrap.clientHeight - 12 - 6;
    /* 窄屏（360 一类）上 350 塞不下时，别让盘贴着屏边 —— 左右至少留 12px。
       用户这一条是冲"离屏幕边缘太近"说的，别的机型也别再犯。 */
    var w = Math.floor(Math.max(minW, Math.min(availW, availH * TW / TH, TW,
      wrap.clientWidth - 24)));
    var h = Math.round(w * TH / TW);
    /* ★ 2026-11-12 删掉「阴盘最小 480」那条特殊照顾：它当年是给自绘三行/宫底落款撑高度的，
       现在阴盘与标准盘同一套行与字号，320 屏上不该再被拉高一截（时家 430 / 阴盘也 430）。 */
    box.style.width = w + 'px';
    box.style.height = h + 'px';
    /* 盘比"正方形时代"高一截，富余变少；那截富余默认上下平分，
       「上移」就是把这平分挪走：最多能挪富余的一半。
       用 transform 而不是 padding：不给布局添一寸，也不会把盘子顶出可视区。 */
    var maxLift = Math.max(0, (wrap.clientHeight - 12 - h) / 2);
    var lift = maxLift * liftPctNow() / 100;
    box.style.transform = lift > 0.5 ? 'translateY(' + (-Math.round(lift)) + 'px)' : '';
    lastLift = { size: h, max: Math.round(maxLift), lift: Math.round(lift) };
    updateLiftLabel();
    /* 密度按**单卡宽**分档（缝要先刨掉），跟屏幕上那把尺子一致 */
    var cell = (w - GAP * 2) / 3;
    var d = DENSITY[DENSITY.length - 1];
    for (var i = 0; i < DENSITY.length; i++) { if (cell >= DENSITY[i].min) { d = DENSITY[i]; break; } }
    pan.style.setProperty('--qm-cell-fs', d.fs + 'em');
    pan.style.setProperty('--qm-cell-pt', d.pt + 'px');
    pan.style.setProperty('--qm-cell-pb', d.pb + 'px');
    pan.style.setProperty('--qm-shen-mt', d.sm + 'px');
    pan.style.setProperty('--qm-line-mt', d.lm + 'px');
    /* ★ 把这一档的几何挂出来：snapshot.js 直接读它，
       截图于是和屏幕共用同一套数字，不会再各画各的。
       ⚠ 2026-11-02 晚：`--qm-cell-fs / -pt / -pb` 这三个变量 CSS 里**没有规则消费**
         （pan.css 的 .qm-cell 仍是写死的 .88em / 8px 7px 22px），屏幕真实字号并不等于
         16*d.fs。截图若拿 16*d.fs 当 1em，整张图的字会比屏幕小约 9%（390 屏实测
         12.8 vs 14.08）。这里把**量到的真实值**一并挂出去，snapshot 的 metrics() 以它为准。 */
    var cellEl = pan.querySelector('.qm-cell');
    var cellFS = cellEl ? parseFloat(getComputedStyle(cellEl).fontSize) : 16 * d.fs;
    var padTop = cellEl ? parseFloat(getComputedStyle(cellEl).paddingTop) : d.pt;
    window.QmCell = { cell: cell, cellH: (h - GAP * 2) / 3, gap: GAP, panW: w, panH: h,
      E: 16 * d.fs, fs: d.fs, pt: d.pt, pb: d.pb, sm: d.sm, lm: d.lm,
      cellFS: cellFS, padTop: padTop };
    fitStars();
  }

  /* ================================================================ 道家阴盘 · 心盘
     两个纯算法模块：js/yinpan.js（起局）· js/xinpan.js（自定义局），都移植自 wrz1911/daojiayinpan，
     已与源项目逐字段对拍（阴盘 2 万例 · 心盘 3 万例，0 差异）。这里只做三件事：
       ① 把它们的短名结果翻成盘面编码（Q.STAR / Q.GATE / Q.DEITY / 干下标）
       ② 拼一张"假 chart"交给现有渲染 —— 详情、截图、自适应于是全部复用
       ③ 心盘的宫位编辑器（五类符号 + 以此宫推算全盘）
     ⚠ 暗干只有阴盘有；心盘与时家都没有（用户明确）。 */
  var XP_GODS = [['符', '值符'], ['蛇', '腾蛇'], ['阴', '太阴'], ['六', '六合'],
                 ['白', '白虎'], ['玄', '玄武'], ['地', '九地'], ['天', '九天']];
  var XP_XING = ['蓬', '芮', '冲', '辅', '英', '心', '柱', '任'];
  var XP_MEN = ['休', '死', '伤', '杜', '开', '惊', '生', '景'];
  var xp = { anchor: 0, isYin: true, d: {}, bg: null, calc: null };

  function xpGodFull(s) {
    for (var i = 0; i < XP_GODS.length; i++) if (XP_GODS[i][0] === s) return XP_GODS[i][1];
    return '';
  }
  /* 干 → 盘面用的**1 基**下标（Q.STEM[1]='甲' … [10]='癸'）；0 = 无。
     ⚠ 四柱那几块用的是 0 基（cal.index.*），盘面单元格用的是 1 基（ganChip），别混。 */
  function gn1(ch) { var i = GAN10.indexOf((ch || '')[0] || ''); return i < 0 ? 0 : i + 1; }
  function stIdx(s) { return s ? Math.max(0, Q.STAR.indexOf('天' + s)) : 0; }
  function gtIdx(s) { return s ? Math.max(0, Q.GATE.indexOf(s + '门')) : 0; }
  function dtIdx(s) { return Math.max(0, Q.DEITY.indexOf(xpGodFull(s))); }

  /* 短名八宫 → 盘面能画的 chart。withAn=true 才带暗干（阴盘），心盘传 false */
  function ypChart(d, meta, calendar, juText, withAn, isYin) {
    var plate = [];
    for (var g = 1; g <= 9; g++) {
      var q = d[g] || {};
      plate.push({
        pal: g, name: Q.PAL_NAME[g], wuxing: Q.PAL_WX[g],
        star: stIdx(q.xing), gate: gtIdx(q.men), deity: dtIdx(q.shen),
        heaven: gn1(q.tian), earth: gn1(q.di),
        mid: gn1(q.tian2),                                /* 天盘的第二个字（寄干） */
        earth2: gn1(q.di2),                               /* 地盘的第二个字（寄干，落在坤二） */
        agan: withAn ? gn1(q.anGan) : 0,                  /* 暗干：只阴盘有，0 = 无 */
        /* 坤二可能带**两颗**暗干（本宫的 + 中宫寄来的，引擎 anGan 是「辛戊」两字）；
           以前只取首字，第二颗丢了（2026-11-02 排查项 7）。 */
        agan2: withAn ? gn1((q.anGan || '').slice(1)) : 0,
        kong: !!q.kong, ma: !!q.ma, dutyStar: !!q.dutyStar, dutyGate: false
      });
    }
    /* 格局分析（patterns.analyze）要这两样：遁向与伏吟/反吟标记。
       阴盘/心盘是自定义盘，伏吟反吟暂不判定（标记恒 false，宁缺勿错），其余格局照常分析。 */
    var m2 = {};
    for (var k in meta) if (Object.prototype.hasOwnProperty.call(meta, k)) m2[k] = meta[k];
    m2.fuYin = { any: false, star: false, gate: false };
    m2.fanYin = { any: false, star: false, gate: false };
    return {
      manual: true, yinpan: withAn, xinpan: !withAn, input: calendar.input,
      calendar: calendar,
      ju: { juText: juText, yuanName: '', polarity: isYin ? -1 : 1 },
      meta: m2, plate: plate
    };
  }

  /* 阴盘起局（时家这一层；盘式里的「阴盘」开关开了才走这条） */
  function castYinpan(p) {
    try {
      var r = Yinpan.cast(p.y, p.m, p.d, p.h, p.mi, { lateZi: S.settings.lateZi });
      if (!r || !r.ok) return null;
      var d = {};
      Yinpan.PALS.forEach(function (g) {
        var q = r.d[g] || {};
        d[g] = { shen: q.shen, xing: q.xing, men: q.men, tian: q.tian, tian2: q.tian2,
          di: q.di, di2: q.di2, anGan: q.anGan, kong: !!q.kong, ma: !!q.ma,
          dutyStar: g === r.zhiFuGong };
      });
      state.chartSub = 'yin';
      /* ⚠ 阴盘引擎返回的是「天蓬星」（与源项目逐字段对拍，不改它）；
         盘面各处的星名口径是「天蓬」（与 Q.STAR / 时家一致）。
         这里只剥掉末尾一个「星」字再交给渲染 —— 2026-11-02 用户点名：
         抬头/截图里的值符多了一个「星」字。 */
      return ypChart(d, {
        zhiFuStar: String(r.zhiFuStar || '').replace(/星$/, ''), zhiShiGate: r.zhiShiGate,
        xunShou: r.xunShou, xunKong: r.kongWang, hourLead: 0, starDuty: 0
      }, r.calendar, r.juText, true, r.isYin);
    } catch (e) {
      toast('阴盘起局出错：' + (e && e.message ? e.message : e));
      return null;
    }
  }

  /* ---- 心盘：背景取自主页那一刻的时家盘；八宫留空等用户编 ---- */
  function xpBg() {
    var p = currentParts(), fo = flyOpts();
    fo.lateZi = S.settings.lateZi; fo.ju = S.settings.juMethod;
    var c = Q.cast(p.y, p.m, p.d, p.h, p.mi, fo);
    var kong = {}, ma = 0;
    c.plate.forEach(function (q) { if (q.kong) kong[q.pal] = true; if (q.ma) ma = q.pal; });
    return { calendar: c.calendar, xunShou: c.meta.xunShou, kongWang: c.meta.xunKong,
      kong: kong, ma: ma, isYin: String(c.ju.juText).indexOf('阴遁') === 0 };
  }
  function xpEmpty() {
    xp.d = {};
    Xinpan.PALS.forEach(function (g) { xp.d[g] = { shen: '', xing: '', men: '', tian: '', di: '' }; });
  }
  function xpEnter() {
    xp.anchor = 0; xp.calc = null;
    xp.bg = xpBg(); xp.isYin = xp.bg.isYin;
    xpEmpty();
    xpRender();
    toast('心盘：点任意宫位定它的符号，再按「以此宫推算全盘」');
  }
  function xpChartObj() {
    var bg = xp.bg, k = xp.calc, d = {};
    Xinpan.PALS.forEach(function (g) {
      var q = (k && k.d[g]) || xp.d[g] || {};
      d[g] = { shen: q.shen, xing: q.xing, men: q.men, tian: q.tian, tian2: q.tian2,
        di: q.di, di2: q.di2, kong: !!bg.kong[g], ma: bg.ma === g,
        dutyStar: !!(k && k.fuGong === g) };
    });
    return ypChart(d, {
      /* 心盘引擎的 zhiFuStar 同样带「星」尾（天蓬星）；显示口径与阴盘/时家统一成「天蓬」 */
      zhiFuStar: k ? String(k.zhiFuStar || '').replace(/星$/, '') : '—', zhiShiGate: k ? k.zhiShiMen : '—',
      xunShou: bg.xunShou, xunKong: bg.kongWang, hourLead: 0, starDuty: 0
    }, bg.calendar, k ? ('心盘 · ' + k.juText) : '心盘 · 点宫位定符号', false, xp.isYin);
  }
  function xpRender() {
    state.chart = xpChartObj();
    state.analysis = safeAnalyze(state.chart); state.starMap = null;
    state.chartSub = 'xin'; state.layer = 'shi';
    setView('chart');
    renderChart();
    requestAnimationFrame(fitPan);
  }
  function xpChips(kind, list, cur, label) {
    return '<div class="xpl"><span class="k">' + label + '</span><div class="xpchips" data-k="' + kind + '">'
      + list.map(function (o) {
        return '<button type="button" data-v="' + o[0] + '"' + (o[0] === cur ? ' class="on"' : '') + '>'
          + (o[1] || o[0]) + '</button>';
      }).join('') + '</div></div>';
  }
  function xpEditorHTML(g, d) {
    return '<div class="bar"></div><h2>心盘 · <b>' + Q.PAL_NAME[g] + g + '宫</b></h2>'
      + '<div class="sub">' + (xp.isYin ? '阴遁' : '阳遁') + ' · 点符号改这一宫，再按下面的按钮推全盘</div>'
      + '<div class="card" style="margin:0 0 12px">'
      + '<div class="xpl"><span class="k">遁</span><div class="xpchips" data-k="dun">'
      + '<button type="button" data-v="1"' + (!xp.isYin ? ' class="on"' : '') + '>阳遁</button>'
      + '<button type="button" data-v="-1"' + (xp.isYin ? ' class="on"' : '') + '>阴遁</button></div></div>'
      + xpChips('shen', XP_GODS, d.shen, '八神')
      + xpChips('xing', XP_XING.map(function (s) { return [s, '天' + s]; }), d.xing, '九星')
      + xpChips('men', XP_MEN.map(function (s) { return [s, s + '门']; }), d.men, '八门')
      + xpChips('tian', GAN10.map(function (s) { return [s, s]; }), d.tian, '天盘干')
      + xpChips('di', ['戊', '己', '庚', '辛', '壬', '癸', '丁', '丙', '乙'], d.di, '地盘干')
      + '</div>'
      + '<div class="btnrow"><button class="btn primary" id="xpFill">以此宫推算全盘</button>'
      + '<button class="btn" id="xpClear">重来</button></div>';
  }
  function xpEdit(g) {
    if (xp.calc && xp.calc.d[g]) {                       /* 已经推过盘：接着推算结果继续改 */
      Xinpan.PALS.forEach(function (h) {
        var q = xp.calc.d[h]; if (!q) return;
        xp.d[h] = { shen: q.shen, xing: q.xing, men: q.men, tian: q.tian, di: q.di };
      });
    }
    xp.anchor = g;
    var d = xp.d[g] || (xp.d[g] = { shen: '', xing: '', men: '', tian: '', di: '' });
    openSheet(xpEditorHTML(g, d));
    Array.prototype.forEach.call($('sheet').querySelectorAll('.xpchips'), function (box) {
      box.addEventListener('click', function (e) {
        var b = e.target.closest('button'); if (!b) return;
        if (box.dataset.k === 'dun') xp.isYin = (b.dataset.v === '-1');
        else d[box.dataset.k] = b.dataset.v;
        xpEdit(g);                                       /* 直接重画弹层，省得手动同步选中态 */
      });
    });
    $('xpFill').addEventListener('click', function () { xpFill(g); });
    $('xpClear').addEventListener('click', function () {
      xp.calc = null; xpEmpty(); closeSheet(); xpRender();
      toast('心盘：已清空，重新点宫位定符号');
    });
  }
  function xpFill(g) {
    var d = xp.d[g] || {};
    if (!d.tian || !d.di) { toast('天盘干、地盘干各先点一颗'); return; }
    var r = Xinpan.build({ anchor: g, isYin: xp.isYin, shen: d.shen, xing: d.xing,
      men: d.men, tian: d.tian, di: d.di });
    if (!r.ok) { toast(r.why || '推不出来'); return; }
    xp.calc = r;
    closeSheet();
    xpRender();
    toast('心盘 · ' + r.juText + (r.fuyin ? '（伏吟）' : ''));
  }

  /* 心盘是**时家专用**（要自己定局），所以选它时把日月年家收回时家、并把那三格压灰。
     阴盘 2026-11-02 起变成定局法，不再参与这里的锁定（四层照常可切，各层有自己的定局口径）。 */
  function syncModeGate() {
    var lock = (state.mode === 'xin');
    var seg = $('segLayer');
    if (seg) Array.prototype.forEach.call(seg.children, function (b) {
      var off = lock && b.dataset.l !== 'shi';
      /* 只做视觉标记，不 disabled：心盘下点四层时，initHome 会先切回「此时刻」 */
      b.classList.toggle('lock', off);
    });
    if (lock && state.layer !== 'shi') { state.layer = 'shi'; syncLayer(); }
  }

  function renderChart() {
    var c = state.chart, cal = c.calendar, ju = c.ju, m = c.meta, ci = cal.index;
    var cols = [
      { g: ci.yearGan, z: ci.yearZhi }, { g: ci.monthGan, z: ci.monthZhi },
      { g: ci.dayGan, z: ci.dayZhi }, { g: ci.hourGan, z: ci.hourZhi }
    ];
    /* 手动起局没有日期，年月日柱画「—」 */
    function tile(v, isStem) {
      var kind = isStem ? 't-g' : 't-z';
      if (v < 0) return '<span class="tile ' + kind + ' t-none">—</span>';
      var wx = isStem ? EL[Q.STEM_WX[v + 1]] : EL[ZHI_WX[v]];
      return '<span class="tile ' + kind + ' ' + wx + '">' + (isStem ? Q.STEM[v + 1] : Lunar.ZHI[v]) + '</span>';
    }
    /* 抬头（四柱）也交给插件：2026-11-01 起运行时多一条 head 通道（插件「四柱ui」）。
       谁先注册谁先得；插件不接（或阴盘/手动盘不接）就回到默认的无缝矩阵。
       ⚠ 插件自己吐柱名那一行，所以这时要把默认的 #plabel 藏掉，不然会叠两行。 */
    syncLayerHead();
    /* 2026-11-02 用户：四柱收进设置（排法 → 四柱：默认 / 简洁），不再走插件通道。
       2026-11-14 规则改为「插件默认适配所有盘」→ 阴盘也用简洁四柱。 */
    var plugHead = '';
    if (+S.settings.sizhu === 1 && window.SizhuUI) {
      try { plugHead = SizhuUI.html({ chart: c, chartSub: state.chartSub, esc: esc, Q: Q }) || ''; }
      catch (e) { plugHead = ''; }
    }
    var lb = $('plabel');
    var gzBox = $('gz');
    if (lb) lb.style.display = plugHead ? 'none' : '';
    /* #gz 自己挂着 .pillars（默认无缝矩阵的网格 + 底 + 框），插件接管时得摘掉，
       否则插件那一整块会被塞进 4 列网格里的第一列（62px），字全挤在一起。 */
    if (gzBox) gzBox.classList.toggle('pillars', !plugHead);
    $('gz').innerHTML = plugHead || cols.map(function (x) {
      return '<div class="p"><span class="tiles">' + tile(x.g, true) + tile(x.z, false) + '</span></div>';
    }).join('');

    $('vZhiFu').textContent = m.zhiFuStar;
    $('vZhiShi').textContent = m.zhiShiGate;
    $('vXunShou').textContent = m.xunShou;
    $('vXunKong').textContent = m.xunKong;

    /* 折叠层内容（平时收起，点旬空下方那条短线展开；悬浮在盘上、不挤压盘） */
    var rows = [];
    if (c.layer) {
      /* 三层的"时刻/农历/节气"没有意义，换成这层自己的定局依据 */
      var basis = {
        nian: '180 年一元（三元九运），1864 甲子年为上元起点，统一阴遁',
        yue: '60 甲子每 5 年一块，局＝(7＋块×3) mod 9，统一阴遁',
        ri: '二至定阴阳（' + (ju.polarity > 0 ? '冬至后阳遁' : '夏至后阴遁') + '），按 60 天周期取局'
      }[c.layer];
      rows.push(['层', LAYER_CN[c.layer] + '　' + ju.juText + ' · ' + ju.yuanName]);   /* yuanName 已含「元」字 */
      rows.push(['干支', ju.fuTou + '　（' + LAYER_CN[c.layer] + '用这一柱）']);
      /* 日家把"输入的那一天"写清楚：公历 + 农历 —— 日柱对不对，一眼就能核对。
         （用户报过日家取错日期：那时这里只说"日家"，看不出算的是哪一天） */
      if (c.layer === 'ri') {
        rows.push(['公历', c.input.y + ' 年 ' + c.input.m + ' 月 ' + c.input.d + ' 日']);
        if (cal.lunarText) rows.push(['农历', cal.lunarText + ' · 属' + cal.shengxiao]);
      }
      /* 日家的"依据"直接写清是哪一种起局法（日家流派不止一种，用户要对得上别人的盘） */
      rows.push(['依据', (c.layer === 'ri' && ju.note) ? ju.note : basis]);
    } else {
      if (c.input) rows.push(['时刻', fmtParts(c.input)]);
      /* 阴盘是按农历月日＋节气做"数字定局"的，这两行是它的真实依据，照显；
         只有心盘（自定义局）没有农历节气可言，才跟自选局一样藏。 */
      if (!c.manual || c.yinpan) {
        rows.push(['农历', cal.lunarText + ' · 属' + cal.shengxiao]);
        rows.push(['节气', cal.seasonText + (ju.yuanName ? ' · ' + ju.yuanName : '')]);
      }
    }
    /* 定局法 + 超神/接气/正授（置闰法另标出闰在哪一气）—— 同行都把这几个字摆在盘上，
       因为它直接决定局数对不对，不能藏。 */
    if (ju.layer) {
      /* 三层各有自己的定局法，不写"拆补/置闰" */
    } else if (c.yinpan) {
      /* 阴盘：数字定局（年支＋农历月＋农历日＋时支，%9），不是"手动指定" */
      rows.push(['定局', '数字定局　' + ju.juText]);
    } else if (c.xinpan) {
      rows.push(['定局', '心盘自定义　' + ju.juText]);
    } else if (c.manual) {
      /* 手动起局是直接指定局数，**没有符头、也没有超神接气** —— 原来这里会打出「符头undefined」 */
      rows.push(['定局', '手动指定　' + ju.juText]);
    } else if (ju.system === 'zhirun') {
      rows.push(['定局', '置闰法 · ' + (ju.chaoJie || '') + (ju.leap ? ' · <span class="lk">' + ju.seasonName + '闰</span>' : '')
        + '　符头' + ju.fuTou + '（' + (ju.gap > 0 ? '符先节后 ' + ju.gap + '日' : ju.gap < 0 ? '节先符后 ' + (-ju.gap) + '日' : '符节同日') + '）']);
    } else {
      rows.push(['定局', '拆补法 · ' + (ju.chaoJie || '') + '　符头' + ju.fuTou + '（' + (ju.gap > 0 ? '符先节后 ' + ju.gap + '日' : ju.gap < 0 ? '节先符后 ' + (-ju.gap) + '日' : '符节同日') + '）']);
    }
    /* 观测点：有城市名就写城市名（选城来的），没有就写裸经纬度（手填的） */
    if (state.starMap && !c.layer) rows.push(['观测', locTitle() + '　' + Math.abs(S.settings.lat).toFixed(2) + '°' +
      (S.settings.lat >= 0 ? 'N' : 'S') + ' ' + Math.abs(S.settings.lon).toFixed(2) + '°' +
      (S.settings.lon >= 0 ? 'E' : 'W')]);
    /* 中宫是「九宫盘 ⇄ 卦象·地支面」的开关，这里把当前在哪一面写出来（中宫本身保持干净） */
    rows.push(['盘面', flyMode()
      ? (state.face === 'both' ? '卦象 · 地支面' : '九宫盘') + '　' +
        ['星', '门', '神'].filter(function (x, i) { return [S.settings.flyStar, S.settings.flyGate, S.settings.flyGod][i]; })
          .join('·') + '飞盘'
      : (state.face === 'both'
        ? '卦象 · 地支面　点中宫回九宫盘'
        : '九宫盘　点中宫看卦象与地支')]);
    rows.push(['格局', '<span class="lk" id="lkGe">共 ' + state.analysis.ge.length + ' 条，点这里看全部 ›</span>']);
    /* 长生：条数 = 可判长生的干数（天盘干 + 寄干；中五宫不纳支不计） */
    var csTotal = 0;
    c.plate.forEach(function (p) { csTotal += Q.changShengAt(p.pal, p).length; });
    rows.push(['长生', '<span class="lk" id="lkCs">共 ' + csTotal + ' 条，点这里看全部 ›</span>']);
    /* 象义：查询表性质，条数固定 = 全表条数（七类合计），与具体盘面无关 */
    var xyTotal = 0;
    if (window.Xiangyi) Xiangyi.ORDER.forEach(function (o) { xyTotal += Xiangyi.X[o.k].length; });
    rows.push(['象义', '<span class="lk" id="lkXy">共 ' + xyTotal + ' 象，点这里看全部 ›</span>']);
    var drop = $('qdrop');
    drop.innerHTML = rows.map(function (r) {
      return '<div class="r"><i>' + r[0] + '</i><b>' + r[1] + '</b></div>';
    }).join('');
    /* ⚠ 只有这两条文字链可点（用户要求：点行的其它位置不响应，防误触）。
       所以**不能**再给 drop 整块绑 onclick —— 改成两个 span 各自绑、各自 stopPropagation。 */
    drop.onclick = null;
    var lkGe = $('lkGe'), lkCs = $('lkCs');
    if (lkGe) lkGe.onclick = function (e) { e.stopPropagation(); openPatternSheet(); };
    if (lkCs) lkCs.onclick = function (e) { e.stopPropagation(); openChangshengSheet(); };
    var lkXy = $('lkXy');
    if (lkXy) lkXy.onclick = function (e) { e.stopPropagation(); openXiangyiSheet('men'); };

    var tb = $('tbTitle');
    var sub = c.layer ? (LAYER_CN[c.layer] + ' · ' + ju.yuanName)
      : (c.manual ? '手动起局' : (cal.seasonText + ' ' + ju.yuanName));
    tb.innerHTML = '<span style="color:var(--accent)">' + esc(ju.juText) + '</span><small>' + esc(sub) + '</small>';
    tb.classList.add('tappable');
    tb.onclick = openPatternSheet;

    if (state.chartSub === 'xin') {
      $('tbTitle').innerHTML = '心<b>盘</b>';
      $('tbTitle').classList.remove('tappable');
      $('tbTitle').onclick = null;
    } else if (state.chartSub === 'yin') {
      $('tbTitle').innerHTML = '阴<b>盘</b>';
    }
    renderMiniLesson(state.chart);      /* 排法开着 → 盘上方先摆一段课，盘自然被挤下去 */
    renderPan();
    /* 同步先量一次：一是免得闪一帧错误尺寸，二是截图渲染要立刻拿到 QmCell 几何 */
    fitPan();
    requestAnimationFrame(fitPan);
  }
