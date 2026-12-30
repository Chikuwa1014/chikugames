/* 大技なしの確かめ。画面なし：自動運転で、無しなら大技も合図も出ず、紫と炎には入れること。有なら今までどおり。画面あり：切りかえと保存
   使い方：NODE_PATH=$(npm root -g) node holy-ride/dev/nobig.cjs [撮影の出力先] */
const path = require('path'), out = process.argv[2]; ['data', 'course', 'gear', 'ride', 'ai'].forEach(f => require(path.join(__dirname, '../js', f + '.js'))); const HR = globalThis.HR, C = HR.course; let ng = 0;
const say = (n, ok, v = '') => { if (!ok) ng++; console.log(ok ? 'OK' : 'NG', n, v); };
function run(id, seed, nobig) {
  C.load(id, seed); const r = new HR.Ride(seed % 2 ? 'gatasu' : 'chinko'), p = new HR.Pilot(2, seed), n = { just: 0, big: 0, miss: 0, vio: 0, cue: 0, fire: 0, comboMax: 0 }; r.nobig = nobig; let last = 0;
  while (!r.done && r.t < 400) { if (id === 'free') { if (C.ready < r.s + 1200) C.extend(r.s + 1200); if (r.s - last > 400) { last = r.s; C.trim(r.s - 220); } } r.step(1 / 60, p.input(r)); if (r.cue && r.cue.k === 'big') n.cue++; n.comboMax = Math.max(n.comboMax, r.combo); for (const e of r.ev) if (e.t in n) n[e.t]++; r.ev.length = 0; }
  n.score = Math.round(r.score); n.t = Math.round(r.t); return n;
}
for (const id of ['dawn', 'gake', 'free']) for (const nb of [false, true]) {
  const L = [1, 2, 3, 4].map(s => run(id, s, nb)), m = k => L.reduce((a, x) => a + x[k], 0), v = JSON.stringify(Object.fromEntries(Object.keys(L[0]).map(k => [k, m(k) / 4])));
  if (nb) say(`${id} なし`, m('just') > 0 && !m('big') && !m('cue') && m(id === 'free' ? 'fire' : 'vio') > 0, v); else say(`${id} あり`, m('big') > 0 && m('cue') > 0, v);
}
{ C.load('free', 1); const r = new HR.Ride('gatasu'); r.nobig = true; const at = []; for (let c = 1; c <= 30; c++) { r.combo = c; const f = r.fires, k = r.kiN; r.comboFire(); if (r.kiN !== k) at.push(c); } r.combo = 0; r.comboFire(); say('炎は 12 コンボごと', at.join() === '12,24' && r.kiN === 0, at.join()); }
(async () => {
  const { serve, launch } = require('./shot.cjs'), s = await serve(), b = await launch(), p = await b.newPage({ viewport: { width: 390, height: 844 } }), url = `http://localhost:${s.address().port}/holy-ride/?manual&nointro&shot&seed=3&mobile&lang=ja`; p.on('pageerror', e => say('エラー', false, e.stack.slice(0, 300)));
  const open = async () => { await p.goto(url); await p.waitForFunction('window.ready', null, { timeout: 90000, polling: 200 }); await p.evaluate(() => HR.game.tick(1 / 60)); }, snap = async n => { if (out) { await p.evaluate(() => { for (let i = 0; i < 2; i++) HR.game.tick(1 / 60); }); await p.screenshot({ path: `${out}/nobig_${n}.jpg`, type: 'jpeg', quality: 85 }); } }, tx = id => p.textContent(`#${id} b`);
  await open(); say('はじめは有', await tx('bNb') === '有' && !await p.evaluate(() => HR.game.r.nobig)); await snap('title'); await p.click('#bNb'); say('押すと無し', await tx('bNb') === '無し'); await open(); say('開き直しても無し', await tx('bNb') === '無し' && await p.evaluate(() => HR.game.r.nobig)); await snap('title_on');
  await p.click('#bStart'); await p.waitForTimeout(2100);
  const jst = () => p.evaluate(() => { const g = HR.game, sc = g.scene, rs = sc.render, r = g.r; sc.render = () => 0; for (let i = 0; i < 20; i++) g.tick(1 / 60); r.takeoff({ jump: false }, 0); r.mode = 'air'; r.v[1] += 9; r.just(); const a = !!r.air.ch; g.tick(1 / 60); const c = r.cue && r.cue.k; sc.render = rs; return [a, c]; });
  let q = await jst(); say('なし：JUST のあとに合図が出ない', !q[0] && q[1] !== 'big', q.join());
  await p.evaluate(() => HR.game.togglePause()); say('一時停止にも同じ状態', await tx('bNb2') === '無し'); await snap('pause'); await p.click('#bNb2'); say('一時停止で切りかえ', await tx('bNb2') === '有' && !await p.evaluate(() => HR.game.r.nobig)); await p.evaluate(() => HR.game.togglePause());
  await p.evaluate(() => { HR.game.r.just(); }); say('あり：合図が出る', await p.evaluate(() => !!HR.game.r.air.ch)); await p.evaluate(() => HR.game.togglePause()); await p.click('#bNb2'); say('出ている合図は消える', await p.evaluate(() => !HR.game.r.air.ch && !HR.game.r.cue));
  await b.close(); s.close(); console.log(ng ? 'NG ' + ng : '全部 OK'); process.exit(ng ? 1 : 0);
})();
