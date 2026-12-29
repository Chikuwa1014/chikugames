/* パークの確かめ：どの物も、画面から選べる・手前から届く・終わると戻る・ランクやコースの記録に入らない。
   使い方：node dev/park.cjs [絵の出力フォルダ] */
const { serve, launch } = require('./shot.cjs'), out = process.argv[2]; (async () => {
  const s = await serve(), b = await launch(); let ng = 0; const say = (ok, n, x = '') => { if (!ok) ng++; console.log(ok ? 'OK' : 'NG', n, x); };
  await Promise.all([['gatasu', ''], ['chinko', '&auto'], ['chinko', '&easy']].map(async ([who, m]) => {
    const p = await b.newPage({ viewport: { width: 390, height: 780 } }), N = who + (m || '&手ばなし'); p.on('pageerror', e => say(false, N + ' エラー', e.stack.slice(0, 500)));
    await p.goto(`http://localhost:${s.address().port}/holy-ride/?manual&mobile&lang=ja&seed=3${m === '&auto' ? m : ''}`); await p.waitForFunction('window.ready', null, { timeout: 90000, polling: 200 });
    await p.evaluate(w => { const sc = HR.game.scene, rs = sc.render; window.quiet = f => { sc.render = () => 0; const v = f(); sc.render = rs; return v; }; HR.game.pick(w); HR.game.tick(1 / 60); }, who); if (m === '&easy') await p.click('#bEasy'); await p.click('.cs[data-k=park]'); await p.click('#bStart'); const ids = await p.evaluate(() => [...document.querySelectorAll('[data-pk]')].map(e => e.dataset.pk)); say(ids.length === 10, N + ' 選ぶ画面', ids.join());
    if (out && !m) await p.screenshot({ path: out + '/pick.jpg', type: 'jpeg', quality: 85 });
    for (const id of m === '&auto' ? ['all', 'box', 'ks', 'cl'] : ids) {   // 自動運転は加速しどおしで棒を跳びこすことがあるので、戻ることだけを見る
      await p.click(`[data-pk=${id}]`);
      const q = await p.evaluate(id => { const g = HR.game, sc = g.scene, rs = sc.render, it = g.park.item, o = { on: g.st, rail: 0, air: 0, back: 0, t: 0, fell: 0, mv: 0 }; sc.render = () => 0; if (id === 'all') { for (let i = 0; i < 900; i++) { g.tick(1 / 60); if (g.r.mode === 'rail') o.rail = 1; } g.jump(2090); } let ps = g.r.s; for (let i = 0; i < (id === 'hp' ? 3200 : 2000) && o.back < (id === 'box' ? 2 : 1); i++) { g.tick(1 / 60); const r = g.r; o.t += 1 / 60; if (r.mode === 'rail') o.rail = 1; if (r.mode === 'air' && r.air.real) o.air = Math.max(o.air, r.air.t); if (r.mode === 'down') o.fell = 1; if (r.s < ps - 5) { o.back++; o.at = Math.abs(r.s - it.a); } o.mv = Math.max(o.mv, r.speed * 3.6); ps = r.s; } sc.render = rs; o.st = g.st; return o; }, id);
      const jib = /box|pipe|rail|log/.test(id), hit = id === 'all' ? m === '&auto' || q.rail && q.air > .5 : m === '&auto' || id === 'hp' ? true : jib ? q.rail : q.air > .6; say(q.on === 'run' && q.st === 'run' && hit && q.back && q.at < 5, N + ' ' + id, `${q.t.toFixed(0)}秒で${q.back}回 滞空${q.air.toFixed(1)} 転${q.fell} ${q.mv.toFixed(0)}km/h`);
      await p.evaluate(() => HR.game.togglePause()); await p.click('#bItem'); if (id === 'box') say(await p.evaluate(() => document.querySelector('[data-pk=box]').classList.contains('on')), N + ' いまの物に印');
    }
    await p.click('#bParkX'); await p.click('#bRes'); await p.keyboard.press('KeyR'); await p.evaluate(() => quiet(() => { for (let i = 0; i < 40; i++) HR.game.tick(1 / 60); })); say(await p.evaluate(() => HR.game.r.s - HR.game.park.item.a < 20), N + ' R でやり直し');
    const v = await p.evaluate(() => { HR.game.toTitle(); HR.game.tick(1 / 60); return JSON.parse(localStorage.getItem(HR.KEY)); }); say(!v.run && !Object.keys(v.fin || {}).length && !Object.keys(v.best).length && !Object.keys(v.bc).length && !(v.fresh || []).length, N + ' ほかの記録に入らない', JSON.stringify(v.park));
    await p.click('.cs[data-k=dawn]'); await p.click('#bStart'); say(await p.evaluate(() => quiet(() => { for (let i = 0; i < 700; i++) HR.game.tick(1 / 60); return HR.game.st === 'run' && !HR.game.park.now && HR.course.id === 'dawn' && !document.body.classList.contains('park'); })), N + ' ふつうのコースへ戻れる');
  })); await b.close(); s.close(); process.exit(ng ? 1 : 0);
})();
