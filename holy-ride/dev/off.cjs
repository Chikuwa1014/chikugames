/* 尾根からの転落。画面なし：コース 4〜6 とフリーライドで、左右どちらへ落ちても失敗になって尾根へもどり、滑り続けられること。ふつうに滑って、誤って失敗にならないこと
   使い方：node dev/off.cjs [v] */
const path = require('path'), V = process.argv[2] === 'v'; ['data', 'course', 'ride', 'gear', 'easy', 'ai'].forEach(f => require(path.join(__dirname, '../js', f + '.js'))); const HR = globalThis.HR, C = HR.course; let ng = 0;
const say = (n, ok, v = '') => { if (!ok) ng++; if (!ok || V) console.log(ok ? 'OK' : 'NG', n, v); };
for (const id of ['gake', 'hida', 'hyoga', 'free', 'dawn', 'kemono', 'kaze']) for (const dir of [1, -1]) for (const bd of ['b00', 'b15']) {
  let offs = 0, worst = 0, longest = 0, again = 0, n = 0, deep = 0;
  for (let s0 = 250; s0 < 2700; s0 += 310) {
    C.load(id, 5); if (id === 'free') C.extend(5200); const r = new HR.Ride('gatasu', bd); r.p = C.pos(s0, 0); r.v = [0, -8, -32]; r.ki = null; let t = 0, air = 0, back = -1; n++;
    while (t < 14 && !r.done) { t += 1 / 60; const o = !!r.off; r.step(1 / 60, { x: back < 0 ? dir : 0, y: 0, jump: back < 0 && t % 1 < .5 }); air = r.mode === 'air' ? air + 1 / 60 : 0; longest = Math.max(longest, air); if (!o && r.off) { offs++; if (back >= 0 && t - back < 3) again++; } if (r.mode !== 'down') deep = Math.min(deep, r.p[1] - C.base(r.s)); for (const e of r.ev) if (e.t === 'back') { back = t; worst = Math.max(worst, Math.abs(r.u)); } r.ev.length = 0; }
  }
  const R = /gake|hida|hyoga/.test(id); say(`${id} ${dir > 0 ? '右' : '左'} ${bd}`, longest < 7 && worst < 1 && (!R || offs > 0) && deep > -25 && again === 0, `${n} 本中 転落 ${offs}・いちばん長い滞空 ${longest.toFixed(1)} 秒・いちばん下 ${deep.toFixed(0)}m・もどってすぐまた落ちた ${again}`);
}
for (const id of ['dawn', 'kemono', 'kaze', 'gake', 'hida', 'hyoga']) for (let seed = 1; seed <= 4; seed++) { C.load(id, 7); const r = new HR.Ride(seed % 2 ? 'gatasu' : 'chinko'), p = new HR.Pilot(2, seed); let k = 0; while (!r.done && r.t < 400) { r.step(1 / 60, p.step ? p.step(r, 1 / 60) : p.input(r, 1 / 60)); for (const e of r.ev) if (e.why === '滑落') k++; r.ev.length = 0; } say(`自動走行 ${id} ${seed}`, r.done && k === 0, `転落 ${k}・転び ${r.crashes}`); }
console.log(ng ? 'NG ' + ng : '全部 OK'); process.exit(ng ? 1 : 0);
