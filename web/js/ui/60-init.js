  /* -------------------------------------------------------------- 初始化 */
  /* ------------------------------------------------------------ 初始化
     2026-10-21 拆分第 2 步：原先 init() 一个函数 743 行，四个页面的绑定全挤在一起。
     现在按页面拆成 initCommon / initHome / initCx / initPan / initSet / initFinish，
     init() 只按顺序调用 —— 改哪一页就只看对应的那个 initXxx()。 */

  /** 全局：主题 / 背景 / 时刻输入 / 顶栏公共键 / 底栏 */
  function initCommon() {
    applyTheme();
    applyBackground();
    renderSwatches();
    setPickInput(nowParts());

    /* 顶栏 */
    $('btnBack').addEventListener('click', function () { goBack(); });
    $('btnTheme').addEventListener('click', cycleTheme);
    $('btnAbout').addEventListener('click', function () {
      /* 2026-11-14 版式重做：题头（关于 / 星曜奇门 / 版本 chip + 定位语）→ 精度与边界（键值表）
         → 开源声明（一行 + 次级链接）→ 版权。**不再用卡片 + `.fhint` 小灰字**：
         四块等重、卡片里套小字，读起来像说明书。样式全部挂在 `#sheet .about-*`（app.css）。 */
      openSheet('<div class="bar"></div>'
        + '<div class="about">'
        + '<div class="about-head">'
        + '<div class="about-eyebrow">关于</div>'
        + '<h2 class="about-name">星曜<b>奇门</b></h2>'
        /* ★ 版本号：运行时读 window.XYQ_VER（js/version.js = 唯一真源），
           不再由打包脚本替换字符串 —— 预览、包内、CI 三处永远同一个数。
           2026-11-14 用户：不要做成一枚「印章」，纯文字就好。 */
        + '<div class="sub">版本 ' + ((window.XYQ_VER && XYQ_VER.version) || '开发预览') + '</div>'
        + '</div>'
        + '<section class="about-sec">'
        + '<div class="about-h">精度与边界</div>'
        + '<div class="about-kv">'
        + '<div class="about-row"><span class="k">节气</span>'
        + '<span class="v">VSOP87 + ΔT，2024 年 24 节气平均差 <b>21</b> 秒、最大 <b>48</b> 秒（立冬）</span></div>'
        + '<div class="about-row"><span class="k">农历/朔望</span>'
        + '<span class="v">朔望月现场推算，2023–2026 春节、中秋、端午与公认历表一致</span></div>'
        + '<div class="about-row"><span class="k">四柱</span>'
        + '<span class="v">按标准时（东八区），时刻精确到分钟；可切真太阳时；晚子时换日可开关</span></div>'
        + '<div class="about-row"><span class="k">失效边界</span>'
        + '<span class="v">ΔT 适用 1600–2150，界面年份 1900–2100；交节、子夜、立春前后 1 分钟内的盘请人工复核</span></div>'
        + '</div>'
        + '</section>'
        /* ★ 2026-11-13 用户定：开源声明**只保留必要的一条** —— 字体。
             其余（iztro / qimen-dunjia / bigfishmarquis-qimen / mQimen / 自研清单）全删：
             它们或属事实性数据、或只是规则口径对齐，不构成随副本分发许可的义务。
             四条的**判定说明**仍留在 web/licenses/THIRD-PARTY.md（书面凭据，不进 UI）。 */
        + '<section class="about-sec">'
        + '<div class="about-h">开源声明</div>'
        + '<div class="about-lic-main"><span>字体 <b>QM Serif</b></span>' + licBtn('ofl') + '</div>'
        + '<div class="about-lic-sub">Noto Serif CJK SC 子集 · SIL OFL 1.1</div>'
        + '</section>'
        + '<div class="about-foot">本应用 © 2026 魔门 · MIT</div>'
        + '</div>');
    });

    /* 关于 →「许可全文」：委托在 #sheet 上（弹层内容每次 openSheet 会换，外层元素不变） */
    $('sheet').addEventListener('click', function (e) {
      var b = e.target.closest('[data-lic]');
      if (!b) return;
      openLicense(b.getAttribute('data-lic'));
    });

    /* 底栏 / 弹层 */
    $('tabbar').addEventListener('click', function (e) {
      var b = e.target.closest('button'); if (b) setView(b.dataset.view);
    });
    /* 滑块是按实测盒子定位的：窗口尺寸一变、字体晚到一档，盒子就会变，必须重算。
       这两种情况都不该播横移动画，直接瞬时对齐。 */
    window.addEventListener('resize', function () { syncTabBar(false); });
    window.addEventListener('orientationchange', function () { setTimeout(function () { syncTabBar(false); }, 120); });
    try {
      if (document.fonts && document.fonts.ready) {
        document.fonts.ready.then(function () { syncTabBar(false); }, function () {});
      }
    } catch (e) { /* 老 WebView 没有 FontFaceSet，忽略 */ }
    $('mask').addEventListener('click', closeSheet);

  }

  /** 起盘页：四层、起局方式、时间卡、自选局、随机、起盘 */
  function initHome() {

    /* 四层：时间统一走上面那张「日期 + 时刻」样件，这里只挂层级切换。
       ⚠ 2026-11-02 起四层是插件（设置 → 插件 → 日月年家，flags.layers）；
          没开插件时整条 #segLayer 是 display:none，点不到这里。 */
    $('segLayer').addEventListener('click', function (e) {
      var b = e.target.closest('button'); if (!b) return;
      /* 心盘只属于时家：从它切四层时先回「此时刻」，否则 syncModeGate 会把层拉回时家 */
      if (b.dataset.l !== 'shi' && state.mode === 'xin') {
        state.mode = 'time'; syncMode();
        toast('心盘只排时家，已切回「此时刻」');
      }
      state.layer = b.dataset.l;
      syncLayer();
      renderHome();
    });
    syncLayer();
    applyLayers();

    syncModeGate();


    /* 起局方式：按时刻 / 自选局 / 随机 / 心盘（阴盘已升级为定局法，见设置 → 定局） */
    $('segMode3').addEventListener('click', function (e) {
      var b = e.target.closest('button'); if (!b || b.disabled) return;
      state.mode = b.dataset.m;
      if (state.mode === 'time') { S.settings.mode = 'now'; S.saveSettings(); setPickInput(nowParts()); }
      if (state.mode === 'xin') state.layer = 'shi';   /* 心盘只在时家 */
      syncMode(); renderHome();
    });

    /* 参数面板右上角的小「?」：说明统一从这里看（含日/月/年家换算）。
       委托到 .modewrap，点完不冒泡，避免和上面的分段/面板事件串味。 */
    $('modewrap').addEventListener('click', function (e) {
      var b = e.target.closest('.mhelp'); if (!b) return;
      e.preventDefault(); e.stopPropagation();
      openModeHelp();
    });

    /* 点「大时刻」改时间（选择器由 openTimePicker 显式打开，不再靠透明 input 接点击） */
    $('timecard').addEventListener('click', function () { openTimePicker($('dtPick')); });
    /* 「返回时」复用第一格分段：点它本来就会把时间重置为当前时刻（见 segMode3 的 click），
       所以这里不再单独挂按钮。 */
    $('dtPick').addEventListener('change', function () {
      S.settings.mode = 'pick'; S.saveSettings();
      renderHome();
    });



    /* 自选局：遁 / 局数 / 时干支 */
    $('juGrid').innerHTML = [1,2,3,4,5,6,7,8,9].map(function (n) {
      return '<button data-ju="' + n + '">' + JU_CN[n] + '</button>';
    }).join('');
    (function () {
      var o = '';
      for (var n = 0; n < 60; n++) o += '<option value="' + n + '">' + GAN10[n % 10] + Lunar.ZHI[n % 12] + '时</option>';
      $('selHour').innerHTML = o;
    })();
    $('segYinYang').addEventListener('click', function (e) {
      var b = e.target.closest('button'); if (!b) return;
      state.manual.polarity = +b.dataset.v; syncManual(); renderHome();
    });
    $('juGrid').addEventListener('click', function (e) {
      var b = e.target.closest('button'); if (!b) return;
      state.manual.cycle = +b.dataset.ju; syncManual(); renderHome();
    });
    $('selHour').addEventListener('change', function () {
      state.manual.hourIdx = +this.value; renderHome();
    });
    syncManual();

    /* 随机：两个按钮只选类型，点「起盘」时才抽（2026-10-21 用户定的时机） */
    $('btnRandTime').addEventListener('click', function () { setRandKind('time'); });
    $('btnRandJu').addEventListener('click', function () { setRandKind('ju'); });
    $('btnRandTime').classList.toggle('on', state.randKind === 'time');
    $('btnRandJu').classList.toggle('on', state.randKind === 'ju');

    /* 起盘 / 起课的按下反馈：从触点扩散一圈金晕（2026-11-23 方案一） */
    function castRipple(btn, e) {
      var r = btn.getBoundingClientRect();
      var x = (e && e.clientX) ? e.clientX - r.left : r.width / 2;
      var y = (e && e.clientY) ? e.clientY - r.top : r.height / 2;
      var size = Math.max(r.width, r.height) * 2.2;
      var s = document.createElement('span');
      s.className = 'cast-rip';
      s.style.width = s.style.height = size + 'px';
      s.style.left = x + 'px'; s.style.top = y + 'px';
      btn.appendChild(s);
      setTimeout(function () { if (s.parentNode) s.remove(); }, 600);
    }
    ['btnCast', 'btnCastX'].forEach(function (id) {
      var b = $(id); if (!b) return;
      b.addEventListener('pointerdown', function (e) { castRipple(b, e); });
    });
    $('btnCast').addEventListener('click', onCast);
  }

  /** 串星页：起课、侧边截图、读法、此刻/随机、选时刻 */
  function initCx() {

    /* 串星：起课页的控件与「起课」按钮（函数体在模块层，见上面的串星段） */
    state.cxTab = cxTab();                 /* 'time'（默认）| 'nums' */
    if (state.cxTimeSrc !== 'pick') state.cxTimeSrc = 'now';
    $('btnCastX').addEventListener('click', function () { castLesson(); });
    /* 课页弹层：返回 / 截图 / 重排 / 点遮罩关
       ★ 2026-10-21：起课页的课卡去掉后，截图入口从右侧边签挪进弹层。 */
    $('cxPopBack').addEventListener('click', closeCxPop);
    $('cxPopMask').addEventListener('click', closeCxPop);
    $('cxPopShot').addEventListener('click', shotCxLesson);
    $('cxPopAgain').addEventListener('click', recastLesson);
    /* 「读法」：入口在课页弹窗标题右侧（2026-11-02 排查项 8） */
    $('cxPopHelp').addEventListener('click', openXkHelp);
    /* 口径勾选（六神 ☐ 九星）：**只有起课页这一处**。
       换的是三宫的名字与随之重算的六亲；四数与天干一个不动。
       ⚠ 它不在设置页出现、也不进分段；课页 / 同显 / 导出图里都不许有 —— 用户 2026-11-13 的硬约束。 */
    $('cxStar').addEventListener('change', function () {
      setCxMode(this.checked ? 'star' : 'six');
    });
    /* 档位：时间 / 数字 / 随机（时间在前且默认） */
    $('segCxSrc').addEventListener('click', function (e) {
      var b = e.target.closest('button'); if (!b) return;
      /* 「返回时」：时间档上点这一格＝回到此刻，不是切档 */
      if (b.dataset.src === 'time' && state.cxTimeSrc === 'pick' && cxTab() === 'time') {
        state.cxTimeSrc = 'now';
        state.cxBuilt = false;
        closeCxPop();
        syncCxSrc();
        renderCx();
        toast('已回到此刻');
        return;
      }
      setCxSrc(b.dataset.src);
    });
    /* 数字档四格：只验不预览（标红 + 底部一行提示，不改用户填的字） */
    CX_IN.forEach(function (id) {
      var el = $(id); if (!el) return;
      el.addEventListener('input', function () { paintCxNums(); });
      el.addEventListener('change', function () { paintCxNums(); });
    });
    $('cxTimeHelp').addEventListener('click', openCxNumsHelp);
    /* 串星页「点大时刻」同理：点击 → 显式打开原生选择器 */
    var cxTimecard = $('cxTimecard') || document.querySelector('#view-chuanxing .timecard');
    if (cxTimecard) cxTimecard.addEventListener('click', function () { openTimePicker($('cxPick')); });
    $('cxPick').addEventListener('change', function () {
      state.cxTimeSrc = 'pick';   /* 点了时间就不再是"此刻" */
      state.cxBuilt = false;      /* 换时刻 → 课作废，点「起课」再算 */
      closeCxPop();
      renderCx();
    });
  }

  /** 盘面页：截图、折叠把手、上下翻、尺寸变化 */
  function initPan() {
    $('btnShot').addEventListener('click', function () {
      if (!state.chart) return;
      toast('正在生成…');
      /* ★ 截图要跟屏幕同源：渲染背景 + 盘面不透明度 一并带下去 */
      /* 盘面同显 —— 屏幕上课与盘同框，出图也得同框（形状仍按奇门盘 1000×1370）。
         盘面同显只在时家盘上有意义（阴盘/心盘不走串星课那套）。 */
      /* 2026-11-13：阴盘也出同显图（心盘仍不显） */
      var isBoth = panLessonOn() && state.chartSub !== 'xin';
      var so = { rendImage: S.settings.rendImage, opacity: S.settings.opacity };
      if (isBoth) {
        /* 课与屏幕同源：走 boardLesson（**随机取数**，不用盘面时刻），
           与中宫里显示的是同一组数据；算不出来就不带 lesson，出图仍是一张盘。 */
        var Lm = boardLesson(state.chart);
        if (Lm) { so.both = true; so.lesson = Lm; }
      }
      Snap.shot(state.chart, state.analysis, state.starMap, toast, state.face, so);
    });
    /* 折叠把手：旬空正下方那条短线 */
    $('btnMore').addEventListener('click', function () {
      var on = $('qdrop').classList.toggle('on');
      this.classList.toggle('open', on);
    });
    $('btnPrev').addEventListener('click', function () {
      if (state.view === 'chart' && state.chartSub === 'xin') return;
      shiftChart(-1);
    });
    $('btnNext').addEventListener('click', function () {
      if (state.view === 'chart' && state.chartSub === 'xin') return;
      shiftChart(1);
    });
    window.addEventListener('resize', function () { requestAnimationFrame(fitPan); });
    window.addEventListener('orientationchange', function () { setTimeout(fitPan, 250); });
  }

  /** 设置页：外观 / 排法 / 星曜 / 城市定位（最大的一块） */
  function initSet() {

    /* 设置：晚子时 / 透明度 / 星曜 */
    Array.prototype.forEach.call($('segLate').children, function (b) {
      b.classList.toggle('on', (b.dataset.v === '1') === !!S.settings.lateZi);
    });
    $('segLate').addEventListener('click', function (e) {
      var b = e.target.closest('button'); if (!b) return;
      S.settings.lateZi = b.dataset.v === '1'; S.saveSettings();
      Array.prototype.forEach.call(this.children, function (x) { x.classList.toggle('on', x === b); });
      renderHome();
      /* 悄悄重排，别切页 —— 切页会把设置页的滚动位置清零（见 recastQuiet 注释） */
      if (state.chart && !state.chart.manual) recastQuiet();
    });
    $('rngOp').value = S.settings.opacity;
    ['rngScrim', 'rngOp', 'rngLift', 'cropZoom'].forEach(function (id) {
      var el = $(id); if (el) syncRange(el);
    });
    document.addEventListener('input', function (e) { syncRange(e.target); });
    $('opVal').textContent = S.settings.opacity + '%';
    /* ---- 两张背景图 + 裁剪 ---- */
    applyBackground();
    $('btnBgPick').addEventListener('click', function () { $('bgFile').click(); });
    /* 壁纸比例挪到裁剪界面（#cropAspects）去了，这里不再挂设置项 */
    /* 截图渲染背景：先问"给哪一种截图配底图"，再进裁剪 —— 两种出图比例不同，
       裁剪框必须跟着变形，否则盘（竖 1000×1370）与课（横 1000×667）用同一张底图必然裁错。 */
    var REND_ASP = { pan: 1000 / 1370, lesson: 1000 / 667 };
    state.rendTarget = 'pan';
    $('btnRendPick').addEventListener('click', function () {
      /* 两个选项各配一个**按出图比例画的示意框**（竖的是盘、横的是课） */
      openSheet('<div class="bar"></div><h2>截图<b>渲染背景</b></h2>'
        + '<div class="sub">给哪一种截图配底图？裁剪框会按它自己的比例</div>'
        + '<div class="rendpick">'
        + '<div class="rp pan" id="rendForPan"><em></em><b>奇门盘</b><i>竖 1000 × 1370</i></div>'
        + '<div class="rp lesson" id="rendForLesson"><em></em><b>串星课</b><i>横 1000 × 667</i></div>'
        + '</div>');
      $('rendForPan').addEventListener('click', function () {
        state.rendTarget = 'pan'; closeSheet(); $('rendFile').click();
      });
      $('rendForLesson').addEventListener('click', function () {
        state.rendTarget = 'lesson'; closeSheet(); $('rendFile').click();
      });
    });
    $('bgFile').addEventListener('change', function () {
      var f = this.files && this.files[0]; this.value = '';
      if (!f) return;
      /* App 背景按壁纸比例裁（默认＝物理屏全面屏，可手动选 16:9…或自定义） */
      var asp = bgAspectValue();
      openCrop(f, asp, '裁剪 App 背景', 1080, function (url) {
        if (!url) { toast('这张图处理不了，换一张试试'); return; }
        S.settings.bgImage = url;
        var ok = S.saveSettings();
        applyBackground();
        toast(ok ? 'App 背景已设' : '图太大没存住 —— 换张小一点的图');
        if (!ok) { S.settings.bgImage = ''; S.saveSettings(); applyBackground(); }
      }, 'App 背景');
    });
    $('rendFile').addEventListener('change', function () {
      var f = this.files && this.files[0]; this.value = '';
      if (!f) return;
      var tgt = state.rendTarget === 'lesson' ? 'lesson' : 'pan';
      var key = tgt === 'lesson' ? 'rendImageLesson' : 'rendImage';
      var who = tgt === 'lesson' ? '串星课' : '奇门盘';
      openCrop(f, REND_ASP[tgt], '裁剪' + who + '底图', 1000, function (url) {
        if (!url) { toast('这张图处理不了，换一张试试'); return; }
        S.settings[key] = url;
        var ok2 = S.saveSettings();
        applyBackground();
        toast(ok2 ? who + '底图已设' : '图太大没存住 —— 换张小一点的图');
        if (!ok2) { S.settings[key] = ''; S.saveSettings(); applyBackground(); }
      }, who + '底图');
    });
    $('rngScrim').addEventListener('input', function () {
      S.settings.bgScrim = +this.value; S.saveSettings(); applyBackground();
    });
    /* 「背景」那一组现在是常显的（折叠交给顶部分段去做了），这里只留摘要同步。
       ⚠ 原来是 `card.querySelector('h3').addEventListener` —— 新排版里 `#cardBg` 已经没有 h3 了，
         不加判断会直接抛错、把后面所有设置项的事件都带崩。 */
    (function () {
      var card = $('cardBg'); if (!card) return;
      var h = card.querySelector('h3');
      if (h) h.addEventListener('click', function () {
        S.settings.uiBgOpen = !S.settings.uiBgOpen;
        S.saveSettings();
        syncBgFold();
      });
      syncBgFold();
    })();

    /* ---- 设置页顶部分段（方案 B）：一屏只看一类 ---- */
    var SET_TABS = ['look', 'rule', 'star', 'plugin', 'data'];
    function applySetTab() {
      var t = SET_TABS.indexOf(S.settings.setTab) >= 0 ? S.settings.setTab : 'look';
      Array.prototype.forEach.call($('setChips').children, function (b) {
        b.classList.toggle('on', b.dataset.g === t);
      });
      Array.prototype.forEach.call($('view-set').querySelectorAll('.setgroup'), function (g) {
        g.classList.toggle('on', g.dataset.g === t);
      });
    }
    $('setChips').addEventListener('click', function (e) {
      var b = e.target.closest('button'); if (!b) return;
      if (S.settings.setTab === b.dataset.g) return;
      /* 切换分类：先记住当前分类看到哪，再恢复目标分类上次的位置 */
      var sc = $('scroll');
      if (sc) setTabScroll[currentSetTab()] = sc.scrollTop;
      S.settings.setTab = b.dataset.g; S.saveSettings();
      applySetTab();
      if (sc) sc.scrollTop = setTabScroll[currentSetTab()] || 0;
    });
    applySetTab();
    $('btnBgClear').addEventListener('click', function () {
      S.settings.bgImage = ''; S.saveSettings(); applyBackground(); toast('App 背景已清除');
    });
    $('btnRendClear').addEventListener('click', function () {
      S.settings.rendImage = ''; S.settings.rendImageLesson = '';
      S.saveSettings(); applyBackground(); toast('截图背景已清除（奇门盘 / 串星课 两张）');
    });
    /* 裁剪浮层：拖动 + 滑块 + 双指 */
    (function () {
      var st = $('cropStage'), drag = null;
      function pos(e) { var t = e.touches ? e.touches[0] : e; return { x: t.clientX, y: t.clientY }; }
      function down(e) { if (e.touches && e.touches.length > 1) return; drag = pos(e); }
      function move(e) {
        if (!drag) return;
        if (e.touches && e.touches.length === 2) {
          var a = e.touches[0], b2 = e.touches[1];
          var d = Math.hypot(a.clientX - b2.clientX, a.clientY - b2.clientY);
          if (crop.pinch) { crop.zoom = Math.max(1, Math.min(3.2, crop.zoom * d / crop.pinch)); $('cropZoom').value = Math.round(crop.zoom * 100); }
          crop.pinch = d; cropApply(); e.preventDefault(); return;
        }
        var p = pos(e);
        crop.tx += p.x - drag.x; crop.ty += p.y - drag.y;
        drag = p; cropApply();
        if (e.cancelable) e.preventDefault();
      }
      function up() { drag = null; crop.pinch = 0; }
      st.addEventListener('touchstart', down, { passive: true });
      st.addEventListener('touchmove', move, { passive: false });
      st.addEventListener('touchend', up); st.addEventListener('touchcancel', up);
      st.addEventListener('mousedown', down);
      window.addEventListener('mousemove', move);
      window.addEventListener('mouseup', up);
      $('cropZoom').addEventListener('input', function () { crop.zoom = +this.value / 100; cropApply(); });
      $('cropCancel').addEventListener('click', function () { closeCrop(); });
      $('cropOk').addEventListener('click', function () {
        if (!crop.img) { closeCrop(); return; }   /* 没图就别硬出图 */
        var url = cropCollect();
        /* 导出空结果（画布被污染 / 尺寸为 0）原来会静默关层，用户以为"没反应"。
           现在留在裁剪层、保留当前取景，说明原因并允许重试；只有真拿到图才关。 */
        if (!url) { toast('这张图没能导出，换一张或重试'); return; }
        var done = crop.onDone;
        closeCrop();
        if (done) done(url);
      });
      window.addEventListener('resize', function () { if ($('cropper').classList.contains('on')) cropLayout(); });
    })();

    /* ================= 盘式 =================
       一个主开关（转盘 / 飞盘），下面是**随主开关变化**的子设置：
         转盘 → 九星·八门·八神分项微调（其实转盘侧没什么可调，给个说明）
         飞盘 → 星门飞法 · 八神飞法（星门顺飞 / 八神阳顺阴逆 = 主流），八神名
       三个分量仍可各自设（星转门飞这种混盘）—— 藏在折叠的「分项微调」里。 */
    var PAN_KEYS = ['flyStar', 'flyGate', 'flyGod'];
    function panMode() {                          /* 'zhuan' | 'fei' | 'mix' */
      var n = PAN_KEYS.filter(function (k) { return !!S.settings[k]; }).length;
      return n === 0 ? 'zhuan' : (n === PAN_KEYS.length ? 'fei' : 'mix');
    }
    function setSeg(box, val) {
      if (!box) return;
      Array.prototype.forEach.call(box.children, function (b) { b.classList.toggle('on', b.dataset.v === val); });
    }
    /* 定局法分段：阴盘在飞盘下置灰并锁定（与「飞盘 × 盘面同显」同一套表现）。 */
    function syncJuButtons() {
      var box = $('segJu');
      if (!box) return;
      Array.prototype.forEach.call(box.children, function (b) {
        b.classList.toggle('on', b.dataset.v === S.settings.juMethod);
        if (b.dataset.v === 'yin') b.classList.toggle('lock', flyMode());
      });
    }
    function syncPanOpts() {
      var mode = panMode();
      setSeg($('segPanMode'), mode);
      var mix = $('panMixHint');
      if (mix) mix.textContent = (mode === 'mix')
        ? '混合：' + [['flyStar', '星'], ['flyGate', '门'], ['flyGod', '神']]
            .filter(function (p) { return !!S.settings[p[0]]; }).map(function (p) { return p[1]; }).join('·') + '走飞盘'
        : '';
      PAN_KEYS.forEach(function (k) {
        var box = $({ flyStar: 'segFlyStar', flyGate: 'segFlyGate', flyGod: 'segFlyGod' }[k]);
        setSeg(box, S.settings[k] ? '1' : '0');
      });
      setSeg($('segSgDir'), S.settings.sgDir === 'yinyang' ? 'yinyang' : 'shun');
      /* ★ 2026-11-13 用户：盘面同显**仅限转盘** ——
         盘式切「飞盘」，或 九星/八门/八神 任一走飞盘（flyMode 三者取或），都与同显互斥：
         自动关掉同显（存档同步），并把「盘面同显」那一格置灰（class lock：仍可点，点了给提示）。 */
      if (flyMode() && panLessonOn()) {
        S.settings.panLesson = 'off';
        S.saveSettings();
        if (state.chart) renderMiniLesson(state.chart);
      }
      var lp = $('segPanLesson');
      if (lp) Array.prototype.forEach.call(lp.children, function (b) { b.classList.toggle('lock', flyMode()); });
      setSeg($('segPanLesson'), panLessonSrc());
      /* ★ 2026-12-14 用户：飞盘与阴盘互斥，表现照「飞盘 × 盘面同显」——
         切到飞盘（含任一分项走飞）自动把定局法从阴盘收回拆补并存档，阴盘按钮置灰。 */
      if (flyMode() && S.settings.juMethod === 'yin') {
        S.settings.juMethod = 'chaibu';
        S.saveSettings();
      }
      syncJuButtons();
      setSeg($('segSizhu'), (+S.settings.sizhu === 1) ? '1' : '0');
      setSeg($('segGodDir'), S.settings.godDir === 'yang' ? 'yang' : 'yinyang');
      setSeg($('segGouChen'), (S.settings.gouChen === 'on' || S.settings.gouChen === true) ? 'on'
        : ((S.settings.gouChen === 'off' || S.settings.gouChen === false) ? 'off' : 'auto'));
      panDirHints();
    }
    syncPanOpts();
    $('segPanMode').addEventListener('click', function (e) {
      var b = e.target.closest('button'); if (!b) return;
      var fei = b.dataset.v === 'fei';
      var hadLesson = panLessonOn();
      var hadYin = S.settings.juMethod === 'yin';
      PAN_KEYS.forEach(function (k) { S.settings[k] = fei; });
      S.saveSettings();
      syncPanOpts();
      var msg = fei
        ? (hadLesson && !panLessonOn() ? '已切到飞盘 · 盘面同显已关（仅限转盘）' : '已切到飞盘')
        : '已切到转盘';
      if (hadYin && S.settings.juMethod !== 'yin') msg += ' · 阴盘已关（与飞盘互斥）';
      afterPanOpt(msg);
    });
    /* 分项微调：星 / 门 / 神 各自转↔飞 */
    [['segFlyStar', 'flyStar'], ['segFlyGate', 'flyGate'], ['segFlyGod', 'flyGod']].forEach(function (pair) {
      $(pair[0]).addEventListener('click', function (e) {
        var b = e.target.closest('button'); if (!b) return;
        var hadLesson = panLessonOn();
        var hadYin = S.settings.juMethod === 'yin';
        S.settings[pair[1]] = b.dataset.v === '1'; S.saveSettings();
        syncPanOpts();
        var msg = hadLesson && !panLessonOn() ? '盘式已改 · 盘面同显已关（仅限转盘）' : '盘式已改';
        if (hadYin && S.settings.juMethod !== 'yin') msg += ' · 阴盘已关（与飞盘互斥）';
        afterPanOpt(msg);
      });
    });
    /* 排法 · 盘面同显串星课（仅限转盘：飞盘下这一格置灰，点了给提示、不改设置） */
    $('segPanLesson').addEventListener('click', function (e) {
      var b = e.target.closest('button'); if (!b) return;
      var v = b.dataset.v;   /* off | time | rand */
      if (v !== 'off' && flyMode()) { toast('盘面同显仅限转盘：先把盘式切回转盘'); return; }
      S.settings.panLesson = v; S.saveSettings();
      syncPanOpts();
      afterPanOpt(v === 'off' ? '盘面同显串星课：已关闭'
        : ('盘面同显串星课：已开启（' + (v === 'time' ? '按盘面时刻' : '随机取数') + ' · 课放进中宫）'));
    });
    /* 排法 · 四柱形制（2026-11-02：从插件收进设置；默认＝方块四柱，简洁＝五行色字） */
    $('segSizhu').addEventListener('click', function (e) {
      var b = e.target.closest('button'); if (!b) return;
      S.settings.sizhu = b.dataset.v === '1' ? 1 : 0; S.saveSettings();
      syncPanOpts();
      if (state.chart) renderChart();
      toast('四柱：' + (S.settings.sizhu ? '简洁（五行色字）' : '默认'));
    });
    /* 插件列表：遍历 Plugins.list() 动态生成清单（2026-12-03 改版）。
       一行一个插件：名字 + 一句话 + 边角提示 + 「开/关」拨杆；点名字/摘要展开「释义 / 注」。
       插件本体在 web/plugins/*.js，契约见 web/plugins/README.md —— 这里不写死任何插件名。
       name/brief/caveat 是纯文本，走 esc；desc/note 仍是 HTML（插件作者可写 <b> 等）。 */
    function pkPlain(s) {
      return String(s || '').replace(/<[^>]*>/g, '').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim();
    }
    function pkBrief(m) {
      if (m.brief) return String(m.brief).trim();
      var t = pkPlain(m.desc), cut = t.split(/[。；;]/)[0] || t;
      return cut.length > 38 ? cut.slice(0, 38) + '…' : cut;
    }
    function renderPluginSum() {
      var box = $('pluginSum');
      if (!box) return;
      var all = Plugins.list(), on = 0;
      all.forEach(function (m) { if (Plugins.enabled(m.id)) on++; });
      box.innerHTML = '已开 <b>' + on + '</b> / ' + all.length;
    }
    function renderPluginList() {
      var host = $('pluginList');
      if (!host) return;
      var list = Plugins.list();
      if (!list.length) {
        host.innerHTML = '<div class="pk-empty">暂无插件</div>';
        renderPluginSum();
        return;
      }
      host.innerHTML = list.map(function (m) {
        var on = Plugins.enabled(m.id), brief = pkBrief(m);
        var dId = 'pk-d-' + String(m.id == null ? '' : m.id);
        return '<div class="pk-row' + (on ? ' is-on' : '') + '" data-pk="' + esc(m.id) + '">' +
          '<button class="pk-hit" type="button" aria-expanded="false" aria-controls="' + esc(dId) + '">' +
            '<span class="pk-name">' + esc(m.name) + '<i class="pk-caret" aria-hidden="true"></i></span>' +
            (brief ? '<span class="pk-brief">' + esc(brief) + '</span>' : '') +
            (m.caveat ? '<span class="pk-caveat">' + esc(m.caveat) + '</span>' : '') +
          '</button>' +
          '<div class="pk-act">' +
            '<span class="pk-state" aria-hidden="true">' + (on ? '开' : '关') + '</span>' +
            '<button class="pk-sw" type="button" role="switch" aria-checked="' + (on ? 'true' : 'false') + '" aria-label="' + esc(m.name) + '">' +
              '<span class="pk-track"><span class="pk-knob"></span></span>' +
            '</button>' +
          '</div>' +
          '<div class="pk-detail" id="' + esc(dId) + '" hidden>' +
            (m.desc ? '<span class="pk-k">释义</span><p class="pk-p">' + m.desc + '</p>' : '') +
            (m.note ? '<p class="pk-n"><b class="pk-nb">注</b>' + m.note + '</p>' : '') +
          '</div>' +
          '</div>';
      }).join('');
      Array.prototype.forEach.call(host.querySelectorAll('.pk-row'), function (row) {
        var m = Plugins.byId(row.getAttribute('data-pk'));
        if (!m) return;
        var hit = row.querySelector('.pk-hit');
        var sw = row.querySelector('.pk-sw');
        var det = row.querySelector('.pk-detail');
        var st = row.querySelector('.pk-state');
        hit.addEventListener('click', function () {
          var open = hit.getAttribute('aria-expanded') === 'true';
          hit.setAttribute('aria-expanded', open ? 'false' : 'true');
          row.classList.toggle('open', !open);
          det.hidden = open;
        });
        sw.addEventListener('click', function () {
          var next = sw.getAttribute('aria-checked') !== 'true';
          S.settings.plugins = S.settings.plugins || {};
          S.settings.plugins[m.id] = next ? 1 : 0;
          S.saveSettings();
          sw.setAttribute('aria-checked', next ? 'true' : 'false');
          st.textContent = next ? '开' : '关';
          row.classList.toggle('is-on', next);
          renderPluginSum();
          /* 开关变化：重排盘面（紫微独占会抵星曜 / 让其他插件让位，placeStars 已判 anyExclusive）。
             再走一遍 applyLayers —— 「日月年家」这类带能力标志的插件靠它把四层切换放出来 / 收回去。 */
          if (state.chart) { placeStars(); renderPan(); renderChart(); }
          applyLayers();
          toast(m.name + '：' + (next ? '已开启' : '已关闭'));
        });
      });
      renderPluginSum();
    }
    renderPluginList();
    /* 真太阳时（2026-10-21）：默认关；开了四层与串星都按观测点经度 + 均时差换算 */
    Array.prototype.forEach.call($('segTrueSolar').children, function (b) {
      b.classList.toggle('on', (b.dataset.v === '1') === !!S.settings.trueSolar);
    });
    $('segTrueSolar').addEventListener('click', function (e) {
      var b = e.target.closest('button'); if (!b) return;
      S.settings.trueSolar = b.dataset.v === '1'; S.saveSettings();
      Array.prototype.forEach.call(this.children, function (x) { x.classList.toggle('on', x === b); });
      renderHome();
      if (state.chart) recastQuiet();
      toast(S.settings.trueSolar ? '真太阳时：开启（按观测点经度 + 均时差）' : '真太阳时：关闭（标准时）');
    });
    /* 星门飞法 / 八神飞法 */
    [['segSgDir', 'sgDir'], ['segGodDir', 'godDir']].forEach(function (pair) {
      $(pair[0]).addEventListener('click', function (e) {
        var b = e.target.closest('button'); if (!b) return;
        S.settings[pair[1]] = b.dataset.v; S.saveSettings();
        syncPanOpts();
        afterPanOpt('盘式已改');
      });
    });
    $('segGouChen').addEventListener('click', function (e) {
      var b = e.target.closest('button'); if (!b) return;
      S.settings.gouChen = b.dataset.v; S.saveSettings();
      syncPanOpts();
      afterPanOpt('八神名：' + (b.dataset.v === 'on' ? '勾陈·朱雀' : b.dataset.v === 'off' ? '白虎·玄武' : '自动（转盘白虎·飞盘勾陈）'));
    });
    function afterPanOpt(msg) {
      /* 飞盘的中宫没有切换入口了，所以开飞盘时把"卦象·地支面"收回本盘，免得回不来 */
      if (flyMode() && state.face !== 'pan') state.face = 'pan';
      toast(msg || '盘式已改');
      renderHome();
      /* ⚠ 两件事都别再犯：
         ① 已起盘就要重排 —— **手动起局（自选局 · 随机）也得重排**。
            原来写的是 `if (state.chart && !state.chart.manual)`，于是手动盘上改盘式/顺逆
            只弹一句"盘式已改"、盘面纹丝不动（用户就是这么发现"八神顺逆设置无效"的）。
         ② 重排要用 recastQuiet()，**不能走 castChart()** —— castChart 会 setView，
            而 setView 末尾会把整页 scrollTop 清零，设置页就被弹回顶部（用户反馈体验差）。
         recastQuiet() 内部走 buildChart()，三种起盘方式（时家 · 手动 · 四层）它都认。 */
      if (state.chart) recastQuiet();
    }

    /* 定局法：拆补 / 置闰 / 阴盘（2026-11-02 用户把阴盘从起盘页升级到这里） */
    var JU_NAME = { chaibu: '拆补法', zhirun: '置闰法', yin: '阴盘（数字定局）' };
    syncJuButtons();
    $('segJu').addEventListener('click', function (e) {
      var b = e.target.closest('button'); if (!b) return;
      if (b.dataset.v === 'yin' && flyMode()) {
        toast('阴盘与飞盘互斥：先把盘式切回转盘');
        return;
      }
      S.settings.juMethod = b.dataset.v; S.saveSettings();
      syncJuButtons();
      toast('定局法：' + (JU_NAME[b.dataset.v] || b.dataset.v));
      renderHome();
      /* 悄悄重排，别切页 —— 切页会把设置页的滚动位置清零（见 recastQuiet 注释）。
         ⚠ 不能只重排「非手动盘」：阴盘本身就是合成盘（manual:true），
           从阴盘切回拆补 / 置闰时它也得重排回普通盘。手动盘重排一次无副作用
           （自选局是直接指定局数，不吃定局法）。 */
      if (state.chart) recastQuiet();
    });

    /* 定局法释义（2026-11-02 用户：左侧小字收简洁，三种口径的点开细看 ——
       样式与交互照「星曜 → 显示星曜」旁边那个 ⓘ：都是 infobtn + openSheet 弹层） */
    function openJuDoc() {
      var html = '<div class="bar"></div><h2>定局<b>法</b></h2>'
        + '<div class="sub">拆补 · 置闰 · 阴盘</div>'
        + '<div class="fhint" style="margin:0 0 11px">定局法只决定<b>「局数」从哪来</b>；盘怎么排'
        + '（转盘 / 飞盘、顺逆、八神名）在「排法」里另设。它只管时家的「此时刻 / 随机时刻」——'
        + '自选局与随机一局是<b>手动指定局数</b>，不吃定局法。</div>'
        + '<div class="card" style="margin:0 0 12px"><h3>拆补</h3>'
        + '<p class="docp">把一个节气按符头分作上中下三元，<b>三元都留在同一节气里</b>，不跨节气借元。'
        + '符头是最近的甲 / 己日（五日一候）：甲子 · 甲午 · 己卯 · 己酉为上元符头，'
        + '甲寅 · 甲申 · 己巳 · 己亥为中元，甲辰 · 甲戌 · 己丑 · 己未为下元；'
        + '定了元，再查节气局表得局数。</p>'
        + '<p class="docp">符头早到交节叫「<b>超神</b>」、晚到叫「<b>接气</b>」。拆补<b>不置闰</b>：'
        + '差几日就照几日算，盘上会标「符先节后 / 节先符后 N 日」，但不再补偿。'
        + '阴阳遁：冬至后至芒种用阳遁，夏至后至大雪用阴遁。</p></div>'
        + '<div class="card" style="margin:0 0 12px"><h3>置闰</h3>'
        + '<p class="docp">按<b>符头链</b>走：以甲 / 己日为符头，十五日一元连续往下排，不因换节气而中断。'
        + '符头与节气越错越远，累到约九日（含头计数，历日差八天）时，就在<b>芒种、大雪</b>'
        + '这两个阴阳遁交替处置一闰 —— 把这一元多按一轮，让符头链重新与节气对齐。</p>'
        + '<p class="docp">所以同一时刻，拆补与置闰可能出不同的局，差就差在这一闰上；'
        + '盘面「依据」那一行会写明闰在哪一气、符头与节气差几天。</p></div>'
        + '<div class="card" style="margin:0 0 12px"><h3>阴盘</h3>'
        + '<p class="docp">道家阴盘，<b>不看符头</b>，与拆补 / 置闰不是一套体系。定局用<b>数字定局</b>：'
        + '年支序 ＋ 农历月 ＋ 农历日 ＋ 时支序（支序子起 1），四项相加再对 9 取余，余 0 记九局；'
        + '冬至后阳遁、夏至后阴遁。</p>'
        + '<p class="docp">地盘从局宫起飞布三奇六仪（阳遁顺飞、阴遁逆飞，中五干寄坤二）；'
        + '值符星、值使门由旬首落宫取；天盘随九星旋转、八门另旋、八神阳顺阴逆；另出<b>暗干</b>（排在宫内「星曜」那一行的位置，与标准盘同一套行）。'
        + '阴盘与飞盘互斥（切到飞盘会自动关掉阴盘）；转 / 飞、顺逆这些盘式开关对阴盘一律无效。</p></div>'
        + '<button class="btn" style="width:100%;margin-top:12px" id="btnJuDocOk">知道了</button>';
      openSheet(html);
      $('btnJuDocOk').addEventListener('click', closeSheet);
    }
    $('btnJuNote').addEventListener('click', openJuDoc);

    var rngLift = $('rngLift'), liftVal = $('liftVal');
    if (rngLift) {
      rngLift.value = liftPctNow();
      syncRange(rngLift);
      rngLift.addEventListener('input', function () {
        if (lessonOn()) S.settings.liftPctLesson = +this.value; else S.settings.liftPct = +this.value;
        S.saveSettings();
        updateLiftLabel();
        syncBgFold();
        fitPan();
      });
      updateLiftLabel();
    }
    $('rngOp').addEventListener('input', function () {
      S.settings.opacity = +this.value;
      $('opVal').textContent = this.value + '%';
      S.saveSettings();
      applyOpacity();
      syncBgFold();
    });

    function afterStarChange() {
      S.saveSettings();
      placeStars();
      if (state.chart) renderPan();
    }
    Array.prototype.forEach.call($('segStars').children, function (b) {
      b.classList.toggle('on', (b.dataset.v === '1') === !!S.settings.starsOn);
    });
    /* ------------------------------------------------------ 观测位置（选城） */
    /* 经纬度只影响星曜落哪一宫。定位在手机上经常拿不到结果（WebView 要额外授权、
       系统地理编码又常常不可用），所以主路径改成**内置城市库三级联动**：
       cities.js 是从 mQimen 整份抄过来的 3727 个可选点，纯静态、不联网。
       定位只当"帮我找到最近那个"的入口 —— 拿到了就落到最近的区县上。 */
    var Loc = window.Loc;
    var locCountEl = $('locCount');
    if (locCountEl) locCountEl.textContent = (Loc && Loc.ready) ? Loc.count() : 0;

    function syncLoc() {
      $('inpLat').value = S.settings.lat;
      $('inpLon').value = S.settings.lon;
      $('locName').textContent = locTitle();
    }
    function setLoc(lat, lon, path) {
      /* 夹一下：手填时输错一位就会把星曜甩到盘外 */
      S.settings.lat = +Math.max(-89.9, Math.min(89.9, +lat)).toFixed(4);
      S.settings.lon = +Math.max(-180, Math.min(180, +lon)).toFixed(4);
      S.settings.locPath = path || '';
      if (typeof locError === 'function') locError('');   /* 选城市/定位成功 → 清掉手填错误 */
      afterStarChange();
      renderHome();                       /* 真太阳时按观测点经度换算，换点后首页预览要跟着变 */
      if (state.chart) recastQuiet();
      syncLoc();
    }

    syncLoc();
    /* 「显示星曜」那一栏的 ⓘ：星曜释义 —— 十一曜各自代表什么（符号含义）。
       口径：取《木马七政四余课程（完整版）》第二课「七政四余」的星性，二次转述；
       只留性情 / 人物 / 事象 / 吉凶倾向，不取行度、归垣升殿、择日、月相。
       ⚠ 四余的归属（水余 / 火余 / 土余 / 木余）与「虚星代表偏的」是第二课原文口径；
         别自造「偏水 / 偏火 / 偏土」这类标签，原文没有逐条这么写。
       ⚠ FOUR_AT 里那四行是**旧文案的原口径**（余奴星 / 黄白道南北交点 / 月球近远地点），
         用户逐字给的，一个字都别自作主张改；只在四余条目下作「本软件取点」小字。 */
    var FOUR_AT = {
      '罗睺': '火星之余奴 · 黄白道北交点（升交点）',
      '计都': '土星之余奴 · 黄白道南交点（降交点）',
      '紫炁': '木星之余奴 · 月球近地点',
      '月孛': '水星之余奴 · 月球远地点'
    };
    var STAR_DOC = [
      /* 名, 别称, 转述（2–4 句）—— 前七条七政，后四条四余。
         转述是重写，不是摘抄；原始素材见 校验/资料-十一曜符号含义-二次转述-20261123.md。 */
      ['太阳', '日', '君父之象：主地位、名望、贵人与父亲。性情正大，有威仪；照到的地方多主贵、能压灾。整盘太燥时（未申月生、火土重）它会加重燥气。'],
      ['太阴', '月', '母亲之象：主母亲、妻子、身体与情绪。温柔聪慧、有文采，但随月相盈亏而时明时暗。怕土计遮光，满月时也怕火罗争光。'],
      ['岁星', '木', '主仁厚、文教、学问与寿元；与太阳相会主文名。气量大、肯担事，也容易铺张。'],
      ['荧惑', '火', '主礼、燥、勇：气盛、动作快、有头无尾，宜武职执法。遇水能收成温恭，不受制就是火气。'],
      ['镇星', '土', '主沉稳、守成、信用与养育，是五星里走得最慢的一颗，自带沉滞之气。顺行有力，逆行多病灾；外表寡言，内里心思深。'],
      ['太白', '金', '主义、刚、美：主容貌、才艺与婚姻（男命以金为妻星）。有大将之风，也自带煞气；带桃花则情欲重，带刃则讲义气。'],
      ['辰星', '水', '主智、巧、变：聪明多才、圆滑应变，所谓就圆则圆、就方则方。缺点是无定，做事勤始怠终。'],
      ['紫炁', '炁', '木之余气，又名景星。偏的一面：清高、慈善、宗教、艺术。四余里唯一的祥瑞星，主福寿好善；但主孤，不利六亲。'],
      ['罗睺', '罗', '火之余气，又名天首。偏的一面：燥烈、争斗、灾伤、官非。性傲、胆大、受不得闲话；与太阳同道主日蚀之象，旺时伤妻，落迁移防火灾。'],
      ['计都', '计', '土之余气，又名天尾。偏的一面：沉晦、孤寡、损失、旧事。机巧能言、内外不一；与太阴同道主月蚀，刑克六亲，与梦和灵感有关。'],
      ['月孛', '孛', '水之余气。偏的一面：桃花、情欲、阴私、口舌。气势猛、心思深；遇吉星能被化掉，遇凶星则助虐。']
    ];
    var LUOJI_MIX = [
      '印度一侧：Rahu 是升交点、Ketu 是降交点（韩国学中央研究院《韩国民族文化大百科事典》「四餘纏度通軌」条：罗睺为升交点、计都为降交点，合称「罗计」、约 18.6 年逆行一周）。',
      '中土传抄里两者被对调过，连方向也说法不一：《张果星宗》卷十一说罗计「在天逆行，号为天首」，卷十三却说「诸星逆行，惟罗计顺行」—— 同一部书前后矛盾。',
      '清《三才发秘・原四餘》干脆指出当时流行的罗计算法是「虚躔之度，无影无形，吉凶岂有验乎」，并另给求法：「入黄北曰罗，出黄南曰计」—— 可见清代人自己就在为这件事打架。',
      '本软件不取流派口径，直接按几何点算（罗睺＝升交点、计都＝降交点），因此不受这层混淆影响；代价是它与某些古籍的「罗睺／计都」会正好相反，对读古书时须留意。'
    ];
    var IMPL_NOTE = [
      '罗睺 ＝ 黄白升交点（λ = 125.044° − 0.052954°·日）；计都 ＝ 升交点 + 180°。',
      '月孛 ＝ 月球远地点（近地点 + 180°），周期约 8.86 年，与西方占星的月球远地点是同一个点。',
      '紫炁 ＝ 月球近地点（λ = 83.353° + 0.1114°·日）。',
      '四余一律当「点」算，不取传统那套虚星周期 —— 所以本软件的紫炁与古籍里那个约二十八年（或三十五年）一周天、且无天文对应的紫炁，并不是同一个东西。'
    ];
    /* 出处：本版释义只取课程口径，不再列古籍与西洋占星。 */
    var STAR_SRC = [
      '释义底本：七政四余课程讲义第二课「七政四余」。',
      '转述范围：只取星性（性情、人物、事象、吉凶倾向）；行度、归垣升殿、择日、月相未取。',
      '四余归属（水余 / 火余 / 土余 / 木余）与「虚星代表偏的」为第二课原文口径。',
      '天文取点（罗睺＝升交点等）另见下方「本软件取点」，与本页释义是两套口径。'
    ];

    /* 释义行：平铺直出，不折叠。s = [名, 别称, 转述]。 */
    function starItemHTML(s) {
      return '<div class="starl">'
        + '<b>' + s[0] + '<em>' + s[1] + '</em></b>'
        + '<div class="starl-bd">' + s[2] + '</div></div>';
    }
    function openStarDoc() {
      var html = '<div class="bar"></div><h2>星曜<b>释义</b></h2>'
        + '<div class="sub">七政四余 · 十一曜</div>'
        + '<div class="card" style="margin:0 0 12px"><h3>七政 · 日月五星</h3>'
        + STAR_DOC.slice(0, 7).map(function (s) { return starItemHTML(s); }).join('') + '</div>'
        + '<div class="card" style="margin:0 0 12px"><h3>四余 · 炁 罗 计 孛</h3>'
        + '<p class="four-lead">四余是虚星，取「偏」的一面：木为妻则气为妾，木为神则气为鬼，木为财则气为偏财。</p>'
        + STAR_DOC.slice(7).map(function (s) { return starItemHTML(s); }).join('') + '</div>'
        + '<div class="card" style="margin:0 0 12px"><h3>罗睺 · 计都：传抄里被弄混的地方</h3>'
        + LUOJI_MIX.map(function (p) { return '<p class="docp">' + p + '</p>'; }).join('') + '</div>'
        + '<div class="card" style="margin:0 0 12px"><h3>本软件的四余取的是什么点</h3>'
        + IMPL_NOTE.map(function (p) { return '<p class="docp">' + p + '</p>'; }).join('')
        + '<p class="docp">' + Object.keys(FOUR_AT).map(function (k) { return k + '：' + FOUR_AT[k]; }).join('；') + '。</p>'
        + '<p class="docp" style="color:var(--ink-3)">ps：四颗余奴星排法存在较大争议。</p></div>';
      if (STAR_SRC.length) {
        html += '<div class="card" style="margin:0"><h3>出处</h3>'
          + STAR_SRC.map(function (s) { return '<p class="docp" style="color:var(--ink-3)">' + s + '</p>'; }).join('')
          + '</div>';
      }
      html += '<button class="btn" style="width:100%;margin-top:12px" id="btnStarDocOk">知道了</button>';
      openSheet(html);
      $('btnStarDocOk').addEventListener('click', closeSheet);
    }
    $('btnStarNote').addEventListener('click', openStarDoc);

    $('segStars').addEventListener('click', function (e) {
      var b = e.target.closest('button'); if (!b) return;
      S.settings.starsOn = b.dataset.v === '1';
      Array.prototype.forEach.call(this.children, function (x) { x.classList.toggle('on', x === b); });
      afterStarChange();
    });
    /* 经纬度手填（2026-11-10 审查项）：
       原来 parseFloat 会把「123abc」当 123、把 90 静默夹成 89.9，用户看到的数
       与实际采用的坐标对不上。现在整串校验、错误就地说明且不重排盘面。 */
    function locError(msg) {
      var el = $('locErr');
      if (el) {
        el.textContent = msg || '';
        if (msg) el.removeAttribute('hidden'); else el.setAttribute('hidden', '');
      }
      ['inpLat', 'inpLon'].forEach(function (id) {
        var inp = $(id);
        if (inp) inp.setAttribute('aria-invalid', msg ? 'true' : 'false');
      });
    }
    function parseCoord(raw, isLat) {
      var name = isLat ? '纬度' : '经度';
      /* 允许首尾空格与中文逗号；除此外必须是完整数字，不能带尾随字符 */
      var s = String(raw == null ? '' : raw).trim().replace(/[，,]/g, '.');
      if (!s) return { err: name + '不能为空' };
      if (!/^[-+]?\d+(\.\d+)?$/.test(s)) return { err: name + '只填数字，例如 ' + (isLat ? '39.9042' : '116.4074') };
      var v = parseFloat(s);
      var min = isLat ? -89.9 : -180, max = isLat ? 89.9 : 180;
      if (!isFinite(v) || v < min || v > max) return { err: name + '需在 ' + min + ' 到 ' + max + ' 之间' };
      return { v: v };
    }
    ['inpLat', 'inpLon'].forEach(function (id) {
      $(id).addEventListener('change', function () {
        var isLat = id === 'inpLat';
        var r = parseCoord(this.value, isLat);
        if (r.err) { locError(r.err); return; }   /* 保留用户输入，不清空、不重排 */
        locError('');
        /* 手填经纬度 = 放弃城市名，只留一对裸坐标 */
        var other = isLat ? S.settings.lon : S.settings.lat;
        setLoc(isLat ? r.v : other, isLat ? other : r.v, '');
      });
    });

    /* 三级联动：省/国家 → 市 → 区县 */
    var cpTab = 'cn';
    function cpFillArea() {
      var p = $('cpProv').value, c = $('cpCity').value, list = Loc.areas(p, c), o = '';
      for (var i = 0; i < list.length; i++) o += '<option value="' + esc(list[i].name) + '">' + esc(list[i].name) + '</option>';
      $('cpArea').innerHTML = o;
      $('cpAreaRow').style.display = Loc.areaHidden(p, c) ? 'none' : '';
      cpPreview();
    }
    function cpFillCity() {
      var p = $('cpProv').value, cs = Loc.cities(p), o = '';
      for (var i = 0; i < cs.length; i++) o += '<option value="' + esc(cs[i]) + '">' + esc(cs[i]) + '</option>';
      $('cpCity').innerHTML = o;
      cpFillArea();
    }
    function cpFillProv() {
      var ps = Loc.provs(cpTab), o = '';
      for (var i = 0; i < ps.length; i++) o += '<option value="' + esc(ps[i]) + '">' + esc(ps[i]) + '</option>';
      $('cpProv').innerHTML = o;
      cpFillCity();
    }
    function cpTabSync() {
      $('cpTabCn').classList.toggle('on', cpTab === 'cn');
      $('cpTabOt').classList.toggle('on', cpTab === 'ot');
      cpFillProv();
    }
    function cpPick() {
      var p = $('cpProv').value, c = $('cpCity').value;
      var an = Loc.areaHidden(p, c) ? '' : $('cpArea').value;
      var at = Loc.at(p, c, an) || Loc.at(p, c, '');
      return at ? { p: p, c: c, a: an, lat: at.lat, lon: at.lon } : null;
    }
    function cpPreview() {
      var k = cpPick();
      $('cpPrevName').textContent = k ? Loc.label(k.p, k.c, k.a) : '—';
      $('cpPrevCoord').textContent = k ? fmtLL(k.lat, k.lon) : '—';
    }
    function cpOpen() {
      if (!Loc || !Loc.ready) { toast('城市库没装上'); return; }
      openSheet(
        '<div class="bar"></div><h2>观测<b>位置</b></h2>' +
        '<div class="sub">内置城市库 · ' + Loc.count() + ' 个可选点，不联网也能用</div>' +
        '<div class="cptabs"><button id="cpTabCn" data-t="cn" class="on">中国大陆 · 港澳台</button>' +
        '<button id="cpTabOt" data-t="ot">海外</button></div>' +
        '<div class="cp3">' +
        '<label><i>省 / 国家</i><select id="cpProv"></select></label>' +
        '<label><i>市 / 地区</i><select id="cpCity"></select></label>' +
        '<label id="cpAreaRow"><i>区 县</i><select id="cpArea"></select></label>' +
        '</div>' +
        '<div class="cpprev"><span id="cpPrevName">—</span><b id="cpPrevCoord">—</b></div>' +
        '<div class="btnrow"><button class="btn" id="cpCancel">取消</button>' +
        '<button class="btn primary" id="cpOk">就用这里</button></div>'
      );
      /* 预选上次的位置 */
      var p0 = (S.settings.locPath || '').split('|');
      cpTab = (p0.length >= 2 && Loc.tabOf(p0[0]) === 'ot') ? 'ot' : 'cn';
      $('cpTabCn').addEventListener('click', function () { cpTab = 'cn'; cpTabSync(); });
      $('cpTabOt').addEventListener('click', function () { cpTab = 'ot'; cpTabSync(); });
      $('cpProv').addEventListener('change', cpFillCity);
      $('cpCity').addEventListener('change', cpFillArea);
      $('cpArea').addEventListener('change', cpPreview);
      $('cpCancel').addEventListener('click', closeSheet);
      $('cpOk').addEventListener('click', function () {
        var k = cpPick(); if (!k) return;
        setLoc(k.lat, k.lon, k.p + '|' + k.c + '|' + (k.a || ''));
        closeSheet();
        toast('观测点：' + Loc.label(k.p, k.c, k.a));
      });
      cpTabSync();
      if (p0.length >= 2) {
        if (Loc.provs(cpTab).indexOf(p0[0]) >= 0) { $('cpProv').value = p0[0]; cpFillCity(); }
        if (Loc.cities($('cpProv').value).indexOf(p0[1]) >= 0) { $('cpCity').value = p0[1]; cpFillArea(); }
        if (p0[2] && !Loc.areaHidden($('cpProv').value, $('cpCity').value)) {
          $('cpArea').value = p0[2]; cpPreview();
        }
      }
    }
    $('btnCity').addEventListener('click', cpOpen);

    /* 定位：拿到了就落到最近的区县；拿不到退到原生兜底，再不行才说失败 */
    function geoApply(lat, lon, how) {
      var n = (Loc && Loc.ready) ? Loc.nearest(lat, lon) : null;
      if (n && n.km < 300) {
        setLoc(n.lat, n.lon, n.p + '|' + n.c + '|' + (n.a || ''));
        toast((how || '') + '最近的城市：' + Loc.label(n.p, n.c, n.a) + '（约 ' + Math.round(n.km) + ' km）');
      } else {
        setLoc(lat, lon, '');
        toast(n ? (how || '') + '最近的参照点也有 ' + Math.round(n.km) + ' km，直接用原始坐标'
                : (how || '') + '已用当前位置');
      }
    }
    /* 原生兜底：MainActivity.Bridge.locate() 读「最后已知位置」，返回 "OK:纬度,经度" */
    function geoNative() {
      var B = window.Xyqimen;
      if (!B || !B.locate) return false;
      var r = '';
      try { r = B.locate(); } catch (e) { r = ''; }
      if (typeof r !== 'string' || r.indexOf('OK:') !== 0) return false;
      var p = r.slice(3).split(',');
      var la = parseFloat(p[0]), lo = parseFloat(p[1]);
      if (!isFinite(la) || !isFinite(lo)) return false;
      geoApply(la, lo, '系统位置：');
      return true;
    }
    $('btnGeo').addEventListener('click', function () {
      if (!navigator.geolocation) {
        if (geoNative()) return;
        toast('这个环境没有定位接口，直接从城市库里选吧');
        return;
      }
      toast('正在定位…');
      var settled = false;
      var timer = setTimeout(function () {
        if (!settled) toast('定位没回应 —— 可能是没开定位权限，先手动选个城市');
      }, 9000);
      navigator.geolocation.getCurrentPosition(function (pos) {
        settled = true; clearTimeout(timer);
        geoApply(pos.coords.latitude, pos.coords.longitude, '');
      }, function (e) {
        settled = true; clearTimeout(timer);
        if (geoNative()) return;
        var m = { 1: '定位权限被拒绝 —— 去系统设置给本应用开「位置」', 2: '拿不到位置信号', 3: '定位超时' }[e && e.code];
        toast(m || '定位失败');
      }, { enableHighAccuracy: false, timeout: 8000, maximumAge: 600000 });
    });
  }

  /* ================= 设置 → 数据：设置备份 / 导入（2026-12-07） =================
     设置只存在本机，清缓存/换机就没了。导出成 JSON（含背景图），导入时由
     store.js 做白名单与区间校验；这里只管文件读写和确认交互。
     ⚠ 体积提示**按需算**：settings 里可能有几 MB 的 dataURL，启动时 stringify 一遍不值。 */
  function initDataGroup() {
    var sizeEl = $('dataSize');
    function stamp(d) {
      return d.getFullYear() + ('0' + (d.getMonth() + 1)).slice(-2) + ('0' + d.getDate()).slice(-2)
        + '-' + ('0' + d.getHours()).slice(-2) + ('0' + d.getMinutes()).slice(-2);
    }
    function refreshSize() {
      if (!sizeEl) return;
      try {
        var n = S.exportText().length;
        sizeEl.textContent = '约 ' + (n < 1024 ? n + ' B' : Math.round(n / 1024) + ' KB');
      } catch (e) { sizeEl.textContent = ''; }
    }
    if (S.settings.setTab === 'data') refreshSize();

    function saveFile(text, name) {
      /* 包内优先走原生保存（MediaStore → 下载/星曜奇门），没有桥时退回浏览器下载 */
      if (window.Xyqimen && typeof window.Xyqimen.saveText === 'function') {
        var r = '';
        try { r = window.Xyqimen.saveText(name, text); } catch (e) { r = 'ERR:' + (e && e.message || e); }
        if (r && r.indexOf('OK:') === 0) { toast('已保存到「下载/星曜奇门」'); return; }
        toast('保存失败：' + String(r || '未知原因').replace(/^ERR:/, ''));
        return;
      }
      var blob = new Blob([text], { type: 'application/json' });
      var url = URL.createObjectURL(blob);
      var a = document.createElement('a');
      a.href = url; a.download = name;
      document.body.appendChild(a); a.click();
      setTimeout(function () { document.body.removeChild(a); URL.revokeObjectURL(url); }, 1500);
      toast('已导出 ' + name);
    }

    $('btnExportSet').addEventListener('click', function () {
      var text;
      try { text = S.exportText(); } catch (e) { toast('导出失败：设置读不出来'); return; }
      saveFile(text, '星曜奇门-设置-' + stamp(new Date()) + '.json');
    });

    $('btnImportSet').addEventListener('click', function () { $('setFile').click(); });

    $('setFile').addEventListener('change', function () {
      var f = this.files && this.files[0];
      this.value = '';                       /* 清掉，允许再次选同一个文件 */
      if (!f) return;
      if (f.size > 12 * 1024 * 1024) { toast('文件太大（超过 12 MB）'); return; }
      var reader = new FileReader();
      reader.onerror = function () { toast('文件读取失败'); };
      reader.onload = function () {
        var text = String(reader.result || ''), head = null;
        try { var d = JSON.parse(text); if (d && d.settings) head = d; } catch (e) {}
        if (!head) { toast('这不是星曜奇门的设置备份'); return; }
        openSheet('<div class="bar"></div><h2>导入<b>设置</b></h2>'
          + '<div class="sub">来自 ' + esc(head.version || '未知版本')
          + ' · 导出时间 ' + esc(head.exportedAt || '未知') + '</div>'
          + '<div class="fhint" style="margin:12px 0 16px">导入会覆盖当前全部设置'
          + '（主题、背景图、插件开关、观测点）。确定后页面会自动刷新。</div>'
          + '<div class="seg" style="margin:0 0 6px">'
          + '<button type="button" id="btnImportDo">导入并覆盖</button>'
          + '<button type="button" id="btnImportCancel">取消</button></div>');
        $('btnImportCancel').addEventListener('click', closeSheet);
        $('btnImportDo').addEventListener('click', function () {
          try { S.importSettings(text); }
          catch (e) { toast(e.message || '导入失败'); return; }
          var saved = S.saveSettings();
          closeSheet();
          toast(saved ? '已导入，正在刷新…' : '存储空间不足：背景图没存下');
          setTimeout(function () { location.reload(); }, 800);
        });
      };
      reader.readAsText(f);
    });

    /* 进入「数据」分段时再算体积（懒算，避免启动时序列化背景图） */
    $('setChips').addEventListener('click', function (e) {
      var b = e.target.closest('button');
      if (b && b.dataset.g === 'data') refreshSize();
    });
  }

  /** 收尾：首帧守卫放行前必须最后跑（切页、定时刷新、启动动画） */
  function initFinish() {
    syncMode();
    setView('home');
    if (!S.available) {
      setTimeout(function () { toast('提示：用 file:// 打开时浏览器禁止本地存储，设置本次会话有效'); }, 900);
    }
    setInterval(function () {
      /* 四层（日/月/年家）是用户在时间样件里选的日期，不能被「跟随当前时刻」覆盖 */
      if (state.layer !== 'shi' || state.mode !== 'time' || S.settings.mode !== 'now' || state.view !== 'home') return;
      setPickInput(nowParts());
      renderHome();
    }, 20000);
    document.addEventListener('visibilitychange', function () {
      if (!document.hidden && state.view === 'home') renderHome();
    });
    bootReveal();
  }

  function init() {
    initCommon();
    initHome();
    initCx();
    initPan();
    initSet();
    initDataGroup();
    initFinish();
  }

  /* ★ 首帧守卫的「放行」：init 跑完 + 字体就绪 → 隔两帧再整体亮出来。
     为什么需要它：浏览器会在 body 末尾那批脚本（cities.js 123KB、ui.js 152KB…）
     还在执行时就抢画第一帧 —— 那一帧只有静态栏目，init() 填充的时刻/四柱、
     以及下半屏的「起盘」大按钮与底栏都还没就位；紧接着字体到达又触发一次整页重排。
     两次绘制叠在一起，肉眼就是"先上半、后半截晚一点冒出来"。

     为什么隔两帧：守卫用的是 opacity:0，页面在隐藏态就已经绘制并光栅化过一遍
     （见 index.html 的注释），这里多等一帧只是让合成器把 rasters 收全；
     放行本身只改一个合成属性、不触发重绘 —— 所以亮出来的是一整帧，不会再分块。
     ⚠ 兜底两条：字体 700ms 内没就绪就直接放行；index.html 里另有一个 2s 的硬兜底。 */
  function bootReveal() {
    var html = document.documentElement;
    var shown = false;
    function done() {
      if (shown) return;
      shown = true;
      html.classList.remove('booting');
    }
    function reveal() {
      /* 双 rAF：第一帧把布局/合成提交完，第二帧才真正亮出来 */
      requestAnimationFrame(function () { requestAnimationFrame(done); });
    }
    var t = setTimeout(reveal, 700);
    try {
      if (document.fonts && document.fonts.ready) {
        document.fonts.ready.then(function () {
          clearTimeout(t); reveal();
        }, function () {
          clearTimeout(t); reveal();
        });
      } else {
        clearTimeout(t); reveal();
      }
    } catch (e) {
      clearTimeout(t); reveal();
    }
  }

  /* 给 Android 壳用：返回键先问这里。关掉弹层 / 退回主页都算"我处理了"。 */
  var lastBackHome = 0;          /* 主页「再按一次退出」防误触的时间戳 */
  function goBack() {
    /* 顺序 = 屏幕上的层级：裁剪 / 弹层 / 课页 → 当前页 → 首页退出。
       2026-11-10 审查项：裁剪层原来不在返回栈里，会让底页先被切走。 */
    var cropEl = $('cropper');
    if (cropEl && cropEl.classList.contains('on')) { closeCrop(); return 'crop'; }
    if ($('sheet') && $('sheet').classList.contains('on')) { closeSheet(); return 'sheet'; }
    if (cxPopOpen()) { closeCxPop(); return 'cxpop'; }      /* 串星课弹层先关 */
    if (state.view !== 'home') { setView('home'); return 'home'; }
    /* 主页：第一次返回只提示，2 秒内再按才真正退出（防误触） */
    var now = Date.now();
    if (now - lastBackHome < 2000) return '';
    lastBackHome = now;
    toast('再按一次退出');
    return 'home';
  }
  window.xyqimenBack = function () {
    return !!goBack();          /* 返回 true = 原生壳别退出 App */
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
