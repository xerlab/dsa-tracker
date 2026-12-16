#!/usr/bin/env python3
"""Verify the handoff package: every markdown link and every backticked path that
points inside the package must exist. Run from anywhere: python3 tools/verify-package.py"""
import os, re, sys
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ROOTS = ('prototype/', 'docs/', 'screenshots/', 'source-data/', 'tools/', 'design-reference/')
link_re = re.compile(r'\[[^\]]*\]\(([^)#\s]+)(?:#[^)]*)?\)')
tick_re = re.compile(r'`(/?(?:%s)[^`*<>]*)`' % '|'.join(re.escape(r) for r in ROOTS))
import zipfile
ZIP = os.path.join(ROOT, 'design-reference', 'Mawaqeet_Islamic_Desktop_Companion_Redesign_2.zip')
ZIPNAMES = zipfile.ZipFile(ZIP).namelist() if os.path.exists(ZIP) else []
# Kept on the maintainer's machine only, not in the public repository (third-party material):
# Dr. Mostafa Saad's sheet and the Mawaqeet design reference, and what the docs quote from inside it.
LOCAL_ONLY = {'source-data/Junior_Training_Sheet_V7.0.xlsx',
              'design-reference/Mawaqeet_Islamic_Desktop_Companion_Redesign_2.zip'}
ZIP_QUOTED = {'prototype/Prototype.dc.html'}
in_zip = lambda t: (any(n.endswith(t.lstrip('/')) for n in ZIPNAMES)   # paths quoted from the Mawaqeet reference
                    or (not ZIPNAMES and t.lstrip('/') in ZIP_QUOTED))
local_only = lambda t: t.lstrip('/') in LOCAL_ONLY
missing, checked = [], 0
for dp, _, fs in os.walk(ROOT):
    if 'node_modules' in dp or '/prebuilt' in dp:
        continue
    for f in fs:
        if not f.endswith('.md'):
            continue
        p = os.path.join(dp, f); rel = os.path.relpath(p, ROOT)
        text = open(p, encoding='utf-8').read()
        for m in link_re.finditer(text):
            t = m.group(1)
            if t.startswith(('http://', 'https://', 'mailto:')):
                continue
            target = os.path.normpath(os.path.join(dp, t)) if not t.startswith('/') else os.path.join(ROOT, t.lstrip('/'))
            checked += 1
            if not os.path.exists(target) and not local_only(t):
                missing.append((rel, t))
        for m in tick_re.finditer(text):
            t = m.group(1).rstrip('/').split(' ')[0]
            if any(c in t for c in '{}*…'):      # patterns like screenshots/{light,dark}
                continue
            cand = [os.path.join(ROOT, t.lstrip('/')), os.path.join(ROOT, 'prototype', t.lstrip('/'))]
            checked += 1
            if not any(os.path.exists(c) for c in cand) and not in_zip(t) and not local_only(t):
                missing.append((rel, t))
# screenshot pairs
L = set(os.listdir(os.path.join(ROOT, 'screenshots/light'))); D = set(os.listdir(os.path.join(ROOT, 'screenshots/dark')))
if L != D:
    missing.append(('screenshots', f'light/dark mismatch: {sorted(L ^ D)}'))
print(f'checked {checked} references · {len(L)} light + {len(D)} dark screenshots')
for r, t in missing:
    print(f'MISSING  {r}: {t}')
sys.exit(1 if missing else 0)
