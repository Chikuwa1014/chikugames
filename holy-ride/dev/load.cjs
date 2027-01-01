/* 読み込み画面の題名が、画面の左右からはみ出さず、真ん中にあるかを調べる（2 か国語 × 6 つの大きさ）。
   使い方：node dev/load.cjs [写真の出力フォルダ] */
const { serve, launch } = require('./shot.cjs'), out = process.argv[2]; (async () => {
  const s = await serve(), b = await launch(); let ng = 0;
  const p = await b.newPage(); await p.route('**/js/main.js*', r => r.abort()); // 読み込み中のまま止める
  for (const l of ['en', 'ja']) for (const z of ['320x568', '360x640', '390x844', '430x932', '859x332', '1280x800']) {
    const [w, h] = z.split('x').map(Number); await p.setViewportSize({ width: w, height: h });
    await p.goto(`http://localhost:${s.address().port}/holy-ride/?lang=${l}`, { waitUntil: 'domcontentloaded' }); await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(300);
    const [x0, x1, lang] = await p.evaluate(() => { const r = document.createRange(); r.selectNodeContents(document.querySelector('#load h1')); const q = [...r.getClientRects()].filter(e => e.width); return [Math.min(...q.map(e => e.left)), Math.max(...q.map(e => e.right)), document.documentElement.lang]; });
    const L = []; if (lang !== l) L.push('ことばが違う ' + lang); if (x0 < 8 || w - x1 < 8) L.push('端に近い・はみ出し'); if (Math.abs(x0 - (w - x1)) > 24) L.push('真ん中にない');
    if (L.length) ng++; console.log(L.length ? 'NG' : 'OK', z, l, `左${Math.round(x0)} 右${Math.round(w - x1)}`, L.join(' / ')); if (out) await p.screenshot({ path: `${out}/load_${z}_${l}.png` });
  }
  await b.close(); s.close(); process.exit(ng ? 1 : 0);
})();
