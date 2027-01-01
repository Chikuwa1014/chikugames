/* アルペンボード：曲がり続けながらギネス世界記録の速さ（201.907km/h）まで出ること・それをこえないこと・全コースを最後まで滑れること。
   使い方：node holy-ride/dev/alpine.cjs [v]（v＝くわしく） */
const path = require('path'); ['data', 'i18n', 'course', 'gear', 'ride', 'easy', 'ai'].forEach(f => { try { require(path.join(__dirname, '../js', f + '.js')); } catch (e) { if (f !== 'i18n') throw e; } }); const HR = globalThis.HR, C = HR.course, V = process.argv[2] === 'v', MAX = HR.T.alpV * 3.6; let ng = 0; const rows = [];
function run(course, ch, mode, easy) {   // mode：carve＝左右に深く倒し続ける、pilot＝自動運転
  C.load(course, 5); const r = new HR.Ride(ch, 'b15'), pi = new HR.Pilot(1, 3); r.easy = !!easy; let air = 0, top = 0, tc = 0, deep = 0, ground = 0, first = null, far = 0, d = 1, tt = 0; const log = [];
  while (!r.done && r.t < 300 && !(C.L === Infinity && r.s > 6000)) {
    if (C.L === Infinity && C.ready < r.s + 1500) C.extend(r.s + 1500);
    let I = pi.input(r); if (mode === 'carve') { I = { x: 0, y: 0, jump: false, grab: null }; if (r.mode === 'ground') { tt += 1 / 60; const a = Math.min(8, C.w(r.s) * .45), cx = (C.cx(r.s + r.speed * .5) - C.cx(r.s)) / (r.speed * .5), e = r.head - cx; if (d > 0 ? r.u > a * .3 && e > .05 || e > .34 : r.u < -a * .3 && e < -.05 || e < -.34) d = -d; I.x = d; } }
    r.step(1 / 60, I); const k = r.speed * 3.6; if (r.mode === 'ground') { ground++; if (Math.abs(I.x) > .6) { deep++; tc = Math.max(tc, k); } if (first === null && k > MAX * .98) first = r.t; } top = Math.max(top, r.mode === 'ground' ? k : 0); far = Math.max(far, Math.abs(r.u) - C.w(r.s));
    for (const e of r.ev) { if (e.t === 'crash') log.push(`転び s=${r.s.toFixed(0)} u=${r.u.toFixed(1)} ${e.why} ${k.toFixed(0)}km/h`); if (e.t === 'land' && e.real && V) log.push(`着地 s=${r.s.toFixed(0)} 滞空${e.at.toFixed(1)} ${k.toFixed(0)}km/h ${e.q}`); } r.ev.length = 0;
  }
  const q = r.result(); rows.push({ コース: course, 人: ch, 滑り方: mode + (easy ? '・初心者' : ''), 秒: +r.t.toFixed(0), 最高: +top.toFixed(1), 曲がり中の最高: +tc.toFixed(1), 倒していた割合: +(deep / ground).toFixed(2), '98%まで秒': first && +first.toFixed(0), 滞空: +r.maxAir.toFixed(1), 転び: r.crashes, はみ出し: +far.toFixed(0), 点: q.total }); if (V) console.log(course, ch, mode, log.join('\n  ')); return { top, tc, done: r.done || C.L === Infinity };
}
for (const c of ['dawn', 'kemono', 'kaze', 'gake', 'hida', 'hyoga', 'free']) for (const ch of ['gatasu', 'chinko']) for (const m of ['carve', 'pilot']) { const q = run(c, ch, m); if (q.top > MAX + .1 || !q.done || m === 'carve' && c !== 'kemono' && q.tc < MAX * .98) { ng++; console.log('NG', c, ch, m, q); } }
run('dawn', 'gatasu', 'pilot', true); console.table(rows); console.log(ng ? 'NG ' + ng : 'OK'); process.exit(ng ? 1 : 0);
