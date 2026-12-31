// Original vector illustration of central Anatolia. The array layout is illustrative.
const repeat = (n, fn) => Array.from({ length: n }, (_, i) => fn(i)).join("");
const tree = (x, y, k) => `<use href="#poplar" transform="translate(${x} ${y}) scale(${k})"/>`;
const tower = (x, y, k) => `<use href="#tower" transform="translate(${x} ${y}) scale(${k})"/>`;
const row = (x, y, s, n) =>
  `<g transform="translate(${x} ${y}) scale(${s})">${repeat(n, (i) => `<use x="${i * 134}" href="#module"/>`)}</g>`;

export function landscape() {
  const pylons = [
    [126, 385, 0.22],
    [251, 391, 0.29],
    [417, 399, 0.4],
    [688, 423, 0.78],
    [1120, 463, 1.48],
  ];
  const wires = pylons
    .slice(1)
    .map(([x, y, k], i) => {
      const [x0, y0, k0] = pylons[i];
      return [-1, 1]
        .map((dir) =>
          [227, 265, 300]
            .map((h, j) => {
              const offset = dir * (52 - j * 6);
              const a = x0 + k0 * offset,
                b = y0 - h * k0,
                c = x + k * offset,
                d = y - h * k;
              return `<path d="M${a} ${b}Q${(a + c) / 2} ${(b + d) / 2 + 0.21 * (x - x0)} ${c} ${d}" stroke-width="${0.55 + k * 0.85}"/>`;
            })
            .join(""),
        )
        .join("");
    })
    .join("");
  return `<svg viewBox="0 0 900 680" aria-hidden="true" preserveAspectRatio="xMidYMid slice" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <linearGradient id="sky" x2=".15" y2="1">
      <stop stop-color="#175461"/><stop offset=".24" stop-color="#75aaa2"/><stop offset=".46" stop-color="#ffc77e"/><stop offset=".59" stop-color="#ff9160"/></linearGradient>
    <radialGradient id="haze"><stop stop-color="#ffe895"/><stop offset="1" stop-color="#ffc056" stop-opacity="0"/></radialGradient>
    <linearGradient id="slope" x2=".1" y2="1"><stop stop-color="#7d7470"/><stop offset="1" stop-color="#f1a364"/></linearGradient>
    <linearGradient id="gold" x2=".3" y2="1"><stop stop-color="#ffcf70"/><stop offset="1" stop-color="#8d6839"/></linearGradient>
    <linearGradient id="solar" x1="0" x2=".6" y2="1"><stop stop-color="#90d5cd"/><stop offset=".29" stop-color="#39728c"/><stop offset=".7" stop-color="#224567"/><stop offset="1" stop-color="#182e53"/></linearGradient>
    <linearGradient id="treegrad"><stop stop-color="#778044"/><stop offset=".34" stop-color="#325849"/><stop offset="1" stop-color="#10393a"/></linearGradient>
    <g id="poplar"><path d="M0 0V-60" stroke="#293f36" stroke-width="4"/><path d="M0-9C-23-14-6-94-2-98C6-96 20-12 0-9Z" fill="url(#treegrad)"/></g>
    <g id="module">
      <path d="M8 2v26m89-26v26" stroke="#203038" stroke-width="5"/>
      <path d="M-19 13 0-18h131l-19 31Z" fill="#0c2339" stroke="#172638" stroke-width="3"/>
      <g transform="matrix(1 0 -.6 1 0 -22)"><rect width="131" height="31" fill="url(#solar)" stroke="#bedaec" stroke-width="1.3"/>
        <path d="M0 15.5H131${repeat(7, (i) => `M${(i + 1) * 16.375} 0V31`)}" stroke="#bee2df" stroke-width=".82" opacity=".88"/>
        <path d="M0 0H131" stroke="#fff2b8" stroke-width="1.5"/></g>
    </g>
    <g id="tower" fill="none" stroke="#253b41" stroke-linejoin="round">
      <path stroke-width="4" d="M-46 0-12-185-10-267 0-331 10-267 12-185 46 0M-39-38H39M-30-85H30M-22-134H22M-12-185H12"/>
      <path stroke-width="2.1" d="M-46 0 39-38-30-85 22-134-12-185 12-227-10-265 5-300M46 0-39-38 30-85-22-134 12-185-12-227 10-265-5-300"/>
      ${[227, 265, 300]
        .map((h, j) => {
          const w = 52 - j * 6;
          return `<path stroke-width="3" d="M-${w}-${h + 9}H${w}L8-${h + 23}H-8ZM-${w}-${h + 9}v9M${w}-${h + 9}v9M-${w - 3}-${h + 9}l31 19M${w - 3}-${h + 9}l-31 19"/>`;
        })
        .join("")}
    </g>
    <g id="storage">
      <path d="M0 0 27-14H157L130 0Z" fill="#fff4c8"/><path d="M0 0v50h130V0Z" fill="#f7d796"/><path d="M130 0v50l27-14v-50Z" fill="#82796b"/>
      <path d="M2 4h125v41H2Z" stroke="#a8845a" stroke-width="2" fill="none"/>
      <path d="M8 7v35m24 0V7M88 7v35m24 0V7" stroke="#876a49" stroke-dasharray="2 1" stroke-width="14"/>
      <path d="M62 8 47 29h12l-2 12 16-22H61Z" fill="#2f5446"/>
      <path d="M133 4v40l20-11v-39Z" fill="#2e4643"/>
    </g>
  </defs>
  <rect width="900" height="680" fill="url(#sky)"/>
  <ellipse cx="295" cy="302" rx="435" ry="337" fill="url(#haze)"/>
  <g fill="#fff4d1" opacity=".34"><path d="M-10 136q110-58 256 3l166 17H0ZM491 193q205-27 270-63l190 12v43Z"/><path d="M219 239q201-32 318 0Zm-85-65 166 15H19Zm385-76 177-12 182-46 126 17Z"/></g>
  <circle cx="294" cy="288" r="65" fill="#fff3bb"/>
  <g stroke="#fff6cc" fill="none" opacity=".49"><circle cx="294" cy="288" r="81"/><circle cx="294" cy="288" r="124" stroke-dasharray="1 7" stroke-width="3"/></g>
  <path d="M0 291 107 309 187 288 259 321 347 313 458 251 534 284 618 263 778 317 900 232v186H0" fill="url(#slope)"/>
  <path d="M344 315 458 251 428 287 449 281 390 327Zm174-18 100-34-26 18 29 0-14 22Z" fill="#ffd798" opacity=".64"/>
  <path d="M0 246 99 273 191 318 277 324 339 343 436 331 552 301 697 314 900 281V413H0Z" fill="#8c7566"/>
  <path d="M0 272 210 350 406 358 536 339 691 344 850 292 900 261V443H0Z" fill="#3b5653"/>
  <path d="M0 334 172 353 297 362 520 359 758 364 900 336V680H0Z" fill="url(#gold)"/>
  <path fill="#967c3c" d="M0 352 227 371 0 401ZM189 391l390-24h144l-176 24zM0 440 542 398 806 406 56 469Z"/>
  <path d="M0 439 586 401 900 420 900 635 0 590" fill="#545d38"/>
  <path d="M0 413 237 389 372 383Q185 421 864 417L900 468C311 442 1 452 323 387L0 424Z" fill="#e3aa6b"/>
  <g opacity=".93">${repeat(66, (i) => tree(i * 14, 367 + Math.sin(i / 6) * 8, 0.05 + (0.08 * (i % 5)) / 4))}</g>
  <g stroke="#273b3d" fill="none">${wires}</g>
  ${pylons.map((p) => tower(...p)).join("")}
  ${repeat(9, (i) => tree(710 + i * 25, 428 + i * 3, 0.24 + 0.12 * (i % 3)))}
  <g transform="rotate(-5 425 462)">
    ${row(0, 429, 0.33, 21)}${row(0, 455, 0.48, 15)}${row(0, 491, 0.62, 12)}
  </g>
  <path fill="#d69353" d="M0 554 900 446V490L0 662Z"/><path fill="#a47642" d="M0 578 900 468V490L0 624Z"/>
  <path fill="#936438" d="M0 627 900 489V680H0Z"/>
  <use href="#storage" transform="translate(608 472) scale(.82)"/><use href="#storage" transform="translate(761 458) scale(.86)"/>
  <g transform="rotate(-7 390 560)">${row(-60, 564, 1.02, 8)}${row(-60, 642, 1.48, 6)}${row(-55, 751, 1.97, 5)}</g>
  ${tree(18, 557, 1.57)}${tree(58, 560, 1.05)}${tree(891, 630, 1.46)}${tree(846, 641, 0.8)}
  <g fill="none" stroke="#33474a" stroke-width="2.6" stroke-linecap="round"><path d="M415 181q10-2 16 6 6-9 15-10M463 156q6-1 11 6 5-8 12-9M469 201q7-2 11 4 5-8 12-8"/></g>
  </svg>`;
}
