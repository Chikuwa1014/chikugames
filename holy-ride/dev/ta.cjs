/* タイムアタック：残した操作だけで、同じ走り（ゴール・区間の時間・転び）になること。アルペンボードの加速が、カービングで貯まること。
   使い方：node holy-ride/dev/ta.cjs */
const path = require('path'); ['data', 'i18n', 'course', 'gear', 'ride', 'ta', 'easy', 'ai'].forEach(f => { try { require(path.join(__dirname, '../js', f + '.js')); } catch (e) { if (f !== 'i18n') throw e; } }); const HR = globalThis.HR, C = HR.course, TA = HR.ta; let ng = 0; const ok = (c, m) => { if (!c) { ng++; console.log('NG', m); } }, rows = [];
function go(r, next) { const sp = []; let q0 = 0; while (!r.done && r.t < 300) { r.step(1 / 60, next(r)); r.ev.length = 0; if (r.done) break; const q = C.sect(r.s); if (q !== q0) { q0 = q; sp.push(r.t); } } sp.push(r.t); return sp; }
for (const c of ['dawn', 'kemono', 'kaze', 'gake', 'hida', 'hyoga']) for (const [ch, b, easy] of [['gatasu', 'b00', 0], ['chinko', 'b00', 1], ['gatasu', 'b15', 0], ['chinko', 'b15', 0]]) {
  C.load(c, TA.SEED); const mk = () => { const r = new HR.Ride(ch, b); r.easy = !!easy; r.nobig = true; return r; }, r = mk(), pi = new HR.Pilot(1, 3), run = new TA.Run(); let n = 0;
  const A = go(r, r => { const I = Object.assign({}, pi.input(r)); n++; I.x = (I.x || 0) * .93 + .05 * Math.sin(n * .7); if (n % 400 > 380 && r.mode === 'ground') I.gt = [0, 1]; return run.read(I); }), s = run.end();
  C.load(c, TA.SEED); const g = new TA.Ghost(s), r2 = mk(), B = go(r2, () => g.next() || {});
  ok(r.done && r.t < 300, c + ' 完走しない'); ok(A.join() === B.join() && r.crashes === r2.crashes && r.score === r2.score, `${c} ${ch} ${b} 再現が違う ${A.map(TA.fmt)} / ${B.map(TA.fmt)}`); ok(A.length === C.sects.length, c + ' 区間の数 ' + A.length); rows.push({ コース: c, 人: ch, 板: b, 初心者: easy, 時間: TA.fmt(r.t), 転び: r.crashes, 操作の大きさ: s.length });
}
// 表示
ok(TA.fmt(94.2) === '1:34.20' && TA.fmt(59.999) === '1:00.00' && TA.diff(-.42) === '−0.42' && TA.diff(.001) === '±0.00', '時間の書き方'); { const a = {}; for (let i = 0; i < 20; i++) TA.put(a, 'k' + i, { v: HR.VERSION, t: i }); ok(Object.keys(a).length === TA.KEEP && !a.k0 && TA.get(a, 'k19', 19) && !TA.get(a, 'k19', 18), '置き場'); a.k19.v = '0'; ok(!TA.get(a, 'k19', 19), '版が違う操作を使っている'); }
// 加速：倒し続けるとき・まっすぐのとき、2 秒でどれだけ貯まるか
const fill = (b, x) => { C.load('kaze', TA.SEED); const r = new HR.Ride('gatasu', b); let t = 0, d = 1; while (r.t < 9) { r.step(1 / 60, { x: 0, y: 0 }); } r.boost = 0; let tt = 0; while (tt < 2) { if (Math.floor(tt / .7) % 2) d = -1; else d = 1; r.step(1 / 60, { x: x * d, y: 0 }); tt += 1 / 60; } return +r.boost.toFixed(2); };
const f = { アルペン倒す: fill('b15', 1), アルペンまっすぐ: fill('b15', 0), ふつう倒す: fill('b00', 1), ふつうまっすぐ: fill('b00', 0) }; console.log('2 秒で貯まる割合', f); ok(f.アルペン倒す > .35 && f.アルペン倒す > f.ふつう倒す * 2 && f.アルペンまっすぐ < .1, '貯まり方'); ok(f.ふつう倒す === f.ふつうまっすぐ, 'ふつうの板まで変わった');
console.table(rows); console.log(ng ? 'NG ' + ng : 'OK'); process.exit(ng ? 1 : 0);
