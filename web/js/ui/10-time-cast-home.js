  /* ------------------------------------------------------------------ 时间 */
  function nowParts() {
    var d = new Date();
    return { y: d.getFullYear(), m: d.getMonth() + 1, d: d.getDate(), h: d.getHours(), mi: d.getMinutes() };
  }
  function pickParts() {
    var v = $('dtPick').value;
    var m = v && v.match(/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/);
    if (!m) return null;
    return { y: +m[1], m: +m[2], d: +m[3], h: +m[4], mi: +m[5] };
  }
  /* 统一时间输入（2026-10-21）：
     · standardParts() —— 用户在统一「日期 + 时刻」样件里选的标准时；
     · currentParts()  —— 若开了真太阳时，按观测点经度 + 均时差换算后的地方时；
       四层 / 串星 / 阴盘都用它做地方时判断（时柱、日柱、日界）。 */
  function standardParts() {
    var p = pickParts() || nowParts();
    /* 与引擎/界面口径一致：1900–2100。手动往选择器里敲超范围也夹回来。 */
    p.y = Math.max(1900, Math.min(2100, p.y));
    return p;
  }
  function solarParts(p) {
    if (!S.settings.trueSolar) return p;
    var lon = +S.settings.lon;
    if (!isFinite(lon)) lon = 116.4;          /* 0° 是合法经度，不能用 || 兜底 */
    try { return window.TrueSolar.toTrueSolar(p, lon); }
    catch (e) { return p; }
  }
  function currentParts() { return solarParts(standardParts()); }
  /* 副行标记：真太阳时开启时，把「选择器里那个标准时」一并写出来，
     否则卡片大字是真太阳时、点开选择器却是标准时，两地时间容易让人以为选错了。 */
  function tsTag(p) {
    if (!S.settings.trueSolar) return '';
    /* 换行写「标准时」：一行里塞不下会折出「12:00）」这种半截括号 */
    return ' · 真太阳时\n标准时 ' + pad(p.h) + ':' + pad(p.mi);
  }
  /* 节气/立春是天文瞬间：用标准时转 UT 判断，不能拿真太阳时再减 8 小时 */
  function jdUTOf(p) {
    return window.Astro.julianDay(p.y, p.m, p.d, p.h + (p.mi || 0) / 60) - 8 / 24;
  }
  /* 公历 → 节气月（正月=1 … 腊月=12）与立春年 */
  var MONTH_CN = ['正', '二', '三', '四', '五', '六', '七', '八', '九', '十', '冬', '腊'];
  function solarMonthOf(p) {
    var s = window.Astro.seasonAt(jdUTOf(p));
    var mm = Math.floor((s.seasonID - 1) / 2) + 1;
    /* seasonAt 的返回值里没有 year：从节气起点反推北京日期（小寒/大寒在次年 1 月 = 上一年腊月） */
    var bj = window.Astro.fromJulian(s.startJD + 8 / 24);
    var y = bj.y;
    if (s.seasonID >= 23) y -= 1;
    return { y: y, m: mm, name: s.name, cn: MONTH_CN[mm - 1] };
  }
  function nianOf(p) {
    var jd = jdUTOf(p);
    var lichun = window.Astro.solarTermJD(p.y, 1);
    return jd < lichun ? p.y - 1 : p.y;
  }
  /* 某个节气月的起点（月家 ‹ › 翻月用）：返回该月起点节气的北京日期 */
  function solarMonthStart(y, m) {
    var id = 2 * m - 1;                    /* 立春=1, 惊蛰=3 … 小寒=23 */
    var termYear = (m === 12) ? y + 1 : y; /* 腊月起点小寒在次年 1 月 */
    var jd = window.Astro.solarTermJD(termYear, id);
    var bj = window.Astro.fromJulian(jd + 8 / 24);
    return { y: bj.y, m: bj.m, d: bj.d };
  }
  function fmtParts(p) { return p.y + '-' + pad(p.m) + '-' + pad(p.d) + ' ' + pad(p.h) + ':' + pad(p.mi); }
  /* 把一份时刻写进隐藏的选择器（点时刻卡弹出的那个输入框） */
  function setPickInput(p) {
    var el = $('dtPick');
    if (el) el.value = p.y + '-' + pad(p.m) + '-' + pad(p.d) + 'T' + pad(p.h) + ':' + pad(p.mi);
  }
  /* 打开原生时刻选择器。
     ★ 2026-10-21：原来靠一层 opacity:0 的 input 铺在「大时刻」上接点击，让浏览器自己弹。
       但 vivo / Android 16 的 WebView 点透明日期控件不弹（用户报「点时间栏无响应」），
       所以改成显式调用 —— showPicker() 优先（Chromium 99+，仍在用户手势里），
       不支持或抛 NotAllowedError 时退回 focus()+click()（程序化 click 照样触发原生选择器）。
       InvalidStateError = 选择器已经开着（原生点击先弹过），直接当成功，别重复开。 */
  function openTimePicker(el) {
    if (!el) return false;
    try {
      if (typeof el.showPicker === 'function') { el.showPicker(); return true; }
    } catch (e) {
      if (e && e.name === 'InvalidStateError') return true;
    }
    try { el.focus(); } catch (e) {}
    try { el.click(); } catch (e) {}
    return true;
  }

  /* --------------------------------------------------------- 起局（三种） */
  var LAYER_CN = { shi: '时家', ri: '日家', yue: '月家', nian: '年家' };
  /* 阴盘定局法（2026-11-02 用户升级）：阴盘从「起局方式」挪到设置 → 定局 → 定局法，
     成为拆补 / 置闰之外的第三档。选了它，时家的「此时刻 / 随机时刻」就按道家阴盘起局
     （数字定局 + 暗干，盘式开关对它无效）。
     ⚠ 自选局 / 随机一局是**手动指定局数**，定局法对它们无效 —— 跟拆补、置闰对自选局
       无效是同一条口径；四层（日/月/年家）也各走各的定局，不受这里影响。 */
  function yinJuOn() {
    return S.settings.juMethod === 'yin' && !flyMode() && state.layer === 'shi' && state.mode !== 'manual';
  }
  /* 盘式选项（星/门/神 各转/飞 + 星门顺逆 + 八神顺逆 + 阳遁神名） */
  /* 是不是飞盘（星/门/神 任一开了飞） */
  function flyMode() { return !!(S.settings.flyStar || S.settings.flyGate || S.settings.flyGod); }

  /* 八神名：'auto' 时按盘式走 —— 转盘用白虎·玄武、飞盘用勾陈·朱雀（两派各自主流） */
  function useGouChen() {
    var v = S.settings.gouChen;
    if (v === true || v === 'on') return true;
    if (v === false || v === 'off') return false;
    return flyMode();
  }

  function flyOpts() {
    return {
      fly: { star: !!S.settings.flyStar, gate: !!S.settings.flyGate, god: !!S.settings.flyGod },
      /* 星门和八神各走各的方向：星门默认一律顺飞，八神默认阳顺阴逆 */
      sgDir: S.settings.sgDir === 'yinyang' ? 'yinyang' : 'shun',
      godDir: S.settings.godDir === 'yang' ? 'yang' : 'yinyang',
      gouChen: useGouChen()
    };
  }
  /* ---------------------------------------------------------------- 顺逆提示
      「阳顺阴逆」和「永远顺」在**阳遁**下出来的是同一个盘 —— 这不是设置坏了。
      用户正是照着这一点说"设置无效"（当时手上还是手动起的阳遁局），所以这里把
      「本盘是什么遁、这一档现在实际按哪个方向布」直接写出来，省得靠猜。 */
  function panDirHints() {
    var pol = (state.chart && state.chart.ju) ? state.chart.ju.polarity : 0;
    var yang = pol > 0, yin = pol < 0;
    var noFly = !flyMode();                    /* 纯转盘：顺逆这两项本来就不参与排盘 */
    var sg = $('sgDirHint'), gd = $('godDirHint');
    if (sg) sg.textContent = noFly
      ? '星门飞法：盘式是转盘，这一格暂不影响盘面'
      : (yang ? '星门：本盘阳遁，两档结果相同（都是顺飞）'
              : (yin ? '星门：本盘阴遁，现在按' + (S.settings.sgDir === 'yinyang' ? '逆飞' : '顺飞') + '布'
                     : '星门飞法：阳遁两档相同，阴遁才分顺逆'));
    if (gd) gd.textContent = noFly
      ? '八神飞法：盘式是转盘，这一格暂不影响盘面'
      : (yang ? '八神：本盘阳遁，两档结果相同（都是顺飞）'
              : (yin ? '八神：本盘阴遁，现在按' + (S.settings.godDir === 'yang' ? '顺飞' : '逆飞') + '布'
                     : '八神飞法：阳遁两档相同，阴遁才分顺逆'));
  }


  /* 四层统一的时间输入（2026-10-21）：
       首页那张「日期 + 时刻」样件（#dtPick）就是唯一入口 ——
       时家取完整时刻、日家取日期（真太阳时后）、月家从日期算节气月、年家按立春换年。
       真太阳时只改「地方时」；节气/立春仍按标准时转 UT 判断（那是天文瞬间）。 */
  function buildChart() {
    var raw = standardParts();
    var p = solarParts(raw);
    /* 定局法选了「阴盘」：走道家阴盘（数字定局 + 暗干），盘式那些开关对它无效 */
    if (yinJuOn()) {
      var yc = castYinpan(p);
      if (yc) return yc;
    }
    if (state.layer !== 'shi') {
      var flo = flyOpts();
      if (state.layer === 'nian') return Q.castNian(nianOf(raw), flo);
      if (state.layer === 'yue') { var sm = solarMonthOf(raw); return Q.castYue(sm.y, sm.m, flo); }
      return Q.castRi(p.y, p.m, p.d, flo);
    }
    if (state.mode === 'manual') {
      var m = state.manual;
      return Q.castManual(m.polarity, m.cycle, (m.hourIdx % 10) + 1, (m.hourIdx % 12) + 1, flyOpts());
    }
    var fo = flyOpts(); fo.lateZi = S.settings.lateZi; fo.ju = S.settings.juMethod;
    return Q.cast(p.y, p.m, p.d, p.h, p.mi, fo);
  }
  /* 格局分析：合成盘（阴盘/心盘）也能分析（已补 ju.polarity 与 meta.fuYin/fanYin）。
     万一配方不全抛错，就退回空结构 —— 盘面渲染要读 analysis.byPal，置 null 会直接把整盘打崩。 */
  function safeAnalyze(c) {
    try { return P.analyze(c); } catch (e) { return { ge: [], byPal: {}, list: [] }; }
  }

  function placeStars() {
    /* 三层（日/月/年家）没有"某一刻"，按地平方位入宫的星曜无从谈起，一律不排。
       ★ 2026-10-07 用户：**阴盘也不加星曜**（原来其实是在排的，他以为没排）——
         顺手把导出图也带一致：截图吃的就是 state.starMap，这里置空两边就都不会画。 */
    /* ★ 2026-10-21 用户：紫微插件开着时**默认把星曜抵掉**（两者抢同一块底部位置）。
       只影响渲染，不改「显示星曜」这个设置 —— 插件一关，星曜自己回来。
       2026-11-02 用户：**长生尺（sxm）也禁用星曜** —— 它走 flags.noStars（只抵星曜、不独占其他插件）。 */
    if (state.layer !== 'shi' || !state.chart || state.chart.manual || !S.settings.starsOn
        || state.chartSub === 'yin' || Plugins.anyExclusive()
        || Plugins.flagOn('noStars')) { state.starMap = null; return; }
    var la = +S.settings.lat, lo = +S.settings.lon;
    if (!isFinite(la)) la = 39.9;              /* 0° 纬/经是合法值，不能用 || 兜底 */
    if (!isFinite(lo)) lo = 116.4;
    try { state.starMap = Stars.place(state.chart, la, lo); }
    catch (e) { state.starMap = null; }
  }

  /* ------------------------------------------------------------ 主页预览 */
  /* 时间状态（2026-11-10 用户定版）：不再在时间卡里单占一行。
     选过时刻时，下面那排分段的「此时刻」直接变成「返回时」——
     状态和回到现在的入口合成一处；点它本来就会把时间重置为当前时刻。 */
  function syncTimeSeg() {
    var seg = $('segMode3');
    if (!seg) return;
    var b = seg.querySelector('button[data-m="time"]');
    if (!b) return;
    var back = S.settings.mode === 'pick' && state.mode === 'time';
    var label = back ? '返回时' : '此时刻';
    if (b.textContent !== label) b.textContent = label;
    b.setAttribute('aria-label', back ? '返回当前时刻' : '按此时间起盘');
  }
  function renderHome() {
    syncModeGate();
    var c;
    try { c = buildChart(); } catch (e) { return; }
    syncTimeSeg();
    if (state.layer !== 'shi') {
      /* 四层统一时间（2026-10-21）：时间卡显示同一张「日期 + 时刻」样件，
         副行写清楚这一层从它换算出什么（节气月 / 立春年 / 日柱）。 */
      var raw = standardParts();
      var pl = solarParts(raw);
      $('homeTime').textContent = fmtParts(pl);
      if (state.layer === 'yue') {
        var sm = solarMonthOf(raw);
        $('homePillars').textContent = LAYER_CN[state.layer] + '　节气月：' + sm.cn + '月（' + sm.name + '后）';
      } else if (state.layer === 'nian') {
        $('homePillars').textContent = LAYER_CN[state.layer] + '　立春年：' + nianOf(raw);
      } else {
        $('homePillars').textContent = LAYER_CN[state.layer] + '　' + c.ju.fuTou;
      }
      $('homeSub').textContent = c.ju.juText + ' · ' + c.meta.zhiFuStar + '值符 · ' + c.meta.zhiShiGate + '值使'
        + tsTag(raw);
      return;
    }
    var g = c.calendar.ganzhi;
    if (state.mode === 'manual') {
      $('homeTime').textContent = '自选局';
      $('homePillars').textContent = g.hour + '时';
      /* 自选局不取时刻，别标「真太阳时」 */
      $('homeSub').textContent = c.ju.juText + ' · 值符' + c.meta.zhiFuStar + ' 值使' + c.meta.zhiShiGate;
    } else if (state.mode === 'random') {
      /* 2026-10-21：点「随机」不再立刻抽、也不把时间栏换掉 ——
         这里照常显示当前时刻，真正随机发生在点「起盘」那一刻。 */
      var pr = currentParts();
      $('homeTime').textContent = fmtParts(pr);
      $('homePillars').textContent = g.year + '年 ' + g.month + '月 ' + g.day + '日 ' + g.hour + '时';
      $('homeSub').textContent = '随机 · ' + (state.randKind === 'ju' ? '随机一局' : '随机时刻') + ' · 点「起盘」生效'
        + tsTag(standardParts());
    } else {
      var p = currentParts();
      $('homeTime').textContent = fmtParts(p);
      $('homePillars').textContent = g.year + '年 ' + g.month + '月 ' + g.day + '日 ' + g.hour + '时';
      /* 阴盘（定局法选它时）：副行先标一笔，免得用户以为还是普通时家盘 */
      $('homeSub').textContent = (c.yinpan ? '阴盘 · ' : '')
        + '农历' + c.calendar.lunarText + ' · ' + c.calendar.seasonText + ' · ' + c.ju.juText
        + tsTag(standardParts());
    }
  }

  /* ---------------------------------------------------------------- 起盘 */
  /* 盘数据重算（不含切页、不含量尺寸） */
  function rebuildChartData() {
    state.chart = buildChart();
    state.analysis = safeAnalyze(state.chart);
    placeStars();
    /* 阴盘 / 心盘是合成盘：chartSub 跟着盘本身的标记走。
       设置页把定局法从「阴盘」改回拆补 / 置闰时走的是 recastQuiet（不经 castChart），
       不在这里补一手，盘面样式就会跟实际盘对不上（拿的是普通盘、却按阴盘渲染）。 */
    if (state.chart) {
      if (state.chart.xinpan) state.chartSub = 'xin';
      else if (state.chart.yinpan) state.chartSub = 'yin';
      else if (state.chartSub === 'yin' || state.chartSub === 'xin') state.chartSub = 'pan';
    }
  }

  /* ★ 悄悄重排：**不切页、不碰滚动位置**。
     设置页里改盘式 / 顺逆 / 定局法 / 晚子时时用它。
     原先这些地方走的是 castChart()（内含 setView），而 setView 末尾有一句
     `$('scroll').scrollTop = 0` —— 于是设置页每点一下都会"刷新一下、弹回顶部"，
     用户反馈体验差。设置页原地不动、盘在后台重排，才是对的。
     ⚠ 这里量不出真实尺寸（盘面藏着），所以不指望它把盘定下来；
       任何"进盘面"的路径都走 castChart()，那时 setView 之后 renderChart 会按屏幕重量。 */
  function recastQuiet() {
    rebuildChartData();
    syncLayerHead();
    renderChart();
    panDirHints();                 /* 换了盘，顺逆提示跟着换 */
  }

  function castChart() {
    /* ★ 心盘只属于时家：四层（日/月/年家）即使之前停在心盘，也要按普通盘起 */
    if (state.layer === 'shi' && state.mode === 'xin') { xpEnter(); return; }
    state.chartSub = yinJuOn() ? 'yin' : 'pan';
    rebuildChartData();
    setView('chart');              /* ★ 先切页再量尺寸：renderChart 里那次 fitPan 才量得准 */
    syncLayerHead();
    renderChart();
    panDirHints();
    requestAnimationFrame(fitPan);
  }
  /* 随机：2026-10-21 起**点「起盘」才抽**（用户：随机的一瞬间要在起盘那一下）。
     面板里两个按钮只负责选类型：不立即起盘、不替换时间卡。 */
  function setRandKind(k) {
    state.randKind = (k === 'ju') ? 'ju' : 'time';
    $('btnRandTime').classList.toggle('on', state.randKind === 'time');
    $('btnRandJu').classList.toggle('on', state.randKind === 'ju');
    renderHome();
    toast(state.randKind === 'ju' ? '随机一局：点「起盘」生效' : '随机时刻：点「起盘」生效');
  }
  function onCast() {
    /* 随机只属于时家：四层（日/月/年家）即使之前停在随机模式，也要按层起盘 */
    if (state.layer === 'shi' && state.mode === 'random') { castRandom(); return; }
    castChart();
  }
  function castRandom() {
    if (state.randKind === 'ju') {
      state.mode = 'manual'; syncMode();
      /* 三处全走共享 RNG（原来用的是内置伪随机 —— V8 的 xorshift，不是物理熵，取模还带偏） */
      state.manual.polarity = RNG.u32in(2) ? 1 : -1;   /* 阳遁 / 阴遁 各 50% */
      state.manual.cycle = 1 + RNG.u32in(9);           /* 一 ~ 九局，各 1/9 */
      state.manual.hourIdx = RNG.u32in(60);            /* 六十甲子，各 1/60 */
      syncManual();
      castChart();
      toast('随机一局：' + state.chart.ju.juText + ' ' + state.chart.calendar.ganzhi.hour + '时');
      return;
    }
    var span = Date.UTC(2100, 0, 1) - Date.UTC(1950, 0, 1);
    /* 跨度 ≈ 4.7e12 ms，远超 2^32 —— u32in 不够，必须用 53 位无偏 double */
    var d = new Date(Date.UTC(1950, 0, 1) + RNG.dbl() * span);
    var p = { y: d.getUTCFullYear(), m: d.getUTCMonth() + 1, d: d.getUTCDate(), h: d.getUTCHours(), mi: d.getUTCMinutes() };
    S.settings.mode = 'pick'; S.saveSettings();
    syncNowPick(); setPickInput(p);
    state.mode = 'time'; syncMode();
    castChart();
    toast('随机时刻：' + fmtParts(p));
  }
