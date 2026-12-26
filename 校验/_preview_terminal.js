/* 终端插件 · 真实 index.html → 打开插件开关 → 点击截图 → 捕获传给原生桥的 PNG
 * 用法：
 *   NODE_PATH=/root/.dsh/profiles/web/node_modules node 校验/_preview_terminal.js [outDir]
 * 默认输出：/sdcard/Download/DSH-Go/终端插件-黑客预览/
 */
const { chromium } = require('playwright-core');
const fs = require('fs');
const path = require('path');

const EXE = process.env.CHROME_SHELL ||
  '/root/.cache/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-linux-arm64/chrome-headless-shell';
const ROOT = path.resolve(__dirname, '..');
const PAGE = 'file://' + path.join(ROOT, 'web', 'index.html');
const OUT = process.argv[2] || '/sdcard/Download/DSH-Go/终端插件-黑客预览';
const WHEN = process.env.WHEN || '2026-12-14T22:22';
fs.mkdirSync(OUT, { recursive: true });

(async () => {
  const browser = await chromium.launch({ executablePath: EXE, args: ['--allow-file-access-from-files', '--no-sandbox'] });
  const page = await browser.newPage({ viewport: { width: 390, height: 900 } });
  const errs = [];
  page.on('pageerror', e => errs.push('pageerror: ' + String(e)));
  page.on('console', m => { if (m.type() === 'error') errs.push('console: ' + m.text().slice(0, 200)); });
  await page.goto(PAGE);
  await page.waitForTimeout(1200);
  await page.evaluate(t => {
    const el = document.getElementById('dtPick');
    el.value = t; el.dispatchEvent(new Event('change', { bubbles: true }));
  }, WHEN);
  await page.click('#btnCast');
  await page.waitForTimeout(900);

  /* 走真实的「设置 → 插件」开关 */
  await page.evaluate(() => { const b = document.querySelector('.tabbar button[data-view="set"]'); if (b) b.click(); });
  await page.waitForTimeout(300);
  await page.evaluate(() => document.querySelector('#setChips button[data-g="plugin"]').click());
  await page.waitForTimeout(200);
  await page.locator('#pluginList .pk-row[data-pk="terminal"] .pk-sw').click();
  await page.waitForTimeout(350);
  await page.evaluate(() => document.fonts.ready);

  const info = await page.evaluate(() => {
    const A = window.App;
    const po = window.Plugins.posterOwner();
    return {
      time: A.state.chart.input,
      ju: A.state.chart.ju.juText,
      pillars: A.state.chart.calendar.ganzhi,
      stars: A.state.starMap ? A.state.starMap.all.length : 0,
      enabled: window.Plugins.enabled('terminal'),
      posterOwner: po && po.id
    };
  });
  if (!info.enabled || info.posterOwner !== 'terminal') {
    throw new Error('终端插件未启用或未接管 poster：' + JSON.stringify(info));
  }

  const r = await page.evaluate(async () => {
    const state = window.App.state;
    // 读取文字实际落点，防止南北反转、东西镜像或卦名跟着罗盘倒置。
    const proto = CanvasRenderingContext2D.prototype;
    const original = proto.fillText, pos = {};
    let cv;
    try {
      proto.fillText = function (text, ...args) {
        if ('离坎震兑午子卯酉'.includes(text) && text.length === 1 && !pos[text]) {
          pos[text] = this.getTransform();
        }
        return original.call(this, text, ...args);
      };
      cv = window.Plugins.poster(state.chart, state.analysis, state.starMap, {});
    } finally {
      proto.fillText = original;
    }
    for (const [s,n,e,w] of ['离坎震兑', '午子卯酉']) {
      if (!(pos[s].f < pos[n].f && pos[e].e < pos[w].e &&
          [s,n,e,w].every(key => pos[key].a > 0 && Math.abs(pos[key].b) < 0.001))) {
        throw new Error('罗盘应上南下北、左东右西，字面朝上');
      }
    }
    if (!cv || cv.width !== 2000 || cv.height !== 2740) throw new Error('终端画布尺寸异常');
    const url = await new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error('截图未到达原生桥')), 5000);
      window.Xyqimen = { saveImage(png) { clearTimeout(timer); resolve(png); return 'OK'; } };
      document.getElementById('btnShot').click();
    });
    if (url !== cv.toDataURL('image/png')) throw new Error('截图结果与终端插件不一致');
    return { url, w: cv.width, h: cv.height };
  });
  const file = path.join(OUT, '终端-星曜罗盘.png');
  fs.writeFileSync(file, Buffer.from(r.url.split(',')[1], 'base64'));
  console.log('终端插件已接管 posterOwner，画布 ' + r.w + 'x' + r.h + ' -> ' + file);
  console.log('data:', JSON.stringify(info));
  await browser.close();
  if (errs.length) { console.log('页面报错：\n' + errs.join('\n')); process.exit(1); }
  console.log('样张目录：' + OUT);
})();
