#!/usr/bin/env python3
"""shop-sim/dev の test-*.py をまとめて流す（v2.5.1〜）。必要なサーバー2つ（http.server 8090・dev/server.mjs 8788）も自動で起動して止める。
使い方：python3 shop-sim/dev/test-all.py [テスト名の一部 …]。同時に2本ずつ。くわしいログは /tmp/shop-sim-test/。
Python の Playwright の版と中の Chromium が合わないときは PW_CHROME=/opt/pw-browsers/chromium を付ける（全部のテストに効く）"""
import os
import pathlib
import socket
import subprocess
import sys
import time
from concurrent.futures import ThreadPoolExecutor

DEV = pathlib.Path(__file__).resolve().parent
ROOT = DEV.parent.parent
OUT = pathlib.Path('/tmp/shop-sim-test')
# テストの中の chromium.launch に、PW_CHROME の実行ファイルを渡す
RUN = """
import os, runpy, sys
from playwright.sync_api import BrowserType
p, f = os.environ.get('PW_CHROME'), BrowserType.launch
def launch(self, **k):
    if p:
        k.setdefault('executable_path', p)
    return f(self, **k)
BrowserType.launch = launch
sys.argv = sys.argv[1:]
runpy.run_path(sys.argv[0], run_name='__main__')
"""


def up(port):
    with socket.socket() as s:
        s.settimeout(.3)
        return s.connect_ex(('127.0.0.1', port)) == 0


def run(t):
    d = OUT / t.stem
    d.mkdir(parents=True, exist_ok=True)
    t0 = time.time()
    try:
        r = subprocess.run([sys.executable, '-c', RUN, str(t), str(d)], cwd=ROOT, stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True, timeout=300)
        rc, o = r.returncode, r.stdout
    except subprocess.TimeoutExpired as e:
        rc, o = 'timeout', (e.stdout or b'').decode() if isinstance(e.stdout, bytes) else (e.stdout or '')
    (d / 'log.txt').write_text(o, encoding='utf-8')
    return t.stem, rc, o, time.time() - t0


def main():
    want = sys.argv[1:]
    T = [t for t in sorted(DEV.glob('test-*.py')) if t.name != 'test-all.py' and (not want or any(w in t.stem for w in want))]
    P = []
    for port, cmd in ((8090, [sys.executable, '-m', 'http.server', '8090']), (8788, ['node', str(DEV / 'server.mjs')])):
        if not up(port):
            P.append(subprocess.Popen(cmd, cwd=ROOT, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL))
    for _ in range(50):
        if up(8090) and up(8788):
            break
        time.sleep(.2)
    bad = 0
    try:
        with ThreadPoolExecutor(2) as ex:
            for n, rc, o, s in ex.map(run, T):
                L = o.splitlines()
                ng = [x for x in L if x.startswith('NG')]
                bad += bool(rc or ng)
                print(('OK  ' if not rc and not ng else 'NG  ') + n + '（%d秒）' % s, flush=True)
                for x in (ng or (L[-6:] if rc else [])):
                    print('      ' + x[:300])
    finally:
        for p in P:
            p.terminate()
    print('すべて OK' if not bad else '%d 本が NG' % bad)
    sys.exit(1 if bad else 0)


main()
