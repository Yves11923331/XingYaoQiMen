#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""星曜奇门 · 方案 A 半原生壳 独立构建脚本

在 app/ 下工作（方案A 壳已转正，取代旧壳）：
  · 壳源码：./android/
  · 前端真源：../web/（只读取、复制，绝不修改）
  · 密钥：../密钥/xingyaoqimen.jks（自备签名密钥，见仓库根 README）
  · 产物：./out/星曜奇门-<ver>.apk

工具链沿用正版链：aapt + ecj + r8(D8) + zipalign + apksigner。
"""
import os, re, shutil, subprocess, sys, glob, zipfile

BASE = os.path.dirname(os.path.abspath(__file__))
ANDROID = os.path.join(BASE, 'android')
WWW_SRC = os.path.abspath(os.path.join(BASE, '..', 'web'))          # 星曜奇门/web
BUILD = os.path.join(BASE, 'build')
OUT = os.path.join(BASE, 'out')
KS_SRC = os.path.abspath(os.path.join(BASE, '..', '密钥', 'xingyaoqimen.jks'))
KS_PASS_FILE = os.path.abspath(os.path.join(BASE, '..', '密钥', '密码.txt'))
ANDROID_JAR_SRC = '/root/at/android.jar'
ECJ = '/root/dl/ecj.jar'
D8 = '/root/at/r8.jar'          # r8 9.5.26，含 D8（比旧 d8 兼容性更好）
AAPT = '/usr/bin/aapt'
ZIPALIGN = '/usr/bin/zipalign'
APKSIGNER_JAR = '/usr/share/java/apksigner.jar'
AT = '/root/at'

# 版本不再写在这里：唯一真源是 web/js/version.js，打包时读出来并回写 Manifest。
VERSION_FILE = os.path.join(WWW_SRC, 'js', 'version.js')
PKG, ALIAS = 'com.momen.xingyaoqimen', 'xingyao'
MIN_SDK, TARGET_SDK = 29, 34

EXCLUDE_PREFIX = '设计-'   # 设计稿不进包

ENV = dict(os.environ, LANG='C.UTF-8', LC_ALL='C.UTF-8')


def run(cmd, cwd=None, quiet=False):
    p = subprocess.run(cmd, cwd=cwd, env=ENV, capture_output=True, text=True)
    if p.returncode != 0:
        print('!! 命令失败:', ' '.join(cmd))
        print(p.stdout[-3000:]); print(p.stderr[-3000:])
        sys.exit(1)
    if not quiet and (p.stdout.strip() or p.stderr.strip()):
        for line in (p.stdout + p.stderr).strip().splitlines()[-4:]:
            print('   ', line)
    return p


def read_version():
    """读唯一版本真源 web/js/version.js。

    为什么不再放在这个脚本里：以前 VER/CODE 在构建脚本、versionCode/Name 在 Manifest，
    两处手改，漏一处就打出版本号错的包（00-接手先读 §3 的坑）。
    现在只改 version.js：这里读出来 → 回写 Manifest → 命名产物 → 网页「关于」运行时读同一份。"""
    try:
        s = open(VERSION_FILE, encoding='utf-8').read()
    except OSError:
        print('!! 找不到 %s —— 版本真源缺失，打包中止（见 web/js/version.js）' % VERSION_FILE)
        sys.exit(1)

    def grab(pat, what):
        m = re.search(pat, s)
        if not m:
            print('!! web/js/version.js 里读不到 %s（写法变了？打包中止）' % what)
            sys.exit(1)
        return m.group(1)

    name = grab(r"name:\s*'([^']+)'", 'name')
    ver = grab(r"version:\s*'([^']+)'", 'version')
    code = int(grab(r"code:\s*(\d+)", 'code'))
    if not re.match(r'^\d+(\.\d+)+$', ver):
        print('!! version 不像版本号：%r（例：3.4.9）' % ver)
        sys.exit(1)
    if code < 1:
        print('!! code 必须是正整数（当前 %d）' % code)
        sys.exit(1)
    return {'name': name, 'version': ver, 'code': code}


def sync_manifest(ver):
    """把 version.js 的 version/code 回写到壳的 AndroidManifest.xml（源码，进 git）。

    回写而不是"构建时另生成一份"：这样 git 里的 Manifest 永远和真源一致，
    `校验/_check_version.js` 才能用「Manifest 与 version.js 不符」抓住绕过构建的手改。"""
    man = os.path.join(ANDROID, 'AndroidManifest.xml')
    s = open(man, encoding='utf-8').read()
    new = re.sub(r'android:versionCode="\d+"', 'android:versionCode="%d"' % ver['code'], s, count=1)
    new = re.sub(r'android:versionName="[^"]*"', 'android:versionName="%s"' % ver['version'], new, count=1)
    if new != s:
        open(man, 'w', encoding='utf-8').write(new)
        print('    版本回写 Manifest：%s（%d）' % (ver['version'], ver['code']))
    else:
        print('    Manifest 已是 %s（%d）' % (ver['version'], ver['code']))
    return man


def check_licenses():
    """开源许可必须随包分发 —— 复制 web/ 之前先验一遍。

    为什么钉死这一条：字体 QM Serif 是 Noto Serif CJK SC 的**子集衍生**，我们分发的是
    字体文件本身，SIL OFL 1.1 要求「随附许可证 + 保留版权行」。少带一份 txt 就违约，
    而且这种缺失在 App 里**看不出来**（图照出、字照显示），只能靠门禁和这里拦住。
    详见 web/licenses/THIRD-PARTY.md。"""
    lic = os.path.join(WWW_SRC, 'licenses')
    if not os.path.isdir(lic):
        print('!! 找不到 web/licenses/ —— 许可全文没随包，打包中止（见 web/licenses/THIRD-PARTY.md）')
        sys.exit(1)
    need = ['OFL-1.1.txt', 'licenses.js', 'THIRD-PARTY.md', 'LICENSE']
    missing = [f for f in need if not os.path.isfile(os.path.join(lic, f))]
    if missing:
        print('!! web/licenses/ 缺文件：' + ', '.join(missing) + ' —— 打包中止')
        sys.exit(1)
    big = [f for f in need if os.path.getsize(os.path.join(lic, f)) < 200]
    if big:
        print('!! web/licenses/ 里这些文件过小（像被清空了）：' + ', '.join(big) + ' —— 打包中止')
        sys.exit(1)
    print('    许可随包：web/licenses/ 四项齐全（OFL / licenses.js / THIRD-PARTY.md / LICENSE）')


def stage_www(dst):
    """把前端真源复制一份做清洗：排除设计稿、剥掉 ?v= 查询串。

    「关于」里的版本号不再由这里替换 —— 网页运行时读 window.XYQ_VER（js/version.js），
    预览、包内、CI 三处自然同一个数。"""
    if os.path.isdir(dst):
        shutil.rmtree(dst)
    shutil.copytree(WWW_SRC, dst)
    # ★ 2026-12-07：界面分段源（web/js/ui/*.js）只用于拼接，运行时只加载 ui.js。
    #   不剔掉的话 7 个分段会原样进 assets，包白胖 ~84 KB（实测 797 → 881 KB）。
    shutil.rmtree(os.path.join(dst, 'js', 'ui'), ignore_errors=True)
    for name in sorted(os.listdir(dst)):
        if name.startswith(EXCLUDE_PREFIX) or name.startswith('_'):
            os.remove(os.path.join(dst, name))
    # ★ 备份文件（*.bak / *.bak-*）一律不进包：2026-10-21 拆分 init 时把
    #   ui.js.bak-init 留在 web/js/ 下，结果 153 KB 的备份被打进 APK，包从 507 KB 涨到 576 KB。
    for root, dirs, files in os.walk(dst):
        for fn in files:
            if '.bak' in fn or fn.endswith('~'):
                os.remove(os.path.join(root, fn))
    idx = os.path.join(dst, 'index.html')
    s = open(idx, encoding='utf-8').read()
    n = len(re.findall(r'\?v=[0-9A-Za-z._-]+', s))
    s = re.sub(r'\?v=[0-9A-Za-z._-]+', '', s)
    open(idx, 'w', encoding='utf-8').write(s)

    return n


def main():
    ks_pass = open(KS_PASS_FILE, encoding='utf-8').read().strip()
    for d in [BUILD, OUT, AT]:
        os.makedirs(d, exist_ok=True)

    # ---- 版本：先读真源并同步 Manifest，再跑门禁（否则门禁会抓住"只改了 version.js"的中间态） ----
    ver = read_version()
    print('版本真源：%s %s（%d）' % (ver['name'], ver['version'], ver['code']))
    man = sync_manifest(ver)

    # ---- 界面分段 → ui.js（生成物；改了 web/js/ui/ 必须先拼，再跑门禁/打包） ----
    bundle = os.path.abspath(os.path.join(BASE, '..', 'tools', 'ui_bundle.py'))
    if not os.path.isfile(bundle):
        print('!! 找不到 tools/ui_bundle.py —— 界面拼接器缺失，打包中止')
        sys.exit(1)
    run([sys.executable, bundle], cwd=os.path.dirname(bundle))

    # ---- 0) 前端门禁：CSS + 串星 + 串星引擎 + 读法 + 开源声明 + 真太阳时 + 墓星（失败直接中止） ----
    print('[0/6] 前端自检')
    proj = os.path.dirname(WWW_SRC)
    # jsdom 安装位置：可用 XYQ_NODE_PATH 覆盖，默认沿用开发容器布局
    genv = dict(ENV, NODE_PATH=os.environ.get('XYQ_NODE_PATH', '/root/dsh-dom/node_modules'))
    # ★ 2026-11-13：串星课换「小六壬·加干」后，口径拆成两层门禁 ——
    #   _check_cx_engine.js 管引擎（四数→课 / 六亲 / 两套译法 / 不随盘面变），纯 node + jsdom；
    #   _check_cxhelp.js 管读法稿与底本逐字对照（读法换了就得拦住）；
    #   _check_chuanxing.js 只管页面层（真 index.html 里点出来的东西）。
    #   _check_license.js 管「开源声明」与许可随包分发（三份 MIT 只列名字、字体给 OFL 全文、
    #   web/licenses/ 与 licenses.js 逐字一致）—— 文案/声明类，紧跟读法那道。
    # 十道都必须进第 0 步：漏一道，前端带着坏引擎/坏稿/坏声明也能出包。
    for script, what in [('_check_css.js', 'CSS'), ('_check_chuanxing.js', '串星集成'),
                         ('_check_cx_engine.js', '串星引擎'), ('_check_cxhelp.js', '串星读法'),
                         ('_check_license.js', '开源声明'),
                         ('_check_truesolar.js', '真太阳时'), ('_check_mu.js', '墓星判定'),
                         ('_check_version.js', '版本真源'), ('_check_rules.js', '硬规则'),
                         ('_check_backup.js', '设置备份'),
                         ('_check_ui_bundle.js', 'ui.js 拼接'),
                         ]:
        q = subprocess.run(['node', os.path.join(proj, '校验', script)], cwd=proj, env=genv,
                           capture_output=True, text=True)
        tail = (q.stdout + q.stderr).strip().splitlines()
        print('    %s → %s' % (script, tail[-1] if tail else '（无输出）'))
        if q.returncode != 0:
            print('!! %s 未过（%s），中止打包' % (script, what))
            print(q.stdout[-2000:]); print(q.stderr[-2000:]); sys.exit(1)

    for d in ['classes', 'dex', 'www']:
        p = os.path.join(BUILD, d)
        shutil.rmtree(p, ignore_errors=True)
        os.makedirs(p, exist_ok=True)

    # ---- 0) 中文路径规避：jar 已在 /root/at，keystore 先复制过去 ----
    aj = ANDROID_JAR_SRC
    ks = os.path.join(AT, 'xingyaoqimen.c.jks')
    shutil.copyfile(KS_SRC, ks)

    # ---- 1) 前端资源 ----
    # ★ 先验许可随包（web/licenses/ 四项齐全），再复制 web/ —— 缺了就地中止，别打出违约的包
    check_licenses()
    print('[1/6] 清洗前端资源')
    www = os.path.join(BUILD, 'www')
    n = stage_www(www)
    files = sum(len(f) for _, _, f in os.walk(www))
    print('    剥掉 ?v= %d 处；%d 个文件' % (n, files))

    # ---- 2) aapt 打资源与 assets ----
    print('[2/6] aapt 打资源')
    base = os.path.join(BUILD, 'base.apk')
    res = os.path.join(ANDROID, 'res')
    run([AAPT, 'package', '-f',
         '-M', man,
         '-S', res,
         '-A', www,
         '-I', aj,
         '--min-sdk-version', str(MIN_SDK), '--target-sdk-version', str(TARGET_SDK),
         '-F', base])
    print('    base.apk %.1f KB' % (os.path.getsize(base) / 1024))

    # 包内版本必须和 version.js 一致 —— 覆盖安装认的是 Manifest，这里当场核一遍，
    # 别等用户装完才发现「关于」和「应用信息」对不上。
    badging = run([AAPT, 'dump', 'badging', base], quiet=True).stdout
    m_code = re.search(r"versionCode='(\d+)'", badging)
    m_name = re.search(r"versionName='([^']*)'", badging)
    got = (m_name.group(1) if m_name else '', int(m_code.group(1)) if m_code else -1)
    want = (ver['version'], ver['code'])
    if got != want:
        print('!! 包内版本 %s 与 version.js %s 不一致，打包中止' % (got, want))
        sys.exit(1)
    print('    包内版本核对：%s（%d）' % want)

    # ---- 3) Java → class ----
    print('[3/6] ecj 编译 Java')
    srcs = glob.glob(os.path.join(ANDROID, 'src', '**', '*.java'), recursive=True)
    classes = os.path.join(BUILD, 'classes')
    run(['java', '-jar', ECJ, '-source', '8', '-target', '8', '-nowarn', '-proc:none',
         '-bootclasspath', aj, '-cp', aj, '-d', classes] + srcs)
    print('    .class 数:', len(glob.glob(os.path.join(classes, '**', '*.class'), recursive=True)))

    # ---- 4) D8 → classes.dex ----
    print('[4/6] D8 生成 classes.dex')
    dexout = os.path.join(BUILD, 'dex')
    cls = glob.glob(os.path.join(classes, '**', '*.class'), recursive=True)
    run(['java', '-cp', D8, 'com.android.tools.r8.D8', '--min-api', str(MIN_SDK),
         '--lib', aj, '--output', dexout] + cls)
    run([AAPT, 'add', base, 'classes.dex'], cwd=dexout)
    with zipfile.ZipFile(base) as z:
        print('    包内 dex:', [n for n in z.namelist() if n.endswith('.dex')])

    # ---- 5) 对齐 + 签名 ----
    print('[5/6] zipalign + apksigner')
    aligned = os.path.join(BUILD, 'aligned.apk')
    run([ZIPALIGN, '-f', '4', base, aligned], quiet=True)
    run([ZIPALIGN, '-c', '-v', '4', aligned], quiet=True)
    print('    对齐检查通过')
    final = os.path.join(OUT, '%s-%s.apk' % (ver['name'], ver['version']))
    run(['java', '-jar', APKSIGNER_JAR, 'sign',
         '--ks', ks, '--ks-key-alias', ALIAS,
         '--ks-pass', 'pass:' + ks_pass, '--key-pass', 'pass:' + ks_pass,
         '--v1-signing-enabled', 'true', '--v2-signing-enabled', 'true',
         '--v3-signing-enabled', 'true', '--v4-signing-enabled', 'false',
         '--out', final, aligned])
    for f in glob.glob(os.path.join(OUT, '*.idsig')):
        os.remove(f)
    print('    成品:', final, '%.2f KB' % (os.path.getsize(final) / 1024))
    print('\n下一步：')
    print('  aapt dump badging "%s" | head -4' % final)
    print('  java -jar %s verify --min-sdk-version %d "%s"' % (APKSIGNER_JAR, MIN_SDK, final))


if __name__ == '__main__':
    main()
