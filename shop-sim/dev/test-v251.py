#!/usr/bin/env python3
"""v2.5.1 の確認：夜に事故・爆発の窓が無傷にもどらない／商品の番号で決まるイベントは、いつものお店だけ／倒産ラインはいつ計算しても今の状態から／
v2.4.4 の整理（月末の支払い予想と実際の支払いが同じ・営業中の保存の間引き・画面を離れるときの保存・壊れたセーブの手当て）。
使い方：python3 shop-sim/dev/test-all.py v251"""
import os
from playwright.sync_api import sync_playwright

URL = os.environ.get('URL') or 'http://localhost:8090/shop-sim/'
fails = []


def check(name, ok, info=''):
    print(('OK  ' if ok else 'NG  ') + name + (' … ' + str(info) if info != '' and not ok else ''))
    if not ok:
        fails.append(name)


with sync_playwright() as p:
    ex = os.environ.get('PW_CHROME')
    b = p.chromium.launch(**({'executable_path': ex} if ex else {}))
    pg = b.new_page(viewport={'width': 390, 'height': 844})
    errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.add_init_script("localStorage.setItem('shop-sim-tutorial','1');localStorage.setItem('shop-sim-tutorial-co','1')")
    pg.goto(URL)
    pg.wait_for_timeout(300)

    # --- 夜の窓 ---
    pg.evaluate("""()=>{ newGame('hard'); state.day=3; state.phase='closed'; state.weather=0; state.shelf=[]; state.fxd=3; render();
      window.SEE=k=>{ state.fx=k?[k]:[]; fr=4; drawPx(); const f=(x,y)=>{ const d=cx.getImageData(x,y,1,1).data; return d[0]+d[1]+d[2]; };
        return { l: f(72,57), r: f(142,57), all: cv.toDataURL() }; }; }""")
    base = pg.evaluate("SEE('')")
    check('夜：ふだんは左右の窓に明かり', base['l'] > 500 and base['r'] > 500, (base['l'], base['r']))
    for k, l, r in (('car', True, False), ('crash6', True, True), ('bomb', True, True)):
        x = pg.evaluate("k=>SEE(k)", k)
        check('夜：%s の窓が割れた・すすけたまま' % k, (x['l'] < 400) == l and (x['r'] < 400) == r, (x['l'], x['r']))
    check('夜：次の日は元の絵にもどる', pg.evaluate("SEE('').all") == base['all'])
    check('夜：描いたあとに暗さや切り抜きが残らない', pg.evaluate("()=>{ SEE('bomb'); return pxDk===false && pxOnlyPp===false; }"))

    # --- 商品の番号で決まるイベント ---
    ev = """sty=>{ newGame('hard'); state.sty=sty; applyKind(); state.up=state.up.map((_,i)=>i?7:6); applyUp(); state.day=10; state.money=1e6;
      state.own=PRODUCTS.map((_,i)=>i); state.shelf=state.own.map(id=>({id,st:9})); state.slots=12; state.rb=3; state.evs=[];
      const R=Math.random, c0=JSON.stringify([state.cm,state.up]); Math.random=()=>0.001; try { openEv(); rollProd(); } finally { Math.random=R; }
      return { n: state.evs.length, same: c0===JSON.stringify([state.cm,state.up]), boom: riceBoom(0) }; }"""
    a, t = pg.evaluate(ev, 'normal'), pg.evaluate(ev, 'toy')
    check('いつものお店：最終段階のイベントが起きる', a['n'] >= 8 and a['boom'], a)
    check('おもちゃ屋：いつものお店のイベントは起きない（超セレブ・パパ活も）', t['n'] == 0 and t['same'], t)
    check('おもちゃ屋：おにぎりブームが1番の商品に効かない', not t['boom'], t)
    g = pg.evaluate("()=>{ newGame('hard'); applyKind(); return PRODUCTS.map((_,i)=>[gf(i,0),gf(i,1)]); }")
    want = [[1, 1]] * 5 + [[0.5, 2.5], [2.5, 0.5], [0.5, 2.5], [1, 1], [2.5, 0.5], [1, 1], [1, 1]]
    check('いつものお店：男女の買いやすさは今までと同じ', g == want, g)
    check('商品の番号の名前が並び順と合う', pg.evaluate("()=>{ const N={onigiri:'おにぎり',drink:'のみもの',snack:'おかし',pen:'文房具',magazine:'雑誌',cosme:'化粧品',earphone:'イヤホン',rice:'米袋',health:'健康食品',watch:'腕時計',phone:'スマートフォン',ride:'乗り物'}; return Object.keys(N).length===PRODUCTS.length && Object.keys(N).every(k=>PRODUCTS[PID[k]].n0===N[k]); }"))

    # --- 倒産ライン・月末 ---
    r = pg.evaluate("""()=>{ newGame('hard'); state.prev=1000000; const a=bankLine(), b=-Math.floor(quota()*difficulty().bank/1000)*1000; state.prev=9000000; return { a, b, c: bankLine() }; }""")
    check('倒産ラインは今の状態から計算する', r['a'] == r['b'] and r['c'] < r['a'], r)
    r = pg.evaluate("""()=>{ newGame('normal'); state.day=MD; state.money=5e6; state.phase='open'; state.mSales=2000000; state.pays=['a','b']; state.sal=200000; state.mWage=12345.6; state.clerk=1; state.loans=[{pay:7000,left:3}];
      const f=payForecast(), m=state.money, R=Math.random; Math.random=()=>0.99; try { endDay(); } finally { Math.random=R; } return { f, d: m-state.money }; }""")
    check('月末の支払い予想＝実際の支払い', r['f'] == r['d'] and r['f'] > 200000, r)

    # --- 保存 ---
    r = pg.evaluate("""()=>{ newGame('hard'); state.phase='open'; state.paused=false; save(); let n=0; const S=Storage.prototype.setItem; Storage.prototype.setItem=function(k,v){ if(k===KEY) n++; S.call(this,k,v); };
      for (let i=0;i<20;i++) saveTick(); const a=n; lastSv-=6000; saveTick(); const b=n; dispatchEvent(new Event('pagehide')); const c=n; state.phase='closed'; saveTick(); const d=n; Storage.prototype.setItem=S; return [a,b,c,d]; }""")
    check('保存：営業中は5秒おき、画面を離れるとき・閉店はすぐ', r == [0, 1, 2, 3], r)
    r = pg.evaluate("()=>{ const d=JSON.parse(JSON.stringify(fresh())); d.happy=null; d.ln={a:50000}; delete d.prep; d.money=777; const s=loadFix({v:1,data:d}); return [s.happy,s.ln,s.prep,s.money]; }")
    check('読み込み：足りない・壊れた項目を初期値で補い、ほかはそのまま', r == [60, {'a': 50000, 'm': 3}, {'typ': False, 'snow': False}, 777], r)
    check('ページのエラーなし', not errs, errs)
    b.close()

print('すべて OK' if not fails else 'NG：' + '、'.join(fails))
raise SystemExit(1 if fails else 0)
