/* FSダブルコークスクリューの確かめ：本物の操作（FS へ倒しながら後ろ宙返り）と大技で、名前が付くこと・頭が 2 回下がること・向きが飛ばないこと。BS は今までの名前のまま
   使い方：NODE_PATH=$(npm root -g) node holy-ride/dev/cork.cjs [撮影の出力先] */
const { serve, launch } = require('./shot.cjs'), out = process.argv[2]; let ng = 0; const say = (n, ok, v = '') => { if (!ok) ng++; console.log(ok ? 'OK' : 'NG', n, v); };
(async () => {
  const s = await serve(), b = await launch();
  await Promise.all(['gatasu', 'chinko'].map(async who => {
    const p = await b.newPage({ viewport: { width: 402, height: 760 } }); p.on('pageerror', e => say('エラー', false, e.stack.slice(0, 300))); await p.goto(`http://localhost:${s.address().port}/holy-ride/?manual&nointro&open&mobile&lang=ja`); await p.waitForFunction('window.ready', null, { timeout: 100000, polling: 200 });
    for (const way of ['fs', 'bs', 'big']) {
      await p.evaluate(([who, way]) => {
        const g = HR.game, rs = g.scene.render; window.RS = window.RS || rs; g.scene.render = () => 0; if (!window.CK0) { window.CK0 = 1; g.pick(who); g.course('gake'); } g.start(true); for (let i = 0; i < 30; i++) g.tick(1 / 60); g.jump(1660, 24); const r = g.r; let key = {}; window.L = { ang: [], up: [], land: null, w: 0, cam: [] }; window.PQ = null;
        const K = (c, on) => { if (!!key[c] === on) return; key[c] = on; dispatchEvent(new KeyboardEvent(on ? 'keydown' : 'keyup', { code: c })); }, node = g.scene.transformNodes.filter(n => n.rotationQuaternion && n.name === who)[0], aw = r.award; r.award = (...a) => { L.land = L.land || a[0]; return aw.apply(r, a); };
        window.STEP = () => { const a = r.air, fsX = r.ch.goofy ? 1 : -1; if (r.mode === 'air' && a && a.cliff) { if (way === 'big') { if (!a.bm && !L.did && r.ttl() < 1.75) { L.did = 1; r.wy = -fsX * 3; r.bigTrick(); } } else { const X = way === 'fs' ? fsX : -fsX; K('ArrowUp', r.flip < 4 * Math.PI - .9); const on = Math.abs(r.yaw - a.y0) < 6 * Math.PI - .8; K(X > 0 ? 'ArrowRight' : 'ArrowLeft', on); K('Space', r.ttl() > .5 && a.t > .3); } } else for (const c in key) K(c, false);
          g.tick(1 / 60); const q = node.rotationQuaternion.clone(); if (r.mode === 'air' && a === r.air && a && a.cliff) { if (PQ) L.ang.push(2 * Math.acos(Math.min(1, Math.abs(BABYLON.Quaternion.Dot(q, PQ)))) * 60); const u = new BABYLON.Vector3(0, 1, 0); u.rotateByQuaternionToRef(q, u); L.up.push(u.y); } PQ = q; return !!L.land; };
      }, [who, way]);
      let end = 0, k = 0; for (let i = 0; i < 60 && !end; i++) { end = await p.evaluate(sh => { let e = 0; for (let i = 0; i < 9 && !e; i++) { if (i === 8 && sh) HR.game.scene.render = RS; e = STEP(); } HR.game.scene.render = () => 0; return e || HR.game.r.mode === 'down' ? 1 : 0; }, !!out); if (out && await p.evaluate(() => L.up.length > 3)) await p.screenshot({ path: `${out}/cork_${who}_${way}_${String(k++).padStart(2, '0')}.jpg`, type: 'jpeg', quality: 85 }); }
      const v = await p.evaluate(() => L), dips = v.up.reduce((n, u, i) => n + (i && u < -.1 && v.up[i - 1] >= -.1 ? 1 : 0), 0), mx = Math.max(...v.ang), jump = Math.max(...v.ang.slice(1).map((x, i) => Math.abs(x - v.ang[i])));
      say(`${who} ${way}`, new RegExp(way === 'bs' ? '^BSダブルコーク\\d' : '^FSダブルコークスクリュー\\d').test(v.land || '') && dips === 2 && jump < 6, `${v.land} 頭が下 ${dips} 回（${v.up.filter((u, i) => i && i < v.up.length - 1 && u < v.up[i - 1] && u <= v.up[i + 1]).map(u => u.toFixed(2)).join(" ")}）、回る速さ最大 ${mx.toFixed(1)}、変わり方最大 ${jump.toFixed(1)}`);
    }
  }));
  await b.close(); s.close(); console.log(ng ? 'NG ' + ng : '全部 OK'); process.exit(ng ? 1 : 0);
})();
