  /* ---------------------------------------------------------- 切盘 */
  /* 换时辰提示（2026-11-10 v5 · 用户定版：分体翻牌）：
     切盘前把**要变的那一柱**克隆下来，新盘渲染完盖回去翻：
     上半（干）先掀、下半（支）后落，总时长约 260ms。
     翻牌层是绝对定位的覆盖物，不参与布局与盘面测量；连续切时先摘掉上一轮，
     不会排队。没有 .p 网格（插件四柱）或开了「减少动态效果」时，退回细线框。 */
  function shiftCellIndex() {
    if (state.layer === 'nian') return 0;
    if (state.layer === 'yue') return 1;
    if (state.layer === 'ri') return 2;
    return 3;                                  /* 时家：时柱 */
  }
  function captureShiftCell() {
    var gz = $('gz');
    if (!gz || !gz.classList.contains('pillars')) return null;
    var cells = gz.querySelectorAll('.p');
    var i = shiftCellIndex();
    return cells[i] ? { node: cells[i].cloneNode(true), idx: i } : null;
  }
  function playFlap(gz, snap) {
    var cells = gz.querySelectorAll('.p');
    var cell = cells[snap.idx];
    if (!cell || !cell.offsetWidth) return false;
    Array.prototype.forEach.call(gz.querySelectorAll('.flap-layer'), function (n) {
      if (n.parentNode) n.parentNode.removeChild(n);
    });
    var box = document.createElement('div');
    box.className = 'flap-layer';
    box.style.left = cell.offsetLeft + 'px';
    box.style.top = cell.offsetTop + 'px';
    box.style.width = cell.offsetWidth + 'px';
    box.style.height = cell.offsetHeight + 'px';
    ['flap-top', 'flap-bottom'].forEach(function (cls, k) {
      var half = snap.node.cloneNode(true);
      half.classList.add('flap-half', cls);
      half.style.position = 'absolute';
      half.style.left = '0'; half.style.top = '0';
      half.style.width = '100%'; half.style.height = '100%';
      half.style.margin = '0'; half.style.borderRadius = '10px';
      half.style.overflow = 'hidden';
      /* 上半取 0–50%，下半取 50–100%；折轴就在分割线上 */
      half.style.clipPath = k === 0 ? 'inset(0 0 50% 0)' : 'inset(50% 0 0 0)';
      box.appendChild(half);
    });
    gz.appendChild(box);
    setTimeout(function () { if (box.parentNode) box.parentNode.removeChild(box); }, 340);
    return true;
  }
  function flashShift(snap) {
    var gz = $('gz');
    if (!gz) return;
    var reduce = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    if (snap && !reduce && playFlap(gz, snap)) return;
    /* 兜底：细线框（插件四柱 / 减少动态效果） */
    gz.classList.remove('shift-flash');
    void gz.offsetWidth;
    gz.classList.add('shift-flash');
    clearTimeout(gz._shiftTimer);
    gz._shiftTimer = setTimeout(function () { gz.classList.remove('shift-flash'); }, 900);
  }
  /* 时辰两小时一格 → ±2 小时必落相邻时辰；手动局直接挪时干支（60 甲子）。 */
  function shiftChart(dir) {
    /* 先留一张旧牌：renderChart 会把 #gz 整块重建，重建后就拿不到旧干支了 */
    var shiftSnap = captureShiftCell();
    /* ★ 三层的"上/下一格"要按**层**走：年家 ±1 年、月家 ±1 节气月、日家 ±1 日。
       原来这里不看层级，站在年家盘上按 ‹ › 会悄悄起一张时家盘 —— 标签写着年家、盘却是时家。 */
    if (state.layer !== 'shi') {
      var p0 = standardParts();
      var np = { y: p0.y, m: p0.m, d: p0.d, h: p0.h, mi: p0.mi };
      if (state.layer === 'nian') {
        var yd = new Date(p0.y + dir, p0.m - 1, p0.d, p0.h, p0.mi);
        np = { y: yd.getFullYear(), m: yd.getMonth() + 1, d: yd.getDate(), h: yd.getHours(), mi: yd.getMinutes() };
      } else if (state.layer === 'yue') {
        var sm = solarMonthOf(p0);
        var nm = sm.m + dir, ny = sm.y;
        if (nm > 12) { nm = 1; ny += 1; }
        if (nm < 1) { nm = 12; ny -= 1; }
        var st = solarMonthStart(ny, nm);
        /* ★ 写回「目标月起点**次日** 12:00」：交节常在晚上，写回交节当天 12:00 会仍停在上一个月 */
        var sd = new Date(st.y, st.m - 1, st.d + 1, 12, 0);
        np = { y: sd.getFullYear(), m: sd.getMonth() + 1, d: sd.getDate(), h: 12, mi: 0 };
      } else {
        /* 日家只看日期：真太阳时下按换算后的日期翻，写回该日中午（12:00 不会因真太阳时再跨日） */
        var pd = solarParts(p0);
        var dt0 = new Date(pd.y, pd.m - 1, pd.d + dir, 12, 0);
        np = { y: dt0.getFullYear(), m: dt0.getMonth() + 1, d: dt0.getDate(), h: 12, mi: 0 };
      }
      np.y = Math.max(1900, Math.min(2100, np.y));
      setPickInput(np);                     /* 统一写回那张「日期 + 时刻」样件 */
      state.chart = buildChart();
      state.analysis = P.analyze(state.chart);
      placeStars(); renderChart();
      flashShift(shiftSnap);
      var unit = { nian: '年', yue: '月', ri: '日' }[state.layer];
      toast((dir > 0 ? '下一' : '上一') + unit + ' · ' + (state.chart.ju.fuTou || '') + ' ' + state.chart.ju.juText);
      return;
    }
    /* ⚠ 阴盘：合成盘带 manual=true，落到下面会被当"自选局"（只挪 hourIdx、时刻没变）→ 按了没反应。
       这里先拦：把时刻挪一时辰写回选时刻框，再按阴盘重排。判定看**盘本身**的 yinpan 标记
       （阴盘现在是定局法，state.mode 仍是 time/random，不能再拿 mode 认）。 */
    if (state.chart && state.chart.yinpan) {
      /* 翻层基准必须是标准时：写回 #dtPick 的也必须是标准时，否则真太阳时会被当成标准时再换算一次 */
      var b0 = standardParts();
      var d0 = new Date(b0.y, b0.m - 1, b0.d, b0.h + dir * 2, b0.mi, 0, 0);
      var np0 = { y: d0.getFullYear(), m: d0.getMonth() + 1, d: d0.getDate(), h: d0.getHours(), mi: d0.getMinutes() };
      S.settings.mode = 'pick'; S.saveSettings();
      syncNowPick(); setPickInput(np0);
      state.chart = buildChart();                    /* 走阴盘引擎（currentParts → 刚写回的那一刻） */
      state.analysis = safeAnalyze(state.chart);
      placeStars(); renderChart();
      flashShift(shiftSnap);
      toast((dir > 0 ? '下一时辰 · ' : '上一时辰 · ') + state.chart.calendar.ganzhi.hour + '时 · '
        + state.chart.ju.juText);
      return;
    }
    if (state.chart && state.chart.manual) {
      state.manual.hourIdx = (state.manual.hourIdx + dir + 60) % 60;
      syncManual();
      state.chart = buildChart();
      state.analysis = P.analyze(state.chart);
    } else {
      var base = standardParts();
      var dt = new Date(base.y, base.m - 1, base.d, base.h + dir * 2, base.mi, 0, 0);
      var np = { y: dt.getFullYear(), m: dt.getMonth() + 1, d: dt.getDate(), h: dt.getHours(), mi: dt.getMinutes() };
      S.settings.mode = 'pick'; S.saveSettings();
      syncNowPick(); setPickInput(np);
      /* ★ 用 buildChart()：它会从 #dtPick 读标准时并做真太阳时换算，
         直接 Q.cast(标准时) 会漏掉真太阳时（开了真太阳时后翻时辰与正常起盘不一致）。 */
      state.chart = buildChart();
      state.analysis = P.analyze(state.chart);
    }
    placeStars();
    renderChart();
    flashShift(shiftSnap);
    toast((dir > 0 ? '下一时辰 · ' : '上一时辰 · ') + state.chart.calendar.ganzhi.hour + '时');
  }

  /* ---------------------------------------------------------------- 弹层 */
  function patternListHTML(list) {
    return list.map(function (it) {
      var where = it.pal ? '<span class="tag">' + Q.PAL_NAME[it.pal] + it.pal + '宫</span> ' : '';
      /* 禽芮同宫一宫两干：另一条是天禽寄干所成之格，标出来才分得清是哪一干 */
      var via = it.via === 'mid' ? '<span class="tag2">天禽寄干</span> ' : '';
      /* 十干克应要把「哪两个天干」写在格名前：壬加戊 小蛇化龙 */
      var nm = (it.stems ? '<i class="stems">' + esc(it.stems) + '</i>' : '') + esc(it.name);
      return '<li><span class="dot ' + it.level + '"></span><span class="nm ' + it.level + '">' + nm + '</span>' +
        '<span class="ds">' + via + where + esc(it.desc) + '</span></li>';
    }).join('');
  }
  /* ---------------------------------------------------------------- 模态管理
     2026-11-10 审查项：弹层原来只切 class，关闭后内容仍在 DOM 里可被 Tab / 读屏访问，
     打开时焦点也不进弹层。这里统一做三件事：
       ① 打开前记住焦点，关闭后还回去；
       ② 打开后把焦点送进弹层（首个可聚焦控件，没有就落在弹层本身）；
       ③ Tab 在弹层内循环、Esc 关闭最上层。
     视觉上的进出仍由 CSS 负责，这里只管语义与焦点，不碰动画。 */
  var modalStack = [];
  function activeModal() {
    return modalStack.length ? modalStack[modalStack.length - 1].el : null;
  }
  function focusablesIn(root) {
    var sel = 'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), ' +
      'textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';
    return Array.prototype.filter.call(root.querySelectorAll(sel), function (el) {
      return el.offsetWidth > 0 || el.offsetHeight > 0;
    });
  }
  function pushModal(el) {
    if (!el || activeModal() === el) return;
    var prev = document.activeElement;
    modalStack.push({ el: el, prev: prev });
    if (!el.hasAttribute('tabindex')) el.setAttribute('tabindex', '-1');
    el.setAttribute('aria-hidden', 'false');
    /* 弹层打开时的焦点落点：**跳过输入类元素**（2026-11-23 用户：象义一打开就弹键盘）。
       input/textarea/select 自动聚焦会把手机键盘顶出来，而弹层打开时用户通常还没打算输入。
       优先聚焦第一个非输入的按钮/链接；没有就聚焦弹层容器本身（读屏照常能念标题）。 */
    var f = focusablesIn(el), target = el;
    for (var fi = 0; fi < f.length; fi++) {
      var tag = f[fi].tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') continue;
      target = f[fi]; break;
    }
    try { target.focus({ preventScroll: true }); } catch (e) { try { target.focus(); } catch (e2) {} }
  }
  function popModal(el) {
    var i = -1;
    for (var k = modalStack.length - 1; k >= 0; k--) { if (modalStack[k].el === el) { i = k; break; } }
    if (i < 0) return;
    var rec = modalStack[i];
    modalStack.splice(i, 1);
    el.setAttribute('aria-hidden', 'true');
    /* 还焦点：原来点它的那个控件如果还在页面上，就还回去 */
    if (rec.prev && rec.prev.focus && document.contains(rec.prev)) {
      try { rec.prev.focus({ preventScroll: true }); } catch (e) { try { rec.prev.focus(); } catch (e2) {} }
    }
  }
  /* Esc / Tab：只在有弹层时接管，平时不干扰页面 */
  document.addEventListener('keydown', function (e) {
    var top = activeModal();
    if (!top) return;
    if (e.key === 'Escape') {
      e.preventDefault();
      if (top.id === 'sheet') closeSheet();
      else if (top.id === 'cxPop') closeCxPop();
      else if (top.id === 'cropper') closeCrop();
      return;
    }
    if (e.key !== 'Tab') return;
    var f = focusablesIn(top);
    if (!f.length) { e.preventDefault(); top.focus(); return; }
    var first = f[0], last = f[f.length - 1], a = document.activeElement;
    if (e.shiftKey && (a === first || !top.contains(a))) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && (a === last || !top.contains(a))) { e.preventDefault(); first.focus(); }
  });

  function openSheet(html) {
    $('sheet').innerHTML = html;
    /* 标题取弹层里的第一个 h2，供读屏念出（内容由各弹层自己拼） */
    var h = $('sheet').querySelector('h2');
    $('sheet').setAttribute('aria-label', h ? h.textContent.trim() : '详情');
    $('sheet').classList.add('on');
    $('mask').classList.add('on');
    pushModal($('sheet'));
  }
  function closeSheet() {
    $('sheet').classList.remove('on');
    $('mask').classList.remove('on');
    popModal($('sheet'));
    /* 顺手收起「更多信息」展开层：从它点进格局/长生/象义，看完关弹层时一起收掉，
       别让用户再手动点一次折叠把手。 */
    var dp = $('qdrop'), bm = $('btnMore');
    if (dp) dp.classList.remove('on');
    if (bm) bm.classList.remove('open');
  }
  function openPatternSheet() {
    var list = state.analysis.ge, byPal = state.analysis.byPal;
    var globals = list.filter(function (it) { return !it.pal; });
    var html = '<div class="bar"></div><h2>格局<b>总览</b></h2>' +
      '<div class="sub">共 ' + list.length + ' 条 · 各流派表述不一，仅供参考</div>';
    if (globals.length) html += '<div class="card" style="margin:0 0 12px"><h3>全盘</h3><ul class="plist">' + patternListHTML(globals) + '</ul></div>';
    /* 按宫：旺相休囚是"气的状态"，不进格局总览（宫详情里单独一节） */
    var pals = Object.keys(byPal).map(Number).sort(function (a, b) { return a - b; })
      .filter(function (pal) { return byPal[pal].some(function (x) { return !x.vigor; }); });
    if (pals.length) {
      html += '<div class="card" style="margin:0"><h3>按宫</h3><ul class="plist">' +
        pals.map(function (pal) {
          return patternListHTML(byPal[pal].filter(function (x) { return !x.vigor; }));
        }).join('') + '</ul></div>';
    }
    if (!list.length) html += '<div class="empty">本盘未检出常见格局</div>';
    openSheet(html);
  }
  /* 长生表里一个干字的单元。寄干缀 cls=cs-ji（虚框），天盘干按五行上色（同盘面）。 */
  function ganCell(g) {
    /* 三个干**都用五行色**（用户口径），天/地靠行序区分、寄干靠虚框 —— 不再用字重分。 */
    var cls = 'cs-gn cs-' + g.via + ' el-' + (EL[Q.STEM_WX[g.stem]] || 'earth');
    if (g.via === 'mid') cls += ' cs-ji';
    return '<b class="' + cls + '">' + Q.STEM[g.stem] + '</b>';
  }
  /* ============================================================ 象义（卖点）
     卡片词典：搜索 + 事象反查 + 分类浏览 + 关联符号跳转。
     ⚠ 数据在 js/xiangyi.js（X/SYMBOL_INDEX/SHI_INDEX），五行方位与引擎同源；
       断语是「占断要诀」，类象是数组，关联符号可点跳转。改数据那边要回来核。 */
  function openXiangyiSheet(initK) {
    if (!window.Xiangyi) { toast('象义模块未加载'); return; }
    var Y = window.Xiangyi;
    var total = Y.ORDER.reduce(function (n, o) { return n + Y.X[o.k].length; }, 0);
    var html = '<div class="bar"></div><h2>象<b>义</b></h2>' +
      '<div class="sub">七类共 ' + total + ' 象 · 断语一句话占断 · 类象可按事象反查</div>' +
      '<div class="xysearch"><div class="xy-box">' +
      '<svg class="xy-ic" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.4" aria-hidden="true"><circle cx="7" cy="7" r="4.6"/><path d="M10.5 10.5 14 14" stroke-linecap="round"/></svg>' +
      '<input type="text" id="xySearch" placeholder="搜符号名或事象，如「天蓬」「求财」" autocomplete="off"></div></div>' +
      '<div class="xytabs" id="xyTabs">' +
      Y.ORDER.map(function (o) {
        return '<button type="button" data-k="' + o.k + '">' + o.t + '</button>';
      }).join('') + '</div>' +
      '<button class="xyshi-toggle" id="xyShiToggle" type="button" aria-expanded="false">' +
        '<b>事类反查</b><span id="xyShiCur"></span><i>展开 ▾</i>' +
      '</button>' +
      '<div class="xyshitags" id="xyShiTags">' +
      Object.keys(Y.SHI_INDEX).map(function (shi) {
        return '<button type="button" data-shi="' + shi + '">' + shi + '</button>';
      }).join('') + '</div>' +
      '<div class="xycards" id="xyCards"></div>';
    openSheet(html);

    var curK = initK || 'men', curShi = null, shiOpen = false, q = '';
    function relKey(name) { return name.replace(/[ ☰☱☲☳☴☵☶☷]/g, ''); }
    function matches(it, query) {
      if (!query) return true;
      return [it.n, it.duan, it.wx, it.dir].concat(it.ren, it.shen, it.qing, it.shi)
        .join(' ').indexOf(query) >= 0;
    }
    function fieldHTML(label, arr) {
      return '<div class="xyf"><i>' + label + '</i><span>' +
        arr.map(function (x) { return '<b class="xyc-tag">' + esc(x) + '</b>'; }).join('') +
        '</span></div>';
    }
    function catName(k) {
      for (var i = 0; i < Y.ORDER.length; i++) if (Y.ORDER[i].k === k) return Y.ORDER[i].t;
      return '';
    }
    function cardHTML(it, showCat) {
      var cat = showCat
        ? '<span class="xyc-cat">' + catName(Y.SYMBOL_INDEX[relKey(it.n)]) + '</span>' : '';
      return '<div class="xycard" data-n="' + relKey(it.n) + '">' +
        '<div class="xyc-head"><b class="xyc-name">' + esc(it.n) + '</b>' + cat +
        '<span class="xyc-wx">' + esc(it.wx) + ' · ' + esc(it.dir) + '</span></div>' +
        '<div class="xyc-duan">' + esc(it.duan) + '</div>' +
        '<div class="xyc-fields">' +
        fieldHTML('人物', it.ren) + fieldHTML('身体', it.shen) +
        fieldHTML('性情', it.qing) + fieldHTML('事象', it.shi) +
        '</div>' +
        '<div class="xyc-rel"><i>关联</i>' +
        it.rel.map(function (r) {
          return '<button type="button" class="xyrel" data-to="' + relKey(r) + '">' + esc(r) + '</button>';
        }).join('') + '</div></div>';
    }
    /* 事类折叠条：默认收起（只占一行），点开才铺开 12 个事类；
       选中或搜索命中的事类，收起来后仍在这条上标出来。 */
    function syncShi() {
      var btn = $('xyShiToggle'), wrap = $('xyShiTags'), cur = $('xyShiCur');
      if (!btn || !wrap || !cur) return;
      var tagOn = curShi || (q && Y.SHI_INDEX[q] ? q : null);
      btn.classList.toggle('on', !!tagOn);
      btn.setAttribute('aria-expanded', shiOpen ? 'true' : 'false');
      btn.querySelector('i').textContent = shiOpen ? '收起 ▴' : '展开 ▾';
      cur.textContent = tagOn
        ? (curShi ? '当前：' + curShi : '搜索命中：' + tagOn)
        : '12 类 · 如求财、婚姻、官讼';
      wrap.classList.toggle('on', shiOpen);
    }
    function render() {
      var items = [];
      if (q) {
        /* 搜索：跨全表 68 条；关键词命中某个事象名时，把该事象的相关符号一并带出 */
        var shiHit = Y.SHI_INDEX[q] || null;
        var seen = {};
        Y.ORDER.forEach(function (o) {
          Y.X[o.k].forEach(function (it) {
            var key = relKey(it.n);
            if (seen[key]) return;
            if (matches(it, q) || (shiHit && shiHit.indexOf(key) >= 0)) {
              seen[key] = 1; items.push(it);
            }
          });
        });
      } else if (curShi) {
        (Y.SHI_INDEX[curShi] || []).forEach(function (name) {
          var k = Y.SYMBOL_INDEX[name];
          if (!k) return;
          var hit = null;
          Y.X[k].forEach(function (x) { if (relKey(x.n) === name) hit = x; });
          if (hit) items.push(hit);
        });
      } else {
        Y.X[curK].forEach(function (it) { items.push(it); });
      }
      var box = $('xyCards');
      var showCat = !!(q || curShi);
      box.innerHTML = items.length
        ? items.map(function (it) { return cardHTML(it, showCat); }).join('')
        : '<div class="empty">' + (q || curShi ? '没搜到相关象义' : '无内容') + '</div>';

      $('xyTabs').querySelectorAll('button').forEach(function (b) {
        b.classList.toggle('on', !q && !curShi && b.getAttribute('data-k') === curK);
      });
      var shiTagOn = curShi || (q && Y.SHI_INDEX[q] ? q : null);
      $('xyShiTags').querySelectorAll('button').forEach(function (b) {
        b.classList.toggle('on', b.getAttribute('data-shi') === shiTagOn);
      });
      syncShi();
      box.querySelectorAll('.xyrel').forEach(function (btn) {
        btn.addEventListener('click', function () {
          var to = btn.getAttribute('data-to');
          var k = Y.SYMBOL_INDEX[to];
          if (!k) return;
          curK = k; curShi = null; q = '';
          $('xySearch').value = '';
          render();
          var card = $('xyCards').querySelector('.xycard[data-n="' + to + '"]');
          if (card) {
            card.scrollIntoView({ block: 'start' });
            card.classList.add('flash');
            setTimeout(function () { card.classList.remove('flash'); }, 1300);
          }
        });
      });
    }
    $('xyTabs').addEventListener('click', function (e) {
      var btn = e.target.closest('button[data-k]');
      if (!btn) return;
      curK = btn.getAttribute('data-k'); curShi = null;
      render(); $('sheet').scrollTop = 0;
    });
    $('xyShiToggle').addEventListener('click', function () {
      shiOpen = !shiOpen;
      syncShi();
    });
    $('xyShiTags').addEventListener('click', function (e) {
      var btn = e.target.closest('button[data-shi]');
      if (!btn) return;
      var shi = btn.getAttribute('data-shi');
      curShi = (curShi === shi) ? null : shi;
      shiOpen = false;
      render();
    });
    $('xySearch').addEventListener('input', function () {
      q = this.value.trim();
      /* 一旦开始搜索，就先撤掉事类筛选，避免「搜索里还写着当前：求财」的错位 */
      if (q) { curShi = null; shiOpen = false; }
      render();
    });
    render();
  }
  /* 十二长生一览（用户点名要的表）：上=本盘各宫，下=十天干 × 十二地支对照。
     ⚠ 与宫位详情里那个按「宫五行」判的「旺衰」不是一套体系，别互相解释。 */
  function openChangshengSheet() {
    var c = state.chart;
    var html = '<div class="bar"></div><h2>十二<b>长生</b></h2>' +
      '<div class="sub">阳干顺行 · 阴干逆行，各干自「长生」起走满十二位</div>';
    /* ① 本盘：**摆成九宫**（洛书次序 巽4 离9 坤2 / 震3 中5 兑7 / 艮8 坎1 乾6，与盘面同一套
       CELL_ORDER），格内走「支做表头 + 每干一行」的两栏式：
           ┌───────────────┐
           │ 坤2    未   申 │  ← 支表头（只写支名；中宫不写）
           │ [己]  冠带 沐浴 │  ← 天盘干（第一行，五行色，同盘面）
           │ [己]  冠带 沐浴 │  ← 地盘干（第二行）
           │┄壬┄   养  长生 │  ← 寄干（**永远放最下面**，虚框 —— 见下）
           └───────────────┘
       ⚠ 用户点名：「寄干的排布位置要让人看得出来」。所以不靠颜色区分三种干，靠**位置＋形制**：
         ① 行序固定「天盘干 → 地盘干 → 寄干」，三行制从不变化，**寄干永远在末行**；
         ② 只有寄干那行的干字带**虚线框**（这套表格自己的形制；盘面 2026-10-21 已改成
             「天盘干章右上角角注」，两者不再同形 —— 别照抄盘面，也别为统一把表格也改角注）；
         ③ 天盘干/地盘干一律不加框 —— 于是「末行带框的那个＝寄干」不需要记。
       ⚠ 用户改过一次口径：最早寄干夹在中间，他说「放中间挺膈应的」，改到**最下面**。
         别再改回中间。
       ⚠ 天盘干与地盘干常是同一个字（如坤2 天己/地己，遍历 2160 盘统计过）——
         用户要求**照写不合并**，别自作主张省行。
       ⚠ 极端格：三干 × 双支 = 表头 1 行 + 干行 3 行 = 4 行，是全表最满的形态。 */
    var body = '';
    CELL_ORDER.forEach(function (pal) {
      var p = null;
      c.plate.forEach(function (x) { if (x.pal === pal) p = x; });
      if (!p) return;
      var zhis = Q.PAL_ZHI[pal] || [];
      /* 干行按固定次序攒：天盘干 → 地盘干 → 寄干（三个都可能缺） */
      var gans = [];
      if (p.heaven) gans.push({ via: 'heaven', stem: p.heaven });
      if (p.earth) gans.push({ via: 'earth', stem: p.earth });
      if (p.mid) gans.push({ via: 'mid', stem: p.mid });      /* 寄干压末行（用户口径） */
      body += '<div class="cs-c' + (pal === 5 ? ' cs-mid' : '') + '">' +
        '<div class="cs-h"><i>' + Q.PAL_NAME[pal] + pal + '</i>' +
        '<span class="cs-z">' + zhis.join('') + '</span></div>';
      if (!zhis.length) {
        /* 中五宫不纳支：干照列，只把阶段那两列留空 */
        gans.forEach(function (g) {
          body += '<div class="cs-g">' + ganCell(g) + '<span class="cs-s none">不纳支</span></div>';
        });
      } else {
        gans.forEach(function (g) {
          body += '<div class="cs-g">' + ganCell(g) + zhis.map(function (z) {
              var zi = Q.CS_ZHI.indexOf(z);
              return '<span class="cs-s">' + Q.changSheng(g.stem, zi) + '</span>';
            }).join('') + '</div>';
        });
      }
      body += '</div>';
    });
    html += '<div class="card" style="margin:0 0 12px"><h3>本盘</h3><div class="cs-pal">' + body + '</div></div>';
    /* ② 十天干 × 十二地支完整对照表：每干一行，12 格（支 + 阶段）走 6 列网格 × 2 排 */
    var tbl = '';
    for (var st = 1; st <= 10; st++) {
      var cells = '';
      for (var z = 1; z <= 12; z++) {
        cells += '<b><i>' + Q.CS_ZHI[z] + '</i>' + Q.changSheng(st, z) + '</b>';
      }
      tbl += '<div class="row csrow"><span class="k">' + Q.STEM[st] + '</span>' +
        '<span class="v"><span class="cs-t">' + cells + '</span></span></div>';
    }
    html += '<div class="card" style="margin:0"><h3>十天干对照</h3>' + tbl + '</div>';
    /* ③ 十二阶含义（环盘）：点环上的圆点或弧段都能选中（2026-11-01 用户口径） */
    html += '<div class="card" style="margin:12px 0 0"><h3>十二阶含义</h3>' +
      '<p class="cs-note">长生位置速查：甲亥 · 乙午 · 丙寅 · 丁酉 · 戊寅 · 己酉 · 庚巳 · 辛子 · 壬申 · 癸卯（阳顺阴逆）</p>' +
      '<div id="csRingBox"></div></div>';
    openSheet(html);
    if (window.ChangSheng) ChangSheng.mount(document.getElementById('csRingBox'));
  }
  function openPalace(pal) {
    var c = state.chart, p = null;
    c.plate.forEach(function (x) { if (x.pal === pal) p = x; });
    if (!p) return;
    var all = state.analysis.byPal[pal] || [];
    var vigor = all.filter(function (x) { return x.vigor; });
    /* 十干克应从"此宫格局"里摘出来单独一节 —— 且要把两个天干摊开写。
       ⚠ **一格不一定只有一条**：转盘里天禽寄天芮，禽芮同落一宫，天盘就有两个干 ——
         天芮之干（p.heaven）一条、天禽寄干（p.mid）一条，两条都与地盘干成格（用户点名要的）。
         飞盘天禽自占一宫（p.mid 恒为 0），照旧一格一条。 */
    var kys = all.filter(function (x) { return x.kind === 'keying'; });
    var pats = all.filter(function (x) { return !x.vigor && x.kind !== 'keying'; });
    var rows = [];
    /* 行渲染（用户要"整齐"）：
       ① 值里的「（五行）」与「 · 」弱化成附注（.aux / .sep）；
       ② 值符九星 / 值使八门**不写「· 值符」后缀**，改给整值加黑（.v.duty），附注仍轻；
       ③ 干行（天盘干 / 地盘干 / 寄宫干）拆成「干（五行）」+「长生」两栏，各自定宽才对齐；
       ④ 长生按「支·阶段」包成定宽小块 —— 阶段名一字/两字不一（衰 vs 帝旺），
          不补齐就永远参差（用户点名的毛病）。
       ⚠ 先 esc 再插标签：数据都是自己生成的，但保持"先转义后拼 HTML"的习惯。 */
    function rowHTML(r) {
      var raw = r[1];
      var isGan = /^(天盘干|地盘干|寄宫干)$/.test(r[0]) && raw.indexOf(' · ') > 0;
      var v;
      if (isGan) {
        var i = raw.indexOf(' · ');
        v = '<span class="main">' + esc(raw.slice(0, i)).replace(/（[^）]*）/g, '<i class="aux">$&</i>') + '</span>' +
            '<span class="csg">' + esc(raw.slice(i + 3)).replace(/([子丑寅卯辰巳午未申酉戌亥])·([^\s\u3000<]{1,2})/g,
              '<span class="cs"><i class="zhi">$1</i><i class="dot">·</i><i class="stg">$2</i></span>') + '</span>';
      } else {
        v = esc(raw).replace(/（[^）]*）/g, '<i class="aux">$&</i>').replace(/ · /g, '<i class="sep"> · </i>');
      }
      return '<div class="row"><span class="k">' + esc(r[0]) +
        (r[3] ? '<i class="ksub">' + esc(r[3]) + '</i>' : '') + '</span><span class="v' +
        (r[2] ? ' ' + r[2] : '') + (isGan ? ' ganrow' : '') + '">' + v + '</span></div>';
    }
    /* ★ 中宫与其它宫**用同一套行**（用户报过：飞盘点中宫，弹窗信息比别的宫少一大截）。
       唯一例外：转盘（星门都不飞）时中宫本来就是空的，只写宫位与地盘干。 */
    var flyS = !!(c.fly && c.fly.star);
    var empty = !(p.star || p.deity || p.gate || p.gateMid);
    rows.push(['宫位', pal === 5
      ? '中五宫 · 中央 · 土行' + (p.star ? '' : '（转盘不落星门）')
      : Q.PAL_NAME[pal] + pal + '宫 · ' + Q.PAL_DIR[pal] + ' · ' + Q.PAL_WX[pal]]);
    /* 十二长生不再单占一行（用户要求），直接缀在各干后面。
       ★ 一宫**可能有两个天盘干**：转盘里天禽寄天芮时 p.mid = 天禽带来的中宫之干
         （qimen.js: p.mid = (homeStar === 2) ? plate[4].earth : 0），
         它与 p.heaven（禽芮之干）同为天盘性质，各判各的长生 —— 故下面一律按 via 取，
         不要按"第几条"猜；飞盘 p.mid 恒为 0，就不会有寄宫干那一行。
       ⚠ 与「旺衰」小节不是一套体系：那个按宫五行判，这个按天干 × 地支判，别合并。
       ⚠ 中五宫不纳支（csZhis 为空），三行都不缀长生 —— 那不是漏了。 */
    var csList = Q.changShengAt(pal, p);
    var csZhis = (csList[0] && csList[0].items) || [];
    function csSuffix(stemNo, via) {
      if (!stemNo || !csZhis.length) return '';
      var hit = null;
      csList.forEach(function (x) { if (x.via === via) hit = x; });
      var items = hit ? hit.items : csZhis.map(function (z) {   /* 地盘干走这条：现算 */
        return { zhiName: z.zhiName, stage: Q.changSheng(stemNo, z.zhi) };
      });
      return ' · ' + items.map(function (x) { return x.zhiName + '·' + x.stage; }).join('　');
    }
    if (!empty) {
      if (p.deity) rows.push(['八神', Q.DEITY[p.deity]]);
      /* 值符不写「· 值符」后缀 —— 那是加黑（duty）来标的，见 rowHTML 与 app.css */
      if (p.star) rows.push(['九星', Q.starLabel(p.star, flyS) + '（' + Q.STAR_WX[p.star] + '）'
        + (p.star === 5 && !flyS ? '　天禽寄此' : ''), p.dutyStar ? 'duty' : '']);
      rows.push(['八门', (Q.GATE[p.gate] || '—') + '（' + (Q.GATE_WX[p.gate] || '—') + '）'
        + (p.gateMid ? ' · 飞盘独有' : ''), p.dutyGate ? 'duty' : '']);
      rows.push(['天盘干', Q.STEM[p.heaven] + '（' + Q.STEM_WX[p.heaven] + '）' + csSuffix(p.heaven, 'heaven')]);
      /* 寄宫干＝天禽携来的第二个天盘干（如转盘天禽寄天芮那一格）。
         早先那句「（天禽所带中宫之干 · 亦天盘）」长括注会把整行挤到折行，
         标签下方的「天禽飞携」小标注也去掉了（用户要求）—— 地宫干与天盘干同列可比，够清楚。 */
      if (p.mid) rows.push(['寄宫干', Q.STEM[p.mid] + '（' + Q.STEM_WX[p.mid] + '）' + csSuffix(p.mid, 'mid')]);
    }
    rows.push(['地盘干', Q.STEM[p.earth] + '（' + Q.STEM_WX[p.earth] + '）' + csSuffix(p.earth, 'earth')]);
    var marks = [];
    if (p.kong) marks.push('空亡');
    if (p.ma) marks.push('驿马');
    rows.push(['神煞', marks.length ? marks.join(' · ') : '—']);
    /* 星曜：一颗一格（名字一行、方位角一行），一行排两三个 —— 星多也齐整，
       不像原来那样"名字＋度数＋（地平线下）"糊成一大团。地平线下的整格压暗并缀「下」。 */
    var sl = state.starMap && state.starMap.byPal[pal];
    var starBlock = '';
    if (sl && sl.length) {
      starBlock = '<div class="row slrow"><span class="k">星曜</span><span class="v"><span class="slist">'
        + sl.map(function (x) {
          return '<b class="sl-i qm-star-' + x.cls + (x.up ? '' : ' down') + '">'
            + '<i>' + esc(x.name) + '</i><em>' + x.az.toFixed(0) + '°' + (x.up ? '' : ' 下') + '</em></b>';
        }).join('') + '</span></span></div>';
    }
    var html = '<div class="bar"></div>' +
      '<h2>' + Q.PAL_NAME[pal] + '<b>' + pal + '</b>' + (pal === 5 ? '' : '宫') + '</h2>' +
      '<div class="sub">' + (pal === 5
        ? (flyMode() ? '飞盘九宫全占，中宫是实宫' : '天禽本宫，寄于坤二')
        : Q.PAL_DIR[pal] + '方 · ' + Q.PAL_WX[pal] + '行') + '</div>' +
      '<div class="card" style="margin:0 0 12px">' +
      rows.map(rowHTML).join('') + starBlock + '</div>';
    if (kys.length) html += '<div class="card" style="margin:0 0 12px"><h3>十干克应</h3>' +
      kys.map(function (k) {
        return '<div class="ky-block">' +
          '<div class="ky"><span class="tag2">' + (k.via === 'mid' ? '天禽寄干' : '天盘干') + '</span>' +
          '<i class="stems">' + esc(k.stems || '') + '</i><b class="' + k.level + '">' + esc(k.name) + '</b></div>' +
          '<div class="ky-j">' + esc(k.desc) + '</div></div>';
      }).join('') +
      (kys.length > 1 ? '<div class="ky-note">禽芮同落一宫，天盘两干（天芮之干 · 天禽寄干）各与地盘干成一格。</div>' : '') +
      '</div>';
    if (vigor.length) {
      /* 按固定次序摆：星·内 · 星·外 · 门·内 · 门·外 · 宫·外（宫对月令）。
         状态单独一列（旺/相/休/囚/死/废），说明里写清"哪两个五行、什么关系"。 */
      var order = P.VIGOR_TAGS || [];
      vigor = vigor.slice().sort(function (a, b) {
        return order.indexOf(a.tag) - order.indexOf(b.tag);
      });
      html += '<div class="card" style="margin:0 0 12px"><h3>旺衰</h3><ul class="plist vlist">' +
        vigor.map(function (x) {
          return '<li><span class="tag2">' + esc(x.tag || '') + '</span>' +
            '<span class="vst v-' + esc(x.name) + '">' + esc(x.name) + '</span>' +
            '<span class="ds">' + esc(x.desc) + '</span></li>';
        }).join('') + '</ul>' +
        '<div class="vgnote">' + esc(P.VIGOR_NOTE || '') + '</div></div>';
    }
    if (pats.length) html += '<div class="card" style="margin:0"><h3>此宫格局</h3><ul class="plist">' + patternListHTML(pats) + '</ul></div>';
    openSheet(html);
  }
