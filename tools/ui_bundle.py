#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""ui_bundle.py —— 把 web/js/ui/*.js 拼回 web/js/ui.js（2026-12-07）

为什么是"拼接"而不是 ES Module：
  · WebView 用 file:///android_asset/index.html 加载，原生 ESM 在 file:// 下会被 CORS 拦；
  · 这套界面是**一个 IIFE 闭包**里 161 个互相引用的函数，拆模块要重写全部调用点，
    风险远大于收益（255 个版本攒出来的像素行为，Gates 也盖不全）。
  · 所以第一步只做**源文件拆分**：按 7 个区段维护，构建时原样拼回一个 IIFE。
    运行时字节与拆分前一致，零行为变化；等 P1 的 model/layout 就位后，再谈真模块化。

用法：
  python3 tools/ui_bundle.py            # 重写 web/js/ui.js
  python3 tools/ui_bundle.py --check    # 只校验，过期返回 1（门禁/CI 用）

⚠ 源文件按文件名排序拼接，顺序即执行顺序（00-core → 60-init），别随意改名。
"""
import glob
import io
import os
import sys

BASE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(BASE)
SRC_DIR = os.path.join(ROOT, 'web', 'js', 'ui')
OUT = os.path.join(ROOT, 'web', 'js', 'ui.js')

BANNER = """/* ⚠ 本文件由 tools/ui_bundle.py 从 web/js/ui/*.js 生成，勿直接编辑（下次构建会覆盖）。
   要改界面：改 web/js/ui/ 里的分段文件（00-core → 60-init），再跑 python3 tools/ui_bundle.py。 */
"""


def fragments():
    files = sorted(glob.glob(os.path.join(SRC_DIR, '*.js')))
    if not files:
        sys.exit('!! web/js/ui/ 里没有任何分段文件，无法生成 ui.js')
    return files


def build():
    body = ''
    for f in fragments():
        body += io.open(f, encoding='utf-8').read()
    # 收尾的统一 IIFE 闭合不在任何分段里，由这里补
    return BANNER + body.rstrip() + '\n})();\n'


def main():
    expect = build()
    if '--check' in sys.argv:
        try:
            cur = io.open(OUT, encoding='utf-8').read()
        except OSError:
            sys.exit('!! 缺少 web/js/ui.js，跑 python3 tools/ui_bundle.py 生成')
        if cur != expect:
            sys.exit('!! web/js/ui.js 与 web/js/ui/*.js 不一致（改完分段忘了拼？跑 python3 tools/ui_bundle.py）')
        print('    ui.js 与分段一致（%d 个分段）' % len(fragments()))
        return
    io.open(OUT, 'w', encoding='utf-8').write(expect)
    print('    ui.js 已生成：%d 个分段，%d 行' % (len(fragments()), expect.count('\n')))


if __name__ == '__main__':
    main()
