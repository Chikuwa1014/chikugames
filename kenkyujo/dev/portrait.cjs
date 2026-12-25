// 応接室の所長の肖像画（デフォルメした絵）を描く。使い方：node dev/portrait.cjs assets/tex/portrait.jpg（Playwright が要る）
// 開発者の指定した見本の特徴（真ん中わけのくせ毛・細い眉・切れ長の目・丸い鼻・厚めのくちびる・小花柄のシャツ）を図形で描いたもの。写真は使わない・入れない。
const { chromium } = require('playwright'), path = require('path'), fs = require('fs');
const W = 640, H = 782;   // 絵の板 .9×1.1m と同じ比
let seed = 11; const R = (a = 0, b = 1) => { seed = (seed * 16807) % 2147483647; return a + (b - a) * seed / 2147483647; };
const LINE = '#2a140c';
// 背景の筆あと
let bg = ''; for (let i = 0; i < 260; i++) { const x = R(-40, W), y = R(-20, H), l = R(60, 190), c = ['#5b4025', '#6a4b2b', '#4a321d', '#77573363', '#3d2817'][i % 5]; bg += `<path d="M${x} ${y}q${l / 2} ${R(-22, 22)} ${l} ${R(-14, 14)}" stroke="${c}" stroke-width="${R(9, 26)}" opacity=".33" fill="none" stroke-linecap="round"/>`; }
// 小花柄
let fl = ''; const pts = [];
for (let t = 0; t < 2600 && pts.length < 130; t++) { const x = R(170, 470), y = R(560, H + 10); if (pts.every(p => Math.hypot(p[0] - x, p[1] - y) > 20)) pts.push([x, y]); }
for (const [x, y] of pts) { const r = R(3.6, 5), a0 = R(0, 6), c = ['#efe6d2', '#e2d4ba', '#cfd3da'][Math.floor(R(0, 3))]; for (let k = 0; k < 5; k++) { const a = a0 + k * 1.2566; fl += `<ellipse cx="${x + Math.cos(a) * r}" cy="${y + Math.sin(a) * r}" rx="${r * .72}" ry="${r * .5}" transform="rotate(${a * 57.3} ${x + Math.cos(a) * r} ${y + Math.sin(a) * r})" fill="${c}"/>`; }
  fl += `<circle cx="${x}" cy="${y}" r="1.7" fill="#5a4a5e"/><path d="M${x + r * 1.6} ${y + r}q5 2 7 7" stroke="#8d93a6" stroke-width="1.6" fill="none"/>`; }
const FACE = 'M172 300C164 372 168 440 192 490C218 540 268 566 322 566C376 566 426 540 450 488C474 438 478 372 470 298C458 208 404 160 322 160C240 160 184 210 172 300Z';
const SHIRT = 'M226 566L160 640L150 790H490L478 640L418 566L322 640Z';
const eye = (cx, m) => `<g transform="translate(${cx} 356) scale(${m} 1)">
  <path d="M-41 2C-24 -8 14 -11 40 -2C22 9 -20 10 -41 2Z" fill="#f3e6d2"/>
  <clipPath id="e${cx}"><path d="M-41 2C-24 -8 14 -11 40 -2C22 9 -20 10 -41 2Z"/></clipPath>
  <g clip-path="url(#e${cx})"><circle cx="${m * 1}" cy="-2" r="12.5" fill="#3a1f12"/><circle cx="${m * 1}" cy="-2" r="6.5" fill="#0c0503"/><path d="M-44 -4C-24 -18 14 -22 44 -8V-24H-44Z" fill="#00000055"/></g><circle cx="${m * -4}" cy="-5" r="2.8" fill="#fff"/>
  <path d="M-46 4C-26 -10 16 -14 43 -3" stroke="${LINE}" stroke-width="7" fill="none" stroke-linecap="round"/><path d="M-34 -13C-12 -21 18 -21 37 -11" stroke="#8a4a2c" stroke-width="3" fill="none" stroke-linecap="round"/>
  <path d="M-30 13C-12 19 16 18 32 9" stroke="#9c5a38" stroke-width="3" fill="none" stroke-linecap="round" opacity=".8"/></g>`;
const curl = (d, w = 5, c = '#1b0f0b') => `<path d="${d}" stroke="${c}" stroke-width="${w}" fill="none" stroke-linecap="round"/>`;
const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}"><defs>
<radialGradient id="b" cx=".42" cy=".36" r=".8"><stop offset="0" stop-color="#8a6538"/><stop offset=".6" stop-color="#523a20"/><stop offset="1" stop-color="#22150b"/></radialGradient>
<linearGradient id="s" x1="0" y1="0" x2="1" y2=".35"><stop offset="0" stop-color="#f3b98a"/><stop offset=".55" stop-color="#e09a6a"/><stop offset="1" stop-color="#c0744a"/></linearGradient>
<linearGradient id="h" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#4a2f22"/><stop offset=".5" stop-color="#2b1812"/><stop offset="1" stop-color="#170c09"/></linearGradient>
<linearGradient id="j" x1="0" y1="0" x2="1" y2=".4"><stop offset="0" stop-color="#3f4550"/><stop offset="1" stop-color="#15181e"/></linearGradient>
<clipPath id="cf"><path d="${FACE}"/></clipPath><clipPath id="cs"><path d="${SHIRT}"/></clipPath>
<filter id="oil" x="0" y="0" width="1" height="1"><feTurbulence type="fractalNoise" baseFrequency=".035 .05" numOctaves="3" seed="4"/><feDisplacementMap in="SourceGraphic" scale="6"/></filter></defs>
<rect width="${W}" height="${H}" fill="url(#b)"/>${bg}
<g filter="url(#oil)" stroke-linejoin="round">
<!-- うしろの髪 -->
<path d="M158 356C140 346 148 326 136 308C122 290 136 272 126 250C118 226 138 212 142 190C146 164 170 160 184 138C200 112 228 116 248 96C270 74 300 88 324 78C352 66 376 84 398 88C426 90 440 112 458 124C484 134 484 160 500 178C520 196 508 218 518 240C530 262 514 280 518 302C520 326 500 336 494 356Z" fill="url(#h)" stroke="${LINE}" stroke-width="7"/>
<!-- 耳・首 -->
<path d="M182 352C158 332 142 352 148 384C152 414 168 436 188 426Z" fill="#dc9365" stroke="${LINE}" stroke-width="6"/><path d="M460 352C484 332 500 352 494 384C490 414 474 436 454 426Z" fill="#b9693f" stroke="${LINE}" stroke-width="6"/>
<path d="M160 366q12 14 12 40M482 366q-12 14 -12 40" stroke="#8a4a2c" stroke-width="4" fill="none" stroke-linecap="round"/>
<path d="M232 500V606L322 676L412 606V500Z" fill="#b26a42" stroke="${LINE}" stroke-width="6"/><path d="M232 540C280 604 366 604 412 534V500H232Z" fill="#7d4428"/>
<!-- シャツ（小花柄） -->
<path d="${SHIRT}" fill="#1d2030"/><g clip-path="url(#cs)">${fl}<path d="M322 640V790" stroke="#0c0e16" stroke-width="5"/><circle cx="334" cy="700" r="9" fill="#e9dcc2" stroke="#6a5a40" stroke-width="3"/><circle cx="331" cy="699" r="1.6"/><circle cx="337" cy="699" r="1.6"/></g>
<path d="M248 556L206 596L244 664L322 652L258 590Z" fill="#262a3c" stroke="${LINE}" stroke-width="6"/><path d="M398 556L440 596L402 664L322 652L388 590Z" fill="#1a1d2b" stroke="${LINE}" stroke-width="6"/>
${[[236, 598], [262, 632], [230, 624], [286, 644], [410, 598], [384, 632], [416, 624], [358, 644]].map(([x, y]) => [0, 1, 2, 3, 4].map(k => `<circle cx="${x + Math.cos(k * 1.2566) * 4.4}" cy="${y + Math.sin(k * 1.2566) * 4.4}" r="3" fill="#e8dcc6"/>`).join('') + `<circle cx="${x}" cy="${y}" r="2" fill="#5a4a5e"/>`).join('')}
<!-- 上着 -->
<path d="M222 590C150 612 74 628 48 690C36 724 30 760 28 800H300L246 690Z" fill="url(#j)" stroke="${LINE}" stroke-width="7"/><path d="M422 590C494 612 570 628 596 690C608 724 614 760 616 800H344L400 690Z" fill="#1a1d24" stroke="${LINE}" stroke-width="7"/>
<path d="M222 590L186 640L206 676L184 690L300 800L248 676Z" fill="#4a515e" stroke="${LINE}" stroke-width="6"/><path d="M422 590L458 640L438 676L460 690L344 800L396 676Z" fill="#262a33" stroke="${LINE}" stroke-width="6"/>
<circle cx="206" cy="654" r="8" fill="#e2b04a" stroke="${LINE}" stroke-width="3"/>
<!-- 顔 -->
<path d="${FACE}" fill="url(#s)"/><g clip-path="url(#cf)">
<path d="M480 150C420 260 446 330 424 400C410 460 366 530 300 570H500Z" fill="#9c5231" opacity=".5"/><path d="M170 180H470V262C420 232 350 226 300 232C240 240 200 262 170 320Z" fill="#8a4528" opacity=".42"/>
<ellipse cx="226" cy="424" rx="38" ry="24" fill="#e4714f" opacity=".14"/><ellipse cx="416" cy="424" rx="34" ry="24" fill="#c4502f" opacity=".12"/><path d="M200 470C240 452 284 466 322 462C360 466 404 452 444 468C440 520 380 572 322 572C262 572 206 524 200 470Z" fill="#5a4438" opacity=".20"/><path d="M232 262q40 -20 84 -12" stroke="#ffdcb4" stroke-width="16" opacity=".5" fill="none" stroke-linecap="round"/></g>
<path d="${FACE}" fill="none" stroke="${LINE}" stroke-width="7"/>
<!-- 眉・目・鼻・口 -->
<path d="M194 314C222 300 256 306 288 322C254 316 224 312 194 314Z" fill="#2a1610" stroke="#2a1610" stroke-width="4"/><path d="M448 314C420 300 386 306 354 322C388 316 418 312 448 314Z" fill="#2a1610" stroke="#2a1610" stroke-width="4"/>
<path d="M312 306q-5 12 -1 24M331 306q5 12 1 24" stroke="#9c5a38" stroke-width="4" fill="none" stroke-linecap="round"/>
${eye(246, 1)}${eye(396, -1)}
<path d="M336 350C340 384 352 408 362 426C366 444 350 450 338 448C328 458 312 458 304 448C290 450 276 442 282 424" fill="#c57a4e" fill-opacity=".45" stroke="${LINE}" stroke-width="5" stroke-linecap="round"/><path d="M296 440q8 -7 16 1M332 441q8 -8 16 -1" stroke="${LINE}" stroke-width="6" fill="none" stroke-linecap="round"/><path d="M308 408q8 -9 17 -3" stroke="#ffe0bd" stroke-width="8" fill="none" stroke-linecap="round" opacity=".8"/>
<path d="M272 502C290 489 306 483 321 489C336 483 354 489 372 500C356 517 340 524 322 524C304 524 288 518 272 502Z" fill="#bd6b50"/><path d="M272 502C290 489 306 483 321 489C336 483 354 489 372 500C352 500 338 503 322 505C306 503 290 501 272 502Z" fill="#96493a"/>
<path d="M264 505C274 499 296 501 322 505C348 501 370 497 380 503" stroke="${LINE}" stroke-width="5.5" fill="none" stroke-linecap="round"/><path d="M304 514q18 5 34 0" stroke="#d99078" stroke-width="5" fill="none" stroke-linecap="round" opacity=".7"/><path d="M302 536q20 6 40 0" stroke="#8a4a2c" stroke-width="4" fill="none" stroke-linecap="round"/><path d="M248 462q-10 12 -10 24M394 460q10 12 10 24" stroke="#9c5a38" stroke-width="3.5" fill="none" stroke-linecap="round"/>
<!-- 前髪：真ん中より左でわけて、くるんと落ちる -->
<path d="M284 148C270 168 262 176 246 184C238 204 222 206 214 226C200 238 206 258 196 274C192 292 184 300 178 318C164 322 152 312 152 296C138 278 148 258 144 238C150 212 158 204 164 184C180 158 194 148 216 132C240 112 268 108 294 114Z" fill="url(#h)" stroke="${LINE}" stroke-width="6"/>
<path d="M278 150C296 162 316 160 330 176C346 178 350 194 364 200C366 218 384 220 386 238C392 254 410 252 414 270C420 284 436 280 440 296C452 304 464 300 470 312C484 306 488 290 486 274C500 256 492 238 494 220C488 196 478 186 470 168C452 146 436 132 410 122C368 98 300 98 278 150Z" fill="url(#h)" stroke="${LINE}" stroke-width="6"/>
${curl('M256 134C238 156 206 156 198 184C182 202 190 220 176 240C166 256 176 270 168 290', 5, '#6a4632')}${curl('M268 144C250 166 228 172 220 196C206 208 204 224 198 240', 4, '#543626')}${curl('M302 120C336 122 344 140 372 146C388 164 408 166 416 188C432 200 430 222 448 234C452 252 466 256 466 276', 6, '#6a4632')}${curl('M300 142C326 146 334 162 356 170C368 188 386 190 392 210C402 224 416 226 422 244', 4, '#543626')}${curl('M366 106C396 110 412 130 434 140C448 160 468 166 470 192C482 212 474 230 482 250', 4, '#50301f')}
${curl('M206 250C202 276 214 288 202 302C192 308 188 296 196 292', 4)}${curl('M372 212C378 236 398 244 396 266C390 280 404 286 410 276', 4)}${curl('M392 246C404 262 424 268 420 288', 4)}
${curl('M144 304C124 306 130 326 114 330', 4)}${curl('M508 298C528 304 520 324 538 330C548 330 548 318 540 318', 4)}${curl('M292 92C278 64 250 62 240 76C236 88 250 92 254 82', 4)}${curl('M326 82C342 56 376 54 384 70', 4)}${curl('M440 110C464 94 484 106 478 120', 4)}${curl('M168 156C146 146 134 164 146 174', 4)}${curl('M508 214C528 206 536 222 526 232', 4)}
</g></svg>`;
(async () => {
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: W, height: H } });
  await p.setContent(`<body style="margin:0"><canvas id="c" width="${W}" height="${H}"></canvas>`);
  const url = await p.evaluate(async ([svg, W, H]) => {   // 画布の目・筆のむら・ふちの暗さ・古びた色を足す
    const im = new Image(); im.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg); await im.decode(); const c = document.getElementById('c'), x = c.getContext('2d'); x.drawImage(im, 0, 0);
    const g = x.getImageData(0, 0, W, H), d = g.data; let s = 5; const r = () => (s = s * 16807 % 2147483647) / 2147483647;
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const o = (j * W + i) * 4, v = Math.hypot((i / W - .5) / .66, (j / H - .45) / .68), k = (1 + .05 * Math.sin(i * 2.1) * Math.cos(j * .4) + .04 * Math.sin(j * 2.1) + (r() - .5) * .07) * (1 - .5 * Math.max(0, v - .5)); d[o] *= k; d[o + 1] *= k * .97; d[o + 2] *= k * .88; }
    x.putImageData(g, 0, 0); return c.toDataURL('image/jpeg', .88);
  }, [svg, W, H]);
  fs.writeFileSync(path.resolve(process.argv[2]), Buffer.from(url.split(',')[1], 'base64')); await b.close();
})();
