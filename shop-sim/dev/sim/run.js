// 使い方：号口のフォルダで python3 -m http.server 8090 を動かし、node shop-sim/dev/sim/run.js 回数 日数 棚の決め方 難易度 …
//   例：node shop-sim/dev/sim/run.js 24 504 margin easy normal hard inferno（同時に3つずつ動かす）
// 結果は /tmp/shop-sim-sim/res-*.json と、画面に難易度ごとのまとめ（2026-10-29 に2店舗目のタイミング、v2.5.1 で難易度ごとの詰みやすさの試算に使った）
const { chromium } = require('playwright');
const fs = require('fs');
const [N, days, rule] = [+process.argv[2] || 3, +process.argv[3] || 252, process.argv[4] || 'margin'];
const diffs = process.argv.slice(5).length ? process.argv.slice(5) : ['hard'];
const OUT = '/tmp/shop-sim-sim';
const med = a => a.length ? a.slice().sort((x, y) => x - y)[a.length >> 1] : null;
(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const b = await chromium.launch(process.env.PW_CHROME ? { executablePath: process.env.PW_CHROME } : {});
  const jobs = diffs.flatMap(d => Array.from({ length: N }, () => d)), res = Object.fromEntries(diffs.map(d => [d, []]));
  const one = async diff => {
    const ctx = await b.newContext();
    await ctx.addInitScript(() => { localStorage.setItem('shop-sim-tutorial', '1'); localStorage.setItem('shop-sim-tutorial-co', '1'); });
    const pg = await ctx.newPage();
    pg.on('pageerror', e => console.log('PAGEERR', e.message));
    await pg.goto('http://localhost:8090/shop-sim/');
    await pg.waitForTimeout(300);
    await pg.addScriptTag({ path: __dirname + '/bot.js' });
    res[diff].push(await pg.evaluate(o => SIM(o), { days, slotRule: rule, diff }));
    await ctx.close();
  };
  await Promise.all([0, 1, 2].map(async () => { while (jobs.length) await one(jobs.shift()); }));
  for (const d of diffs) {
    const R = res[d], O = R.filter(r => r.over), why = {};
    O.forEach(r => { const k = r.overMsg ? r.overMsg.slice(0, 14) : '倒産ライン'; why[k] = (why[k] || 0) + 1; });
    console.log(`■ ${d}：${R.length}回 × ${days}日　倒産 ${O.length}（${JSON.stringify(why)}）　倒産した日の中央値 ${med(O.map(r => r.day))}`);
    for (let m = 6; m * 7 <= days; m += 6) {
      const A = R.map(r => r.months[m - 1]).filter(Boolean);
      const hit = R.flatMap(r => r.months.slice(m - 6, m)), k = hit.filter(x => x.sales >= x.quota).length;
      console.log(`  ${m}ヶ月目：残り ${A.length}　売上 ${med(A.map(x => x.sales))}　ノルマ ${med(A.map(x => x.quota))}　所持金 ${med(A.map(x => x.money))}　棚 ${med(A.map(x => x.slots))}　幸福度 ${med(A.map(x => x.happy))}　半年のノルマ達成 ${hit.length ? Math.round(k / hit.length * 100) : '-'}%`);
    }
    fs.writeFileSync(`${OUT}/res-${d}-${rule}-${N}.json`, JSON.stringify(R));
  }
  await b.close();
})();
