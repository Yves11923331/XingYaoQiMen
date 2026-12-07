  /* ---------------------------------------------------------------- 背景图 */
  /* App 背景（"透明背景"）：铺在 body 上；各层实底在 CSS 里换成半透，
     盘面自己留给"不透明度"那一档控制。 */
  function applyBackground() {
    var root = document.documentElement;         /* ★ 类挂在 html 上：head 里的抢跑脚本也能加 */
    if (S.settings.bgImage) {
      root.style.setProperty('--app-bg-img', "url('" + S.settings.bgImage + "')");
      root.classList.add('bg-custom');
    } else {
      root.style.setProperty('--app-bg-img', 'none');
      root.classList.remove('bg-custom');
    }
    var sc = Math.max(0, Math.min(90, S.settings.bgScrim == null ? 70 : S.settings.bgScrim));
    root.style.setProperty('--app-scrim', (sc / 100).toFixed(2));
    var sv = $('scrimVal'); if (sv) sv.textContent = sc + '%';
    var rs = $('rngScrim'); if (rs) { rs.value = sc; syncRange(rs); }
    syncBgFold();
    var st = $('bgStrip');
    if (st) {
      st.style.backgroundImage = S.settings.bgImage ? "url('" + S.settings.bgImage + "')" : '';
      st.classList.toggle('has', !!S.settings.bgImage);
    }
    var rt = $('rendStrip');
    if (rt) {
      rt.style.backgroundImage = S.settings.rendImage ? "url('" + S.settings.rendImage + "')" : '';
      rt.classList.toggle('has', !!S.settings.rendImage);
    }
    var r2 = $('rendStrip2');          /* 串星课那张 */
    if (r2) {
      r2.style.backgroundImage = S.settings.rendImageLesson ? "url('" + S.settings.rendImageLesson + "')" : '';
      r2.classList.toggle('has', !!S.settings.rendImageLesson);
    }
  }

  /* 「盘面外观」卡：默认收起，标题右侧给一句当前状态，点标题展开/收起 */
  function syncBgFold() {
    var card = $('cardBg'); if (!card) return;
    card.classList.toggle('closed', !S.settings.uiBgOpen);
    var n = (S.settings.bgImage ? 1 : 0) + (S.settings.rendImage ? 1 : 0)
      + (S.settings.rendImageLesson ? 1 : 0);
    var sum = $('bgSum');
    if (sum) {
      sum.textContent = (n ? '背景 ' + n + ' 张' : '未设背景') +
        ' · 遮罩 ' + (S.settings.bgScrim == null ? 70 : S.settings.bgScrim) + '%' +
        ' · 透明度 ' + S.settings.opacity + '%' +
        ' · 上移 ' + (S.settings.liftPct || 0) + '%';
    }
  }

  /* 当前屏幕的宽高比（App 背景要铺满竖屏，按它裁）。WebView 里 innerWidth/Height 就是屏；
     取不到就退回一个常见的手机比例。 */
  /* App 背景壁纸的比例：优先原生物理屏（含状态栏/导航栏的完整屏 = 全面屏真实比例），
     拿不到再回退视口。全面屏手机的视口不含系统栏，innerHeight 偏矮 → 比例会矮成"非全面屏"。 */
  function screenAspect() {
    try {
      if (window.Xyqimen && window.Xyqimen.screenSize) {
        var s = window.Xyqimen.screenSize();
        var m = s && /^(\d+)x(\d+)$/.exec(s);
        if (m && +m[2] > 0) return +m[1] / +m[2];
      }
    } catch (e) {}
    var w = window.innerWidth || 0, h = window.innerHeight || 0;
    if (!w || !h || h <= w) return 393 / 852;
    return w / h;
  }
  /* 壁纸比例预设（竖屏宽/高）：横屏说法 16:9 等 → 竖屏 9/16 … */
  var BG_ASPECT = { '16:9': 9 / 16, '18:9': 9 / 18, '19.5:9': 9 / 19.5, '20:9': 9 / 20, '21:9': 9 / 21 };
  function bgAspectValue() {
    var a = S.settings.bgAspect || 'auto';
    if (a === 'auto') return screenAspect();
    if (BG_ASPECT[a]) return BG_ASPECT[a];
    var v = parseFloat(a);
    return v > 0 ? v : screenAspect();
  }

  /* ---------------------------------------------------------------- 裁剪浮层
     没有外部依赖：舞台是定比例的框，图在里面 cover + translate/scale，
     完成后把可见区域那块的源矩形画进 canvas 导出。 */
  var crop = { img: null, aspect: 1, onDone: null, tx: 0, ty: 0, zoom: 1, sw: 0, sh: 0, base: 1, outW: 1000, who: '' };

  /* 裁剪界面里的壁纸比例条 —— 只在「App 背景」裁剪时显示（设置页不再放这项）。
     选中的比例存进 S.settings.bgAspect，下次进来默认沿用。 */
  var cropAspectEls = null;
  function setupCropAspects() {
    if (cropAspectEls) return;
    var seg = $('cropAspects');
    if (!seg) return;
    var input = $('cropAspectCustom'), row = $('cropAspectCustomRow');
    cropAspectEls = { btns: seg.querySelectorAll('button'), input: input, row: row };
    var apply = function (val) {
      crop.aspect = val; cropLayout();
      var outH = Math.round(crop.outW / val);
      var shp = $('cropShape');
      if (shp) shp.textContent = (crop.who ? crop.who + '　' : '') + (val >= 1 ? '横 ' : '竖 ')
        + crop.outW + ' × ' + outH + '　· 框内就是要出的那一块';
    };
    cropAspectEls.btns.forEach(function (b) {
      b.addEventListener('click', function () {
        if (b.dataset.v === 'custom') {
          var cv = parseFloat(input.value) || 0.45;
          S.settings.bgAspect = String(cv);
        } else {
          S.settings.bgAspect = b.dataset.v;
        }
        S.saveSettings();
        syncCropAspects();
        apply(bgAspectValue());
      });
    });
    input.addEventListener('input', function () {
      var v = parseFloat(this.value);
      if (v > 0) { S.settings.bgAspect = String(v); S.saveSettings(); apply(v); }
    });
  }
  function syncCropAspects() {
    if (!cropAspectEls) return;
    var a = S.settings.bgAspect || 'auto';
    var isCustom = !(a === 'auto' || BG_ASPECT[a]);
    cropAspectEls.btns.forEach(function (b) { b.classList.toggle('on', isCustom ? b.dataset.v === 'custom' : b.dataset.v === a); });
    cropAspectEls.row.style.display = isCustom ? '' : 'none';
    if (isCustom) cropAspectEls.input.value = a;
  }

  function cropLayout() {
    if (!crop.img) return;
    var availW = Math.min(window.innerWidth - 24, 460);
    /* 动态扣掉顶部栏、比例条、自定义输入、底部栏 —— 加了比例条后再用写死的 200
       会把裁剪框算得比实际可用空间大，20:9 这种瘦比例直接把底部/顶部顶出屏幕。 */
    var top = document.querySelector('.crop-top');
    var ca = $('cropAspects');
    var cc = $('cropAspectCustomRow');
    var bot = document.querySelector('.crop-bottom');
    var used = (top ? top.offsetHeight : 0) + (ca ? ca.offsetHeight : 0)
      + (cc && cc.style.display !== 'none' ? cc.offsetHeight : 0)
      + (bot ? bot.offsetHeight : 0);
    var availH = window.innerHeight - used - 12;
    var sw = availW, sh = sw / crop.aspect;
    if (sh > availH) { sh = availH; sw = sh * crop.aspect; }
    crop.sw = sw; crop.sh = sh;
    var st = $('cropStage');
    st.style.width = Math.round(sw) + 'px';
    st.style.height = Math.round(sh) + 'px';
    crop.base = Math.max(sw / crop.img.naturalWidth, sh / crop.img.naturalHeight);
    cropApply();
  }
  function cropApply() {
    if (!crop.img) return;
    var im = $('cropImg'), s = crop.base * crop.zoom;
    var dw = crop.img.naturalWidth * s, dh = crop.img.naturalHeight * s;
    var mx = Math.max(0, (dw - crop.sw) / 2), my = Math.max(0, (dh - crop.sh) / 2);
    crop.tx = Math.max(-mx, Math.min(mx, crop.tx));
    crop.ty = Math.max(-my, Math.min(my, crop.ty));
    im.style.width = dw + 'px';
    im.style.height = dh + 'px';
    im.style.left = 'calc(50% + ' + crop.tx + 'px)';
    im.style.top = 'calc(50% + ' + crop.ty + 'px)';
  }
  function cropCollect() {
    if (!crop.img) return '';
    var s = crop.base * crop.zoom;
    var srcW = crop.sw / s, srcH = crop.sh / s;
    var sx = crop.img.naturalWidth / 2 - crop.tx / s - srcW / 2;
    var sy = crop.img.naturalHeight / 2 - crop.ty / s - srcH / 2;
    /* 出图。localStorage 配额有限（两张背景图要一起塞进去），
       所以编码后按体积自动降档重来 —— 宁可小一点，也不能存不下。 */
    var outW = crop.outW, outH = Math.round(outW / crop.aspect);
    var LIMIT = 900000;                         /* dataURL 字符数；保守取值，留一半给第二张 */
    var url = '';
    for (var k = 0; k < 4; k++) {
      var cv = document.createElement('canvas');
      cv.width = Math.max(2, Math.round(outW));
      cv.height = Math.max(2, Math.round(outH));
      var ctx = cv.getContext('2d');
      ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, cv.width, cv.height);
      ctx.drawImage(crop.img, sx, sy, srcW, srcH, 0, 0, cv.width, cv.height);
      try { url = cv.toDataURL('image/jpeg', 0.86 - k * 0.12); }
      catch (e) { try { url = cv.toDataURL(); } catch (e2) { return ''; } }
      if (url.length <= LIMIT) break;
      outW *= 0.72; outH *= 0.72;
    }
    return url;
  }
  function openCrop(file, aspect, title, outW, onDone, who) {
    if (!file) return;
    var fr = new FileReader();
    fr.onload = function () {
      var img = new Image();
      img.onload = function () {
        crop.img = img; crop.aspect = aspect; crop.onDone = onDone; crop.who = who;
        crop.tx = 0; crop.ty = 0; crop.zoom = 1; crop.outW = outW;
        $('cropTitle').textContent = title;
        $('cropZoom').value = 100;
        syncRange($('cropZoom'));
        $('cropImg').src = img.src;
        var outH = Math.round(outW / aspect);
        var shp = $('cropShape');
        if (shp) {
          /* 明确写出"这是哪一种、什么形状"：三种用途三种框，别再看着都一样 */
          shp.textContent = (who ? who + '　' : '') + (aspect >= 1 ? '横 ' : '竖 ')
            + outW + ' × ' + outH + '　· 框内就是要出的那一块';
        }
        /* 壁纸比例条：只在「App 背景」裁剪时给（设置页已移除） */
        setupCropAspects();
        var ca = $('cropAspects');
        if (ca) {
          ca.style.display = (who === 'App 背景') ? '' : 'none';
          if (who === 'App 背景') syncCropAspects();
        }
        $('cropper').classList.add('on');
        cropLayout();
        pushModal($('cropper'));      /* 焦点进裁剪层；返回键 / Esc 由 closeCrop 收口 */
      };
      img.onerror = function () { toast('这张图读不出来'); };
      img.src = fr.result;
    };
    fr.readAsDataURL(file);
  }
  /* 关裁剪层：清临时状态 + 摘焦点，统一走这里（取消键、完成键、返回键、Esc 都用它）。
     2026-11-10 审查项：返回键原来没接裁剪层，会出现"底页切走了、裁剪还盖着"。 */
  function closeCrop() {
    crop.img = null;
    var c = $('cropper');
    if (!c) return false;
    var was = c.classList.contains('on');
    c.classList.remove('on');
    popModal(c);
    return was;
  }

  /* ---------------------------------------------------------------- 主题 */
  function applyTheme() {
    document.documentElement.setAttribute('data-theme', S.settings.theme);
    var colors = { blue: '#080c16', slate: '#080f0d', brown: '#120c08', white: '#ffffff' };
    var col = colors[S.settings.theme] || '#ffffff';
    var meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', col);
    /* 顺手把当前底色告诉原生壳：WebView 自己的底色原来是写死的素白，
       深色主题启动时会从浅闪到深。存下来，下次启动就按这个铺底。 */
    try { if (window.Xyqimen && window.Xyqimen.setShellBg) window.Xyqimen.setShellBg(col); } catch (e) {}
  }
  function renderSwatches() {
    $('swatches').innerHTML = S.THEMES.map(function (t) {
      return '<button class="swatch sw-' + t.key + (S.settings.theme === t.key ? ' on' : '') + '" data-t="' + t.key + '">' +
        '<i></i>' + t.name + '</button>';
    }).join('');
    Array.prototype.forEach.call($('swatches').querySelectorAll('.swatch'), function (b) {
      b.addEventListener('click', function () {
        S.settings.theme = b.dataset.t;
        S.saveSettings();
        applyTheme(); renderSwatches();
        if (state.chart) renderPan();
      });
    });
  }
  function cycleTheme() {
    var keys = S.THEMES.map(function (t) { return t.key; });
    var i = keys.indexOf(S.settings.theme);
    var n = keys[(i + 1) % keys.length];
    S.settings.theme = n;
    S.saveSettings();
    applyTheme(); renderSwatches();
    if (state.chart) renderPan();
    toast('主题：' + S.THEMES[(i + 1) % keys.length].name);
  }

  /* ================================================================ 串星（小六壬·加干 / 加星）
   * 2026-11-13 整体换口径（原「奇门·加干」那套九星取星逻辑已整段删除，含「甲不上盘」）：
   *   天宫 / 地宫 / 人宫 ＝ 报数前三数**连根**数到的六神（大安·留连·速喜·赤口·小吉·空亡）
   *   第四数 ＝ 天干（1 甲 … 10 癸；0 与 10 → 癸、11 → 甲）；六亲 ＝ 六神五行 对 天干五行
   *   另有一套**九星**译法：同一组四数、同一段连根，1 天蓬 … 9 天英（不用阳顺阴逆）。
   * 口径唯一依据 校验/串星课-规则口径-20261113.md；算法全在 web/js/cx.js（window.CX），
   * 这一段只管「读数 / 落成课 / 画出来 / 记偏好」，一个数都不在这里算。
   *
   * ⚠ 四件最容易写错的事：
   *   ① **甲就是 1** —— 旧代码 `if (hs === 1) hs = c.meta.hourLead`（甲不上盘）已删除；
   *   ② 切译法**不重算四数**：同一组四数在新表里重读一遍，三宫名与六亲一起原位交叉淡变
   *      （见 setCxMode）。⚠ 六亲**会跟着变**，而且必须变 —— 六亲＝liuQin(该宫符号五行, 天干五行)，
   *      六神与九星同一宫位的五行本就不同（大安木 / 天蓬水），锁死六亲等于用错的五行去修饰对的符号。
   *      真正不变的是四数与天干；新六亲恒等于「用新表重算」的结果（口径表 §4）。
   *   ③ 时间档的四数走 CX.numsFromChart(chart)，读**这一盘的 calendar**，不拿公历重算
   *      —— 真太阳时 / 晚子时 / 闰月都在 calendar 里，重算必跟盘面对不上；
   *   ④ 空亡虽授土（与留连同色），课页上**单独一档**：只压灰、不加线（用户 2026-11-13 两轮拍板）。
   * ============================================================== */
  var CX_LB = ['天宫', '地宫', '人宫', '天干'];
  var CX_IN = ['cxN0', 'cxN1', 'cxN2', 'cxN3'];
  var CX_FIELD_RE = /^\d{1,2}$/;         /* 口径表 §8：只拦空 / 非数字 / 负数 / ≥3 位 */
