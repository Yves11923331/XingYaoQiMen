/* ============================================================================
 * version.js —— 星曜奇门 · **唯一版本真源**（2026-12-07）
 * ----------------------------------------------------------------------------
 * 以前版本号要手改两处（app/build_xingyao.py 的 VER/CODE + AndroidManifest.xml），
 * 漏一处就会打出「包名是对的、关于里还是旧版」或者覆盖安装不生效的包。
 *
 * 现在只改这一行；`python3 app/build_xingyao.py` 会：
 *   1) 读这里的 name / version / code；
 *   2) 把它们**回写**到 app/android/AndroidManifest.xml（versionCode / versionName）；
 *   3) 用 version 命名产物、打「关于」里的版本串（运行时读 window.XYQ_VER）。
 * 门禁 `校验/_check_version.js` 会拦住「改了 version.js 但 Manifest 没同步」的中间态。
 *
 * ⚠ 写法（单引号字符串、这三个键名）被打包脚本和门禁用正则读，别改成计算表达式。
 * ========================================================================== */
window.XYQ_VER = {
  name: '星曜奇门',
  version: '3.5.0',
  code: 255
};
