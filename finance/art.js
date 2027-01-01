const shapes = {
  shield: "M12 3 4 6v5c0 5 3 8 8 10 5-2 8-5 8-10V6z M8.5 12l2.5 2.5 4.5-5",
  globe: "M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M3 12h18M12 3c-5.5 4-5.5 14 0 18 5.5-4 5.5-14 0-18",
  add: "M12 5v14M5 12h14",
  down: "M5 10l7 6 7-6",
  right: "M9 5l7 7-7 7",
  arrow: "M4 12h16m-6-6 6 6-6 6",
  close: "M5 5l14 14 M19 5 5 19",
  solar:
    "M16 12a4 4 0 1 1-8 0 4 4 0 1 1 8 0M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5M17.5 17.5 19 19M5 19l1.5-1.5M17.5 6.5 19 5",
  wind: "M3 8h10a3 3 0 1 0-3-3M2 12h17a2.5 2.5 0 1 0-2.5-2.5M5 16h8a3 3 0 1 1-3 3",
  hydro: "M12 2Q5 10 5 14a7 7 0 0 0 14 0Q19 10 12 2M8 14q0 3 3 3",
  other: "M14 2 4 14h7l-1 8 10-13h-7z",
  doc: "M6 3h8l5 5v13H5V3h1M14 3v6h5M9 13h6M9 17h5",
  download: "M12 3v12m-5-5 5 5 5-5M4 15v6h16v-6",
  upload: "M12 16V4M7 9l5-5 5 5M4 16v5h16v-5",
  menu: "M4 6h16M4 12h16M4 18h16",
  edit: "M4 20l4-1L20 7l-4-4L4 15z M13 6l4 4",
  gear: "M3 6h5m4 0h9M3 18h11m4 0h3M3 12h12m4 0h2M8 4v4m8 8v4m1-10v4",
  folder: "M3 5h7l2 2h9v13H3zM3 10h18",
  clear: "M4 6h16M8 6V3h8v3M6 6l1 15h10l1-15M10 10v7m4-7v7",
  tick: "M4 13l5 5 11-12",
  bank: "M2 9l10-6 10 6H2z M5 12v6m5-6v6m4-6v6m5-6v6M3 21h18",
};
export function icon(id, size = 18) {
  return `<svg aria-hidden="true"${id === "arrow" || id === "right" ? ' class="ahead"' : ""} width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="${shapes[id] || shapes.other}"/></svg>`;
}
// A layered coast, with stepped rows of panels and an offshore ridge.
export function coast() {
  const wind = (x, y, k, angle) =>
    `<g transform="translate(${x} ${y}) scale(${k})"><path d="M-1 0h2l2 103h-6z" fill="#b7e4d7"/><path d="M1 0 3 103H0Z" fill="#629b98"/><g transform="rotate(${angle})">${[0, 120, 240].map((a) => `<path transform="rotate(${a})" d="M-1 2-3-12 0-63Q3-51 2-25L1 0Z" fill="#e0f7e5"/>`).join("")}</g><circle r="3" fill="#fff1ba"/></g>`;
  return `<svg aria-hidden="true" class="coast" viewBox="0 0 590 245" preserveAspectRatio="xMaxYMax slice">
 <defs><linearGradient id="haze" x1="0" y1="0" x2=".8" y2=".4"><stop stop-color="#0a393d" stop-opacity="0"/><stop offset="1" stop-color="#32746c"/></linearGradient>
 <linearGradient id="sun" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#ffe09a"/><stop offset="1" stop-color="#f1aa63"/></linearGradient>
 <linearGradient id="veil"><stop stop-color="#0a393d"/><stop offset=".56" stop-color="#0a393d" stop-opacity="0"/></linearGradient></defs>
 <path d="M0 0h590v245H0z" fill="url(#haze)"/>
 <circle cx="422" cy="130" r="76" fill="url(#sun)"/>
 <g fill="none" stroke="#b5e2c6" opacity=".25"><circle cx="422" cy="130" r="90"/><circle cx="422" cy="130" r="108"/><circle cx="422" cy="130" r="130"/></g>
 <path fill="#d8efcd" opacity=".49" d="M110 95l276-6-135-2 85-5-226 2zM585 68l-135 1 85 3-140 4 190-1z"/>
 <path fill="#72aaa0" d="M70 184 267 113l36 7 30-8 89 23 55-34 37 14 76-40v170H70Z"/>
 <path fill="#47887e" d="M0 157 225 97l84 38 30-6 66 14 117-30 68 13v119H0Z"/>
 <path fill="#89c6aa" d="M0 154H590V245H0Z"/><path fill="#fedf91" d="M375 157h102l-102 4 56 3-70 2 75 3-113 4 146 7-88 6 128 5-34-8 42-4-80-4 36-7-51-4z"/>
 <path fill="#236c65" d="M0 178L226 140 342 155 362 169 0 172ZM451 163l139-51v53Z"/>
 ${wind(501, 92, 0.67, 23)}${wind(564, 78, 0.73, -13)}${wind(342, 110, 0.86, 8)}${wind(254, 79, 1.32, -14)}
 <path d="M0 207Q186 150 378 192T590 169V245H0Z" fill="#4f9683"/>
 <path d="M0 235Q155 173 347 210L406 245H0Z" fill="#175751"/><path d="M218 245Q374 188 590 156V245Z" fill="#124e4e"/>
 <g transform="matrix(1 -.13 -.45 .84 395 216)">${[0, 1, 2, 3].map((j) => `<g transform="translate(0 ${j * 17})">${Array.from({ length: 9 }, (_, i) => `<path d="M${i * 37} 0h34v13h-34z m17 0v13m-17-7h34" fill="#123e49" stroke="#64a6a2" stroke-width=".9"/>`).join("")}</g>`).join("")}</g>
 <path fill="url(#veil)" d="M0 0h590v245H0Z"/></svg>`;
}
