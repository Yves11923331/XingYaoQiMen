  /* ---------------- 口径（六神 / 地支） ---------------- */
  /* 偏好只存在 settings.cxMode（'six' | 'zhi'，缺省 six）。
     **设置页里一个控件都不加**（用户 2026-11-13 硬约束）：它纯粹是存储，
     唯一入口是**起课页分段行右首那枚小勾选**：`#cxMode`（label）＋ `#cxZhi`（真 checkbox）。
     课页弹层 / 盘面同显 / 导出图 / 设置页**都不许**出现切换入口（用户 2026-11-13 定）。 */
  /* 口径偏好回读：store.js 的 DEFAULTS 里没有 cxMode（那是串星页自己的键），
     而读档只搬 DEFAULTS 里有的键 —— 所以这里从存档里自己捞一次，缺省六神。
     两路都试：localStorage，以及壳子给的 lsGet（file:// 下 localStorage 可能被锁）。 */
  function cxModeRestore() {
    /* 旧存档里第二口径叫 'star'（九星）：九星译法已被地支接替，读回来一律按地支 */
    if (S.settings.cxMode === 'star') S.settings.cxMode = 'zhi';
    if (S.settings.cxMode === 'zhi' || S.settings.cxMode === 'six') return;
    var raw = null;
    try { if (window.localStorage) raw = localStorage.getItem('xymq.set.v1'); } catch (e) {}
    if (!raw) { try { if (window.Xyqimen && Xyqimen.lsGet) raw = Xyqimen.lsGet('xymq.set.v1'); } catch (e) {} }
    try {
      var s = raw ? JSON.parse(raw) : null;
      if (s && s.cxMode === 'star') s.cxMode = 'zhi';
      if (s && (s.cxMode === 'zhi' || s.cxMode === 'six')) S.settings.cxMode = s.cxMode;
    } catch (e) {}
  }
  cxModeRestore();

  /* 'star' 是旧九星存档值：兼容读成地支（引擎只认 six / zhi） */
  function cxModeOf(m) { return (m === 'zhi' || m === 'star') ? 'zhi' : 'six'; }
  function cxMode() { return cxModeOf(S.settings.cxMode); }
  function cxModeName(m) { return cxModeOf(m) === 'zhi' ? '地支' : '六神'; }
  /* 档位：时间（默认）/ 数字 / 随机 三档（用户 2026-11-13 定稿）。
     切档**不静默带数过去** —— 数字格一直是用户自己填的那四个值；随机档每次起课现抽。 */
  var CX_TABS = ['time', 'nums', 'rand'];
  function cxTab() { return CX_TABS.indexOf(state.cxTab) >= 0 ? state.cxTab : 'time'; }
  function reduceMotion() {
    return !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  }
  function cxInputEl(i) { return $(CX_IN[i]); }
  function cxInputVals() {
    return CX_IN.map(function (id) { var el = $(id); return el ? String(el.value) : ''; });
  }

  /* 起课页的时刻来源：此刻 / 点大时刻选的（#cxPick）—— 与起盘页各选各的 */
  function cxParts() {
    if (state.cxTimeSrc === 'pick') {
      var v = ($('cxPick') || {}).value || '';
      var m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/.exec(v);
      if (m) return { y: Math.max(1900, Math.min(2100, +m[1])), m: +m[2], d: +m[3], h: +m[4], mi: +m[5] };
    }
    return nowParts();
  }
  function castAt(p) {
    var fo = flyOpts();
    fo.lateZi = S.settings.lateZi;
    fo.ju = S.settings.juMethod;
    return Q.cast(p.y, p.m, p.d, p.h, p.mi, fo);
  }
  /* 「这一刻」的那张盘：起课页的四数、课页抬头的四柱、导出图都从它来 */
  function cxChart() { return castAt(solarParts(cxParts())); }

  /* 课的统一形状（课页弹层 / 盘面同显 / 导出图三处共用一份，省得口径打架）：
       { mode, modeName, nums[4], stem, ganEl, from:'time'|'nums'|'rand',
         three:[{name, label, el, yy, qin, color, void}], zero } */
  function cxMakeLesson(r, from) {
    return {
      ok: true,
      mode: r.mode, modeName: cxModeName(r.mode),
      nums: r.nums.slice(), stem: r.stem, ganEl: r.ganEl,
      three: r.three.map(function (x) {
        return { name: x.name, label: x.label || x.name, el: x.el, yy: x.yy, qin: x.qin,
                 color: x.color, void: x.name === '空亡' };
      }),
      from: (from === 'time' || from === 'rand') ? from : 'nums',
      zero: r.nums.every(function (n) { return n === 0; })   /* 零课：三宫皆退一位 */
    };
  }
  /* 盘面同显 / 盘面页截图：按**盘面那一刻**算（读 chart.calendar，不另算时间）。
     只有时家盘能直译四数 —— 年/月/日家没有时干支、手动局没有农历月日、心盘根本没有
     calendar；阴盘暂时维持关闭（用户 2026-11-13 未解禁）。算不出来就返回 null，界面自会隐藏。 */
  /* 盘面同显（中宫）里的课 —— **随机取数，不跟盘面时刻走**（用户 2026-11-13 定案）。
     阴盘 2026-11-13 23:1x 用户追加：也显（角标/课与排法无关）。
     熵源就是已有的 CX.RNG（web/js/rng.js：crypto.getRandomValues + 无偏拒绝采样），
     不另造随机。每起一盘抽一次并存进 state，同一盘内反复重排（切主题、改字号、
     renderPan 重画）都拿同一组，不会闪；换一盘（下一时辰 / 重新起局）才重抽。
     两套域各抽一组（六神 1–6 / 地支 1–12），切译法不必重抽。
     阴盘 / 心盘 / 四层照旧不显（它们连四数都给不出，别硬凑）。 */
  function boardLesson(c) {
    /* 2026-11-13 用户：阴盘也显（角标/课与排法无关）；心盘与四层仍不显（给不出四数）。 */
    if (!c || c.xinpan || c.layer) return null;
    var src = panLessonSrc();
    if (src === 'off') return null;
    var mode = cxMode();
    /* 时间档：按**盘面那一刻**直译四数（与起课页「时间」档同一函数）；
       年 / 月 / 日家、手动局给不出农历月日 → castFromChart 失败 → 不显。 */
    if (src === 'time') {
      var rt = CX.castFromChart(c, mode);
      return rt.ok ? cxMakeLesson(rt, 'time') : null;
    }
    /* 随机档：不跟盘面时刻走，每盘抽一次、盘内稳定（2026-11-13 定案）。 */
    if (state.cxBoardRef !== c || !state.cxBoardNums) {
      state.cxBoardRef = c;
      state.cxBoardNums = {
        six: CX.randomNums('six'),
        zhi: CX.randomNums('zhi')
      };
    }
    var nums = state.cxBoardNums[mode] || state.cxBoardNums.six;
    var r = CX.castByNumbers(nums, mode);
    return r.ok ? cxMakeLesson(r, 'rand') : null;
  }

  /* 数字档：**不预览结果**（用户 2026-11-13：「数字下面 不要写结果」）。
     这里只做一件事 —— 逐格验 1–2 位数字，非法的框染红，底部一行把话说全。
     不在格子下面写占位字，也不偷偷改用户填的字。 */
  function paintCxNums() {
    var bad = [], empty = 0;
    for (var i = 0; i < 4; i++) {
      var el = cxInputEl(i);
      if (!el) continue;
      var v = String(el.value).trim();
      var good = CX_FIELD_RE.test(v);
      if (!v) empty++;
      if (!good && v) bad.push(CX_LB[i]);
      var box = el.parentNode;
      if (box) box.classList.toggle('bad', !good && !!v);
    }
    var err = $('cxNumErr');
    if (err) {
      err.textContent = bad.length
        ? (bad.join(' / ') + ' 要填 1–2 位数字（0 也认，两位数 10–99 按循环算）')
        : '';
    }
    return { bad: bad.length > 0, empty: empty === 4 };
  }
  /* 时间档：四数只读（**只有数**） */
  function paintCxTime() {
    var box = $('cxTimeNums'); if (!box) return;
    var cells = box.children, r = state.cxTimeNums;
    for (var i = 0; i < 4; i++) {
      var b = cells[i].querySelector('b');
      if (b) b.textContent = (r && r.ok) ? String(r.nums[i]) : '—';
    }
  }
  /* 随机档：只回显**上一次起课抽到的四数**（还没抽就是「—」） */
  function paintCxRand() {
    var box = $('cxRandNums'); if (!box) return;
    var nums = state.cxRandNums;
    for (var i = 0; i < 4; i++) {
      var b = box.children[i].querySelector('b');
      if (b) b.textContent = (nums && nums[i] != null) ? String(nums[i]) : '—';
    }
    if (box.classList) box.classList.toggle('is-rand', !nums);
  }

  /* ---------------- 口径勾选（六神 / 地支） ----------------
     ★ 2026-11-13 用户定稿：**不要那枚 46×48 的大方章**，换成小的"可勾选"控件：
       视觉 18px 方框 + 两个字（六神 ☐ 地支），整枚 label 40px 高当触控区。
       走真 `input[type=checkbox]`（读屏最稳），aria 由原生语义 + aria-label 承担。
     切换**只放在起课页这一处**：课页 / 盘面同显 / 导出图 / 设置页四处都不许有入口。
     换译法不重新起课：四数照旧，只按同样的四数在新表里再读一遍（六亲随表重算）。 */
  function syncCxMode() {
    var zhi = cxMode() === 'zhi';
    var cb = $('cxZhi'), lab = $('cxMode');
    if (cb) { cb.checked = zhi; cb.setAttribute('aria-checked', zhi ? 'true' : 'false'); }
    if (lab) lab.classList.toggle('zhi', zhi);
    /* 地支态那三个数的域变了（六神 1–6 / 地支 1–12，末位恒 1–10），占位提示跟着走 */
    for (var i = 0; i < 3; i++) {
      var el = cxInputEl(i);
      if (el) el.placeholder = zhi ? '1–12' : '1–6';
    }
    var g4 = cxInputEl(3);
    if (g4) g4.placeholder = '1–10';
  }
  function syncCxSrc() {
    var bar = $('segCxSrc'); if (!bar) return;
    var tab = cxTab();
    Array.prototype.forEach.call(bar.children, function (b) {
      b.classList.toggle('on', b.dataset.src === tab);
    });
    /* 与起盘页同一套口径：选过时刻后，「时间」那格变成「返回时」——
       状态与回到此刻的入口合成一处（点了就把时间重置为当前时刻）。
       只在时间档上改字：在数字 / 随机档时它仍是「时间」，点它是切档，不是重置。 */
    var tb = bar.querySelector('button[data-src="time"]');
    if (tb) {
      var back = state.cxTimeSrc === 'pick' && tab === 'time';
      var label = back ? '返回时' : '时间';
      if (tb.textContent !== label) tb.textContent = label;
      tb.setAttribute('aria-label', back ? '返回当前时刻' : '按所选时刻起课');
    }
    ['time', 'nums', 'rand'].forEach(function (k) {
      var pn = $('cxPanel' + k.charAt(0).toUpperCase() + k.slice(1));
      if (pn) pn.classList.toggle('on', tab === k);
    });
  }
  function setCxSrc(src) {
    var tab = CX_TABS.indexOf(src) >= 0 ? src : 'time';
    if (tab === cxTab()) return;
    state.cxTab = tab;
    state.cxBuilt = false;          /* 换档 = 换口径来源，课页里的课作废，点「起课」再算 */
    closeCxPop();
    syncCxSrc();
    renderCx();
  }
  function setCxMode(m) {
    m = cxModeOf(m);
    if (m === cxMode()) return;
    S.settings.cxMode = m;
    S.saveSettings();
    var card = document.querySelector('.cxpop-card');
    function applyAll() {
      /* 课页里若已有一课：**用同一组四数**在新表里重读一遍 ——
         四数与天干一个不动；三宫名换表；六亲按新表五行重算（必然跟着变，这才是对的） */
      var L = state.cxLesson;
      if (state.cxBuilt && L) {
        var r = CX.castByNumbers(L.nums, cxMode());
        if (r.ok) { state.cxLesson = cxMakeLesson(r, L.from); renderCxPop(); }
      }
      syncCxMode();
      paintCxNums();
      /* 盘面页开着「盘面同显」时，那段迷你课也跟着换名字（不重排，只重绘） */
      if (state.chart && panLessonOn()) renderMiniLesson(state.chart);
    }
    if (reduceMotion()) { applyAll(); return; }
    /* 课页开着就做一次原位交叉淡变（页面三档不显示结果，没什么可淡的） */
    if (card) card.classList.add('xfade');
    setTimeout(function () {
      applyAll();
      if (card) card.classList.remove('xfade');
    }, 150);
  }

  /* ---------------- 起课页 ---------------- */
  function renderCx() {
    if (state.cxTimeSrc !== 'pick') state.cxTimeSrc = 'now';
    var p = cxParts(), c;
    try { c = cxChart(); } catch (e) { return; }
    state.cxTimeChart = c;
    var g = c.calendar.ganzhi;
    $('cxTime').textContent = fmtParts(solarParts(p));
    $('cxPillars').textContent = g.year + ' ' + g.month + ' ' + g.day + ' ' + g.hour;
    /* 串星课只要农历与时辰 —— 「阴遁八局」是奇门排盘的口径，串星用不上（2026-11-23 用户：
       这是古早逻辑残留，别再往串星页塞局）。 */
    $('cxSub').textContent = '农历' + c.calendar.lunarText
      + ' · ' + g.hour + '时' + tsTag(p);
    /* 透明感应层：#cxPick 的值始终跟着当前时刻，点开选择器就停在它上面 */
    $('cxPick').value = p.y + '-' + pad(p.m) + '-' + pad(p.d) + 'T' + pad(p.h) + ':' + pad(p.mi);
    state.cxTimeNums = CX.numsFromChart(c);
    syncCxSrc();
    syncCxMode();
    paintCxTime();
    paintCxNums();
    paintCxRand();
  }

  /* 三宫 + 天干那七格的 HTML（课页弹层与「盘面同显」共用一份，省得两处口径打架）
     只有三宫名跟五行上色；天干（主体）与六亲不着色 —— 用户定的规矩。
     空亡另挂 .void（次级灰、**不加任何线**），与其余五神分开。 */
  function xcellHTML(lb, nm, sub, color, extra) {
    return '<div class="xcell ' + (extra || '') + (color ? '' : ' plain') + '"'
      + (color ? ' style="--tint:' + color + '"' : '') + '>'
      + (lb ? '<span class="lb">' + lb + '</span>' : '') + '<span class="nm">' + nm + '</span>'
      + (sub ? '<span class="sub">' + sub + '</span>' : '') + '</div>';
  }
  function cxCellsHTML(L) {
    var cls = 'xkbody xgrid';
    if (!L) return { html: '', cls: cls };
    var r1 = L.three.map(function (s) {
      /* 主题色优先（--el-*）；空亡不给颜色 —— 它固定走 .void 的 --ink-3 灰、无线 */
      var tint = s.void ? '' : wxColor(s.el, s.color);
      return xcellHTML('', s.label || s.name || '—', '', tint, s.void ? 'void' : '');
    }).join('') + xcellHTML('', L.stem || '—', '', '');
    var r2 = L.three.map(function (s) {
      return xcellHTML('', s.qin || '—', '', '', 'qin');
    }).join('');
    return { html: r1 + r2, cls: cls };
  }

  /* 排法 ·「盘面同显串星课」：开着就在盘上方摆一段迷你课，九宫盘被挤下去（fitPan 会自己缩）
     ⚠ 心盘与年/月/日家不显（见 boardLesson）。 */
  function renderMiniLesson(c) {
    var box = $('xkMini'); if (!box) return;
    /* 中宫那门课＝**随机取数**（boardLesson；不跟盘面时刻走），每盘抽一次、盘内稳定。 */
    var L = (c && panLessonOn()) ? boardLesson(c) : null;
    var on = !!L;
    box.style.display = on ? '' : 'none';
    /* ★ 2026-11-13 用户定稿：**课放进中宫，其余一切照旧**。
       抬头带（四柱 / 元信息）、盘的尺寸与位置都不因同显而变 —— 所以这里
       不再给 .info 挂 has-lesson、不钉 --band-h、也不吃 lessonTop 偏移。 */
    var vw = document.getElementById('view-chart');
    if (vw) vw.classList.toggle('lesson-on', on);
    if (!on) { box.style.height = ''; box.style.marginTop = ''; return; }
    /* 课块搬进 .qm-text-pan：那是 position:relative 的盘容器，绝对定位后不占宫位
       （见 app.css「课放进中宫」段）。盘重排只换各宫 innerHTML，所以搬一次就一直有效。 */
    var pan = $('qm_text_pan');
    if (pan && box.parentNode !== pan) pan.appendChild(box);
    box.style.height = '';
    box.style.marginTop = '';
    var o = cxCellsHTML(L);
    var g = $('xkMiniGrid');
    g.className = o.cls;
    g.innerHTML = o.html;
  }

  /* 串星课 · 读法（弹层）：正文改用 web/js/cxhelp.js 的原文再加工稿（window.CxHelp），
     本函数只管接线 + 在地支态顶部插一行口径提示 —— **正文一个字都不改**。
     （用户 2026-11-13 追加：读法定为「方案 A 素纸分节卡」并去掉「掌诀」一节，
       那两处都在 cxhelp.js 里改，这里不用动。） */
  function openXkHelp() {
    var H = window.CxHelp;
    var body = (H && H.html) ? H.html : '';
    if (!body) { toast('读法没加载（js/cxhelp.js）'); return; }
    /* 外壳由这里自己拼（不用 CxHelp.sheet()）：地支态要在正文**之前**插一行口径提示，
       而往 cxhelp 的成品字符串里塞锚点是易碎做法 —— 它改内部结构就断。
       提示行用 app.css 里自己的类 .cxhnote（类名在自己的语料里，不依赖 cxhelp 的样式表）。 */
    var note = (cxMode() === 'zhi')
      ? '<p class="cxhnote"><b>地支口径</b>：同一组四数、同一段连根，三宫改读十二地支 —— '
        + '1 子 · 2 丑 · 3 寅 · 4 卯 · 5 辰 · 6 巳 · 7 午 · 8 未 · 9 申 · 10 酉 · 11 戌 · 12 亥，'
        + '起始位算 1（1 到子，2 到丑），到 12 回 1。下面正文仍是原文的六神口径，'
        + '把神名换成地支、五行按地支读即可。</p>'
      : '';
    openSheet('<div class="bar"></div><h2>串星<b>课 · 读法</b></h2>'
      + '<div class="sub">起课 · 天干论 · 六亲 · 实例 · 类象</div>'
      + note + body
      + '<button class="btn" style="width:100%;margin-top:12px" id="btnXkHelpOk">知道了</button>');
    /* 空值保护：万一弹层内容没落地（CxHelp 未就绪等），别让这里抛 null.addEventListener */
    var ok = $('btnXkHelpOk');
    if (ok) ok.addEventListener('click', closeSheet);
  }

  /* 时间档那粒 ⓘ：四个数是**直译**来的，不另立数法（口径表 §5）。 */
  function openCxNumsHelp() {
    openSheet('<div class="bar"></div><h2>四数<b>从哪来</b></h2>'
      + '<div class="sub">农历月 · 农历日 · 时辰序 · 时干序</div>'
      + '<p class="docp"><b>天宫数</b>＝农历月号　<b>地宫数</b>＝农历日号　'
      + '<b>人宫数</b>＝时辰序（子＝1）　<b>天干数</b>＝时干序（甲＝1 … 癸＝10）。</p>'
      + '<p class="docp">这四个数是从<b>这一刻的农历与时干支直译</b>来的，不另立一套时间数法：'
      + '换时刻，四数跟着换；闰月照月号读（闰六月就是 6）。</p>'
      + '<p class="docp">想自己改数，切到<b>数字</b>档 —— 数字档的四格与这里互不干扰，'
      + '不会把这里的数偷偷带过去；懒得填就切<b>随机</b>档，点「起课」那一刻现抽四个数、'
      + '弹层「重排」再抽一组（抽的是<b>四数</b>、不抽时刻）。</p>'
      + '<p class="docp">抽数的域跟着口径走 —— <b>六神</b>：前三数 1–6；'
      + '<b>地支</b>：前三数 1–12（十二支都抽得到）；末位天干两套都是 1–10。</p>'
      + '<p class="docp" style="color:var(--ink-3)">四数只决定三宫与天干：'
      + '三宫按<b>连根数起</b>（数到哪一宫，下一数从那宫重新起 1），第四数定天干，六亲再按五行生克落。</p>'
      + '<button class="btn" style="width:100%;margin-top:12px" id="btnCxNumsHelpOk">知道了</button>');
    $('btnCxNumsHelpOk').addEventListener('click', closeSheet);
  }

  /* 「起课」：按当前档位取四数 → CX 出一课 → 记进 state → 开课页弹层。
     · 时间档：读这一刻的 calendar（CX.castFromChart）
     · 数字档：读四格（CX.castByNumbers，逐格数组）
     · 随机档：这一刻现抽四数（CX.randomNums，域随口径），记进 state.cxRandNums 回显 */
  function castLesson(openPop) {
    var mode = cxMode(), r = null, from = cxTab(), c = null;
    if (from === 'nums') {
      r = CX.castByNumbers(cxInputVals(), mode);
      if (!r.ok) { toast(r.err); focusBadCxField(); return; }
    } else {
      try { c = cxChart(); } catch (e) {
        if (from === 'rand') { toast('起课失败：' + e.message); return; }
      }
      if (c) state.cxTimeChart = c;
      if (from === 'rand') {
        state.cxRandNums = CX.randomNums(mode);
        r = CX.castByNumbers(state.cxRandNums, mode);
      } else {
        if (!c) { toast('这一刻起不出课'); return; }
        r = CX.castFromChart(c, mode);
      }
      if (!r.ok) { toast(r.err); return; }
    }
    state.cxLesson = cxMakeLesson(r, from);
    state.cxBuilt = true;
    syncCxMode();
    paintCxNums();
    paintCxTime();
    paintCxRand();
    if (openPop !== false) openCxPop();
  }
  /* 起课失败时把光标落到第一个不合法的格子上（只指路，不改用户填的字） */
  function focusBadCxField() {
    for (var i = 0; i < 4; i++) {
      var el = cxInputEl(i);
      if (el && !CX_FIELD_RE.test(String(el.value).trim())) {
        try { el.focus(); } catch (e) {}
        return CX_LB[i];
      }
    }
    return '';
  }
  /* 「重排」（课页弹层里那颗，保持打开）：
     随机档 → 再抽一组；数字档 → 同一组数重起（要换数请改格）；时间档 → 按当前时刻重算 */
  function recastLesson() {
    var tab = cxTab();
    castLesson(false);
    renderCxPop();
    toast(tab === 'rand' ? '已再抽一组四数' : (tab === 'nums' ? '已按这四数重起' : '已按当前时刻重起'));
  }

  /* ---------------- 串星课弹层 ----------------
     用户：起课后**留在这一页**，用弹层展示课页，并给「返回 / 截图 / 重排」。 */
  function cxNumText(L) {
    /* 全是 1 位数就挨着写（数字档 1527）；有两位数就空开（10 5 4 8），免得看串 */
    var two = L.nums.some(function (n) { return n >= 10; });
    return L.nums.join(two ? ' ' : '');
  }
  function cxSubText(L) {
    if (!L) return '—';
    var head = L.modeName + ' · ';
    if (L.from === 'nums') {
      return head + '数字 ' + cxNumText(L) + ' · 天干 ' + L.stem
        + (L.zero ? ' · 零课：三宫皆退一位' : '');
    }
    if (L.from === 'rand') {
      return head + '随机 ' + L.nums.join(' ') + ' · 天干 ' + L.stem
        + (L.zero ? ' · 零课：三宫皆退一位' : '');
    }
    return head + '时间 ' + fmtParts(solarParts(cxParts())) + ' · 四数 ' + L.nums.join(' ')
      + ' · 天干 ' + L.stem + (L.zero ? ' · 零课：三宫皆退一位' : '');
  }
  function renderCxPop() {
    var L = state.cxLesson; if (!L) return;
    var o = cxCellsHTML(L);
    var g = $('cxPopGrid');
    g.className = o.cls;
    g.innerHTML = o.html || '<div class="cxempty">这一刻起不出课</div>';
    $('cxPopSub').textContent = cxSubText(L);
    syncCxMode();
  }
  function cxPopOpen() {
    var p = $('cxPop');
    return !!(p && p.classList.contains('on'));
  }
  function openCxPop() {
    if (!state.cxLesson) return;
    renderCxPop();
    $('cxPop').classList.add('on');
    $('cxPopMask').classList.add('on');
    pushModal($('cxPop'));
  }
  function closeCxPop() {
    var p = $('cxPop'), m = $('cxPopMask');
    if (p) p.classList.remove('on');
    if (m) m.classList.remove('on');
    if (p) popModal(p);
  }
  /* 串星课弹层里的「截图」：同一份课数据交给 Snapshot，走 renderLesson（横 1000×667） */
  function shotCxLesson() {
    var L = state.cxLesson, c = state.cxTimeChart;
    if (!state.cxBuilt || !L) { toast('先点「起课」生成串星课'); return; }
    if (!c) { try { c = state.cxTimeChart = cxChart(); } catch (e) { c = null; } }
    toast('正在生成…');
    Snap.shot(c, state.analysis, state.starMap, toast, state.face,
      { rendImage: S.settings.rendImageLesson, opacity: S.settings.opacity, lesson: L });
  }


  /* ---------------------------------------------------------------- 视图 */
  /* 底栏三项的先后顺序，页面切换的滑动方向照它算（盘面页不占底栏，单独算） */
  var VIEW_ORDER = { home: 0, chuanxing: 1, set: 2 };

  /* 滚动位置记忆（2026-11-10）：页面之间来回切、设置分类之间来回切，
     都停在原来的位置，不再一律弹回顶部。盘面页仍是每次归零（要重新量盘）。 */
  var viewScroll = { home: 0, chuanxing: 0, set: 0, chart: 0 };
  var setTabScroll = { look: 0, rule: 0, star: 0, plugin: 0, data: 0 };
  function currentSetTab() {
    var t = S.settings.setTab;
    return setTabScroll.hasOwnProperty(t) ? t : 'look';
  }

  /* 底栏滑块：位置与尺寸**全取当前按钮的实测盒子**，写进 CSS 变量。
     2026-11-10 用户截图指第三格偏右：旧算法用「(内容宽-16)/3 × 序号」，
     像素取整、padding、字体加载后的细微宽度变化都会累积，越靠右越明显。
     offsetLeft / offsetTop 相对 #tabbar（它是 position:relative），正是滑块要的坐标。 */
  var tabSyncRaf = 0;
  function syncTabBar(animate) {
    var bar = $('tabbar');
    if (!bar) return;
    /* 盘面页把底栏整条藏了（display:none）：这时量不到盒子，直接退出。
       等退出盘面页时 setView 会再同步一次，不必在这里逐帧重试。 */
    if (!bar.offsetWidth) return;
    var btn = bar.querySelector('button.on');
    if (!btn) return;
    /* 按钮尚未排版：等一帧再试，别把 0 写进去 */
    if (!btn.offsetWidth) {
      cancelAnimationFrame(tabSyncRaf);
      tabSyncRaf = requestAnimationFrame(function () { syncTabBar(false); });
      return;
    }
    bar.style.setProperty('--tab-x', btn.offsetLeft + 'px');
    bar.style.setProperty('--tab-y', btn.offsetTop + 'px');
    bar.style.setProperty('--tab-w', btn.offsetWidth + 'px');
    bar.style.setProperty('--tab-h', btn.offsetHeight + 'px');
    if (animate === false) {
      /* 首帧落位 / 转屏 / 从盘面页回来：瞬时对齐，别横着飞一段 */
      bar.classList.add('tab-noanim');
      cancelAnimationFrame(tabSyncRaf);
      tabSyncRaf = requestAnimationFrame(function () {
        tabSyncRaf = requestAnimationFrame(function () { bar.classList.remove('tab-noanim'); });
      });
    }
  }

  function setView(v) {
    var prev = state.view;
    state.view = v;
    /* 方向：进盘面页算「往前」，从盘面页退回算「往后」，其余按底栏顺序比大小。
       同一页重复调用（初始化、渲染后重入）不带方向，避免无谓地闪一下。 */
    var dir = 0;
    if (v === 'chart') dir = 1;
    else if (prev === 'chart') dir = -1;
    else if (prev && prev !== v && VIEW_ORDER[prev] != null && VIEW_ORDER[v] != null) {
      dir = VIEW_ORDER[v] > VIEW_ORDER[prev] ? 1 : -1;
    }
    /* 「减少动态效果」开着时不做托板、不播动画：否则旧页会盖在新页上停 220ms */
    var reduceMotion = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    var prevEl = (prev && prev !== v) ? $('view-' + prev) : null;
    /* 托板要按"用户离开时看到的那个视口"对齐：先量 #scroll 的视口位置、高度和滚动量，
       再让 setView 末尾把 scrollTop 归零（否则新页会带着旧滚动位置进场）。 */
    var scrollEl = $('scroll');
    var scrollTop = scrollEl ? (scrollEl.scrollTop || 0) : 0;
    var scrollRect = scrollEl ? scrollEl.getBoundingClientRect() : null;
    /* 离开当前页之前先记下它的位置（设置页按"当前分类"分开记） */
    if (prev && prev !== v && prev !== 'chart') {
      if (prev === 'set') setTabScroll[currentSetTab()] = scrollTop;
      else viewScroll[prev] = scrollTop;
    }
    ['home', 'chart', 'set', 'chuanxing'].forEach(function (x) {
      var el = $('view-' + x);
      if (!el) return;
      clearTimeout(el._vAnimTimer);
      clearTimeout(el._vLeaveTimer);
      el.classList.remove('v-in-f', 'v-in-b', 'leaving');
      el.style.top = '';
      el.style.height = '';
      el.classList.toggle('on', x === v);
      if (x !== v || !dir || reduceMotion) return;
      /* 连续快速切换时同一个元素会重复命中：先强制一次样式重算，动画才会重新播 */
      void el.offsetWidth;
      el.classList.add(dir > 0 ? 'v-in-f' : 'v-in-b');
      el._vAnimTimer = setTimeout(function () {
        el.classList.remove('v-in-f', 'v-in-b');   /* 收干净，别让 filter/transform 留在页面上 */
      }, 480);
    });
    /* 旧页托住淡出：fixed 的临时层，不进文档流 —— 新页的版面与 fitPan 的量算都不受影响。
       top / height 照 #scroll 的视口写：主页与盘面页都靠 height:100% 做垂直布局，
       少了高度就会在淡出的 180ms 里整体上跳。 */
    if (prevEl && dir && !reduceMotion && scrollRect) {
      prevEl.classList.add('leaving');
      prevEl.style.top = Math.round(scrollRect.top - scrollTop) + 'px';
      prevEl.style.height = Math.round(scrollEl.clientHeight) + 'px';
      prevEl._vLeaveTimer = setTimeout(function () {
        prevEl.classList.remove('leaving');
        prevEl.style.top = '';
        prevEl.style.height = '';
      }, 230);   /* 比 180ms 的淡出略长一点，收尾不抢拍 */
    }
    var tabbar = $('tabbar');
    var activeTab = (v === 'chart') ? 'home' : v;
    Array.prototype.forEach.call(tabbar.children, function (b) {
      b.classList.toggle('on', b.dataset.view === activeTab);
    });
    var full = (v === 'chart');
    /* 顶栏按页给键：切盘（‹ ›）只在盘面页有 —— 主页/设置页上它们没有意义，
       还会把 ◐ 从右边挤开。h1 是 flex:1，隐掉之后剩下的键自然贴右侧边。 */
    $('btnBack').style.display = full ? '' : 'none';
    $('btnShot').style.display = full ? '' : 'none';
    $('btnPrev').style.display = full ? '' : 'none';
    $('btnNext').style.display = full ? '' : 'none';
    /* 设置页最右上让给「关于」：点一下弹说明。主题在「外观」里本来就有四格色板，
       不必再占顶栏一格 —— 所以 ◐ 只在非设置页出现。 */
    $('btnAbout').style.display = (v === 'set') ? '' : 'none';
    $('btnTheme').style.display = (v === 'set') ? 'none' : '';
    /* 盘面页把底栏整条收掉：那 56px 全给盘面。回去用左上角 ←。 */
    $('tabbar').style.display = full ? 'none' : '';
    /* 滑块定位要在底栏重新显示之后做：display:none 时量不到盒子。
       从盘面页回来（上一页是 chart）不做滑动动画，直接落位。 */
    syncTabBar(prev !== 'chart');
    if (!full) {
      var tb = $('tbTitle');
      tb.innerHTML = '星曜<b>奇门</b>';
      tb.classList.remove('tappable');
      tb.onclick = null;
    }
    if (v === 'home') renderHome();
    if (v === 'chuanxing') renderCx();
    else closeCxPop();                    /* 离开串星页就把课页弹层一起收掉，别带状态回来 */
    /* 进盘面页量一次：在设置里改了「盘面同显串星课」这类会影响盘高的开关时，
       recastQuiet() 那次 renderChart 是在**隐藏状态**下跑的（fitPan 会早退、量不到），
       所以这里等一帧再自适应一次 —— 盘的位置/大小永远跟当前版面一致。 */
    if (v === 'chart') requestAnimationFrame(fitPan);
    if (!full) {
      var dp = $('qdrop'), bm = $('btnMore');
      if (dp) dp.classList.remove('on');
      if (bm) bm.classList.remove('open');
    }
    /* 回到这一页上次的位置（盘面页例外：每次归零后重排） */
    if (scrollEl) {
      if (v === 'chart') scrollEl.scrollTop = 0;
      else if (v === 'set') scrollEl.scrollTop = setTabScroll[currentSetTab()] || 0;
      else scrollEl.scrollTop = viewScroll[v] || 0;
    }
  }

  /* --------------------------------------------------------- 开源声明（2026-11-13） */
  /* 用户：「有没有一些内容，其实不需要声明，因为就算让你重新写，写出来的也是那么一个东西。」
     于是按「要不要声明」分成两档（判定说明见 web/licenses/THIRD-PARTY.md）：
       ① **必须声明**：字体 QM Serif（Noto Serif CJK SC 子集）· SIL OFL 1.1
          —— 我们分发的是字体文件本身，OFL 要求随附许可证，给全文、可点开看；
       ② **数据与规则参照**：iztro · MIT ／ qimen-dunjia · MIT ／ bigfishmarquis-qimen · MIT
          —— 事实性数据（十干四化、客应歌诀）与规则口径对齐，没复制代码，
          只列名字与许可名，**不给全文**；
       另：cities.js / lunar.js 参照的是同作者的 mQimen，不算第三方。
     其余模块全自研。字体全文由 web/licenses/licenses.js 内联成 window.LICENSES.ofl
     （file:// 下 fetch 读 .txt 会被部分 WebView 拒）。 */
  function licText(key) {
    var L = window.LICENSES;
    return (L && L[key]) || '';
  }
  /** 二级弹层：把 window.LICENSES[key] 的全文铺出来（纯文本、可滚动） */
  function openLicense(key) {
    var txt = licText(key);
    var named = (window.LICENSES && window.LICENSES.title && window.LICENSES.title[key]) || key;
    if (!txt) { toast('许可全文没加载（web/licenses/licenses.js）'); return; }
    openSheet('<div class="bar"></div><h2>许可<b>全文</b></h2>'
      + '<div class="sub">' + esc(named) + '</div>'
      + '<div class="card" style="margin:0;padding:12px 13px">'
      + '<div style="white-space:pre-wrap;word-break:break-word;max-height:58vh;overflow:auto;'
      + 'font-size:11px;line-height:1.65;color:var(--ink-2);'
      + 'font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace">'
      + esc(txt) + '</div></div>'
      + '<button class="btn" style="width:100%;margin-top:12px" id="btnLicOk">知道了</button>');
    var ok = $('btnLicOk');
    if (ok) ok.addEventListener('click', closeSheet);
  }
  /* 关于里的「许可全文」小键：样式走 `#sheet .about-link`（app.css，2026-11-14 起）。
     ⚠ 按钮文字必须**恰好**是「许可全文」——门禁按 textContent.trim() 逐字比对；
     右侧的箭头用 ::after 画，不要写进标签里。 */
  function licBtn(key, label) {
    return '<button type="button" class="about-link" data-lic="' + key + '">'
      + (label || '许可全文') + '</button>';
  }

  /* -------------------------------------------------- 主页模式与控件同步 */
  /* 四柱标签：时家四柱全给；三层只给本层那一柱，其余留白 */
  function syncLayerHead() {
    var lb = $('plabel');
    if (!lb) return;
    /* ★ 跟着**盘**走，不是跟着当前选择走 —— 切了层级但还没重新起盘时，
       画面上摆着的是上一张盘，标签就必须跟那张盘一致，否则标签与盘对不上。 */
    var lay;
    /* 手动起局只认识时柱。⚠ 但**阴盘/心盘也是合成盘**（引擎里借 manual:true 渲染）——
       它们照样有完整的年月日时四柱，不能跟着塌成只剩「时」
       （2026-10-07：共存版默认阴盘，探针一眼就看到抬头只剩个「时」）。 */
    if (state.chart && state.chart.manual && state.chartSub !== 'yin' && state.chartSub !== 'xin') lay = 'manual';
    else if (state.chart && state.chart.layer) lay = state.chart.layer;
    else if (state.chart) lay = 'shi';
    else lay = state.layer;
    var names = ['年', '月', '日', '时'];
    var keep = { shi: [0,1,2,3], manual: [3], nian: [0], yue: [1], ri: [2] }[lay] || [0,1,2,3];
    lb.innerHTML = names.map(function (n, i) { return '<span>' + (keep.indexOf(i) >= 0 ? n : '') + '</span>'; }).join('');
  }
  /* ------------------------------------------- 日月年家起盘（2026-11-02 改成插件）
     用户判断这三层「理致有待考究」，原先藏在设置里、默认关。
     现在整件事交给插件：web/plugins/layers.js 带 `flags.layers` 能力标志，
     设置 → 插件 里打开「日月年家」= 允许四层；关掉 = 起盘页连那排切换都不出现，只留时家。
     宿主只认**能力标志**（Plugins.flagOn），不写死插件名 —— 以后别的插件也能借这个标志。 */
  function applyLayers() {
    var on = !!Plugins.flagOn('layers');
    var seg = $('segLayer'); if (seg) seg.style.display = on ? '' : 'none';
    if (!on && state.layer !== 'shi') state.layer = 'shi';   /* 关了就把层收回时家 */
    syncLayer();
    renderHome();
    /* 盘上正摆着一张三层盘的话，悄悄重排回时家（不切页、不动滚动） */
    if (!on && state.chart && state.chart.layer) recastQuiet();
  }

  function syncLayer() {
    Array.prototype.forEach.call($('segLayer').children, function (b) {
      b.classList.toggle('on', b.dataset.l === state.layer);
    });
    var isShi = state.layer === 'shi';
    /* ⚠ 面板只切 .on（opacity + visibility），**不碰 display**。
       这些面板在 .mpstage 里叠成同一格，display:none 会让它退出 grid、
       行高跟着塌，换层/换起局方式时页面就会上下蹭 —— 那正是用户看到的「撑开」。
       #segMode3 可以继续用 display 切换：它那一行的高度在 CSS 里钉死 54px。 */
    $('mp-layer').classList.toggle('on', !isShi);
    $('segMode3').style.display = isShi ? '' : 'none';
    if (isShi) {
      syncMode();
    } else {
      /* 四层：四种模式面板全部收掉（原来只藏了三种，心盘会残留在页面上） */
      ['mp-time', 'mp-manual', 'mp-random', 'mp-xin'].forEach(function (id) {
        var el = $(id); if (el) el.classList.remove('on');
      });
    }
    var note = {
      nian: '年家奇门：180 年一元（三元九运），1864 甲子年为上元起点，<b>统一阴遁</b>。局数 上元1 / 中元4 / 下元7。<br>年份按<b>立春</b>换年，时间从上面的「日期 + 时刻」换算。',
      yue: '月家奇门：60 甲子每 5 年一块，局＝(7＋块×3) mod 9，<b>统一阴遁</b>。月份用<b>节气月</b>（正月＝寅月），由上面的日期换算。',
      ri: '日家奇门：二至定阴阳（冬至后阳遁、夏至后阴遁），按 60 天周期取局。<br>日期由上面的「日期 + 时刻」换算；开了真太阳时按地方日界。'
    }[state.layer];
    if (note) $('layerNote').innerHTML = note;
    syncLayerHead();
  }

  function syncMode() {
    Array.prototype.forEach.call($('segMode3').children, function (b) {
      b.classList.toggle('on', b.dataset.m === state.mode);
    });
    /* 切到别的模式时，第一格要恢复成「此时刻」 */
    syncTimeSeg();
    var isShi = state.layer === 'shi';
    /* 同上：只切 .on，不切 display，容器高度才不跟着涨落 */
    ['time', 'manual', 'random', 'xin'].forEach(function (k) {
      var el = $('mp-' + k);
      if (el) el.classList.toggle('on', isShi && state.mode === k);
    });
    syncModeGate();
  }

  /* 参数面板右上角的小「?」：所有说明（含日/月/年家的换算）都收到这里。
     说明本体留在 DOM 里、用 .srconly 隐藏，点开时取 innerHTML 走底部弹层 ——
     弹层是 fixed，不占布局，所以说明再长也不会把任何样件撑开。 */
  var MODE_HELP = {
    time: '<b>此时刻</b>：以上方「日期 + 时刻」为准，按当前节气与四柱起盘。点大时刻可改时间。'
      + '<br>定局法（设置 → 定局）选「阴盘」时，这一档按道家阴盘的数字定局起（另出暗干）。',
    manual: '<b>自选局</b>：先选遁（阳遁 / 阴遁）、局数（一 ~ 九）与时干支，再按「起盘」；不取上方时刻。'
      + '<br>自选局是直接指定局数，定局法（拆补 / 置闰 / 阴盘）对它无效。'
  };
  function openModeHelp() {
    var layerName = { ri: '日家', yue: '月家', nian: '年家' }[state.layer];
    var title, body;
    if (layerName) {
      title = layerName + '<b>换算</b>';
      body = $('layerNote').innerHTML;
    } else {
      var key = state.mode || 'time';
      title = ({ time: '此时刻', manual: '自选局', random: '随机', xin: '心盘' }[key] || '起局') + '<b>说明</b>';
      var el = $('mp-' + key);
      var note = el && el.querySelector('.rnote');
      body = (note && note.innerHTML) || MODE_HELP[key] || '';
    }
    if (!body) body = '这一档没有额外参数，选好上方时刻后直接按「起盘」。';
    openSheet('<div class="bar"></div><h2>' + title + '</h2>'
      + '<p class="rnote" style="margin-top:10px;font-size:13px">' + body + '</p>');
  }
  /* 时刻相关控件没了「此刻 / 选时刻」分段，这里只需在起盘/切盘后把输入框的值对齐 */
  function syncNowPick() { setPickInput(standardParts()); }
  function syncManual() {
    Array.prototype.forEach.call($('segYinYang').children, function (b) {
      b.classList.toggle('on', +b.dataset.v === state.manual.polarity);
    });
    Array.prototype.forEach.call($('juGrid').children, function (b) {
      b.classList.toggle('on', +b.dataset.ju === state.manual.cycle);
    });
    $('selHour').value = state.manual.hourIdx;
  }
