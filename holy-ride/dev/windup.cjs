/* 予備動作の確かめ：キッカーへ左右を入れて入ると、上半身がまず逆へ巻き、ふちで入力のほうへ先に回ること。まっすぐ入るとき・平らな所では動かないこと。2 人、ふつうとスイッチ
   使い方：NODE_PATH=$(npm root -g) node holy-ride/dev/windup.cjs */
const { serve, launch } = require('./shot.cjs'); let ng = 0; const say = (n, ok, v = '') => { if (!ok) ng++; console.log(ok ? 'OK' : 'NG', n, v); };
(async () => {
  const s = await serve(), b = await launch();
  await Promise.all(['gatasu', 'chinko'].map(async who => {
    const p = await b.newPage({ viewport: { width: 390, height: 700 } }); p.on('pageerror', e => say('エラー', false, e.stack.slice(0, 300))); await p.goto(`http://localhost:${s.address().port}/holy-ride/?manual&nointro&open&mobile&lang=ja`); await p.waitForFunction('window.ready', null, { timeout: 100000, polling: 200 });
    const R = await p.evaluate(who => {
      const g = HR.game, C = HR.course; g.scene.render = () => 0; g.pick(who); g.course('gake'); const f = C.feat.find(q => q.t === 'kick' && q.u === 0 && q.w >= 6 && q.s > 150), out = [], k = (c, on) => dispatchEvent(new KeyboardEvent(on ? 'keydown' : 'keyup', { code: c }));
      const S = HR.Rig.prototype.set; let tw = null, want = null; HR.Rig.prototype.set = function (w, fw, dt, add, kk) { S.call(this, w, fw, dt, add, kk); if (this === want || !want && this.root.parent && this.root.parent.parent && this.root.parent.parent.name === who) { want = this; tw = [this.cur.tilt[2], add && add.sw || 0]; } };
      const run = (x, sw, s0, flat) => { g.start(true); for (let i = 0; i < 20; i++) g.tick(1 / 60); g.jump(s0, 20); const r = g.r; r.p = C.pos(s0, f.u - x * 4); if (sw) r.yaw += Math.PI; let on = 0; const L = []; for (let i = 0; i < 200; i++) { const tl = (f.s - r.s) / r.speed; if (!on && (flat || tl < 1)) { on = 1; if (x) k(x > 0 ? 'ArrowRight' : 'ArrowLeft', 1); } const was = r.mode; g.tick(1 / 60); if (flat ? i > 30 : r.mode === 'air' && r.air.t > .12) break; L.push([tl, tw && tw[0], tw && tw[1], was]); } k('ArrowRight', 0); k('ArrowLeft', 0); return { L, wy: r.wy }; };
      const at = (L, t) => L.reduce((a, q) => Math.abs(q[0] - t) < Math.abs(a[0] - t) ? q : a);
      for (const sw of [0, 1]) { const base = run(0, sw, f.s - 30); out.push(['straight', sw, Math.max(...base.L.map(q => Math.abs(q[2])))]); for (const x of [-1, 1]) { const q = run(x, sw, f.s - 30), e = q.L[q.L.length - 1], m = at(q.L, .62); out.push(['side', sw, x, m[2], m[1] - at(base.L, .62)[1], e[2], e[1] - base.L[base.L.length - 1][1], q.wy]); } }
      let s1 = 300; while (C.lipAhead(s1, 0) < 1e8 || C.lipAhead(s1 + 20, 0) < 1e8) s1 += 5; const fl = run(1, 0, s1, true); out.push(['flat', 0, Math.max(...fl.L.map(q => Math.abs(q[2])))]); return out;
    }, who);
    for (const q of R) if (q[0] !== 'side') say(`${who} ${q[1] ? 'スイッチ ' : ''}${q[0] === 'flat' ? '平らな所' : 'まっすぐ'}は動かない`, q[2] < .01, q[2].toFixed(2)); else { const S = -q[2]; say(`${who} ${q[1] ? 'スイッチ ' : ''}${q[2] > 0 ? '右' : '左'}：逆へ巻いて、ふちで先に回る`, q[3] * S < -.4 && q[4] * S < -.3 && q[5] * S > .6 && q[6] * S > .5 && q[7] * S > 0, `巻き ${q[4].toFixed(2)} → ふち ${q[6].toFixed(2)}、回転 ${q[7].toFixed(1)}`); }
  }));
  await b.close(); s.close(); console.log(ng ? 'NG ' + ng : '全部 OK'); process.exit(ng ? 1 : 0);
})();
