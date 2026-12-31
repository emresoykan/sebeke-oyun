// Şehir arayüzü simgeleri: 24 birimlik ızgara, 1,8 çizgi
const P={
  map:'<path d="M3 6.5 9 4l6 2.5L21 4v13.5L15 20l-6-2.5L3 20z"/><path d="M9 4v13.5M15 6.5V20"/>',
  build:'<path d="M4 20 13 11"/><path d="m11 6 3-3 7 7-3 3z"/><path d="m13 8-3 3 3 3 3-3"/>',
  energy:'<path d="M3 13h4l2.5-7 4 12L16 11l1.5 2H21"/>',
  market:'<path d="M4 20V10M10 20V4M16 20v-7M21 20H3"/>',
  firm:'<path d="M4 20V8l7-4v16M11 20h9V11h-9"/><path d="M7 11v.01M7 14.5v.01M14.5 14.5v.01M17 14.5v.01"/>',
  back:'<path d="m14 5-7 7 7 7"/>',close:'<path d="m6 6 12 12M18 6 6 18"/>',pause:'<path d="M8 5v14M16 5v14" stroke-width="3"/>',play:'<path d="M7 4.5v15l12-7.5z" fill="currentColor"/>',
  skip:'<path d="M5 5v14l9-7z" fill="currentColor"/><path d="M18 5v14"/>',layers:'<path d="m12 3 9 5-9 5-9-5z"/><path d="m3 12.5 9 5 9-5M3 17l9 5 9-5"/>',undo:'<path d="M9 7 4 12l5 5"/><path d="M4 12h10a6 6 0 0 1 0 12" transform="translate(0 -4)"/>',
  coin:'<circle cx="12" cy="12" r="8.5"/><path d="M14.8 9c-.6-1-1.6-1.4-2.8-1.4-1.600 0-2.800.8-2.800 2.100 0 3 5.800 1.400 5.800 4.500 0 1.400-1.300 2.200-3 2.200-1.400 0-2.500-.5-3.100-1.600M12 6v12"/>',
  people:'<circle cx="9" cy="8" r="3.2"/><path d="M3.500 19c0-3.300 2.400-5.500 5.500-5.500s5.500 2.200 5.500 5.500M15.500 5.200a3.200 3.200 0 0 1 0 5.700M17 14c2.200.6 3.600 2.400 3.600 5"/>',
  bolt:'<path d="M13 2.500 5 13.500h6l-1 8 8-11h-6z"/>',smile:'<circle cx="12" cy="12" r="8.500"/><path d="M8.500 14.200c1.800 2.200 5.200 2.200 7 0M9 9.500v.01M15 9.500v.01"/>',star:'<path d="m12 3.500 2.600 5.400 5.900.8-4.300 4.100 1 5.900L12 16.900l-5.200 2.800 1-5.900L3.500 9.700l5.900-.8z"/>',
  warn:'<path d="M12 4 2.800 19.500h18.400zM12 10v4.500M12 17v.01"/>',check:'<path d="m5 12.500 4.500 4.500L19 7"/>',menu:'<path d="M4 7h16M4 12h16M4 17h16"/>',eye:'<path d="M2.500 12S6 5.500 12 5.500 21.500 12 21.500 12 18 18.500 12 18.500 2.500 12 2.500 12z"/><circle cx="12" cy="12" r="2.800"/>',
  pvs:'<path d="M5 17 8 7h11l-3 10zM10 7l-2.500 10M14.700 7l-2.500 10M6.500 12h11"/>',pv:'<path d="M3 13.500 5 6h14l2 7.500zM12 6v7.500M7.500 6 6.800 13.500M16.500 6l.7 7.500M4 10h16M12 13.500V19M8 19h8"/>',
  wt:'<path d="M12 10.500V21M12 10.500 7.500 3.500M12 10.500l8-.8M12 10.500 8 17.500M9.500 21h5"/><circle cx="12" cy="10.500" r="1.300"/>',bess:'<rect x="3" y="7" width="16" height="10" rx="2"/><path d="M21.500 10.500v3M7 10v4M10.500 10v4M14 10v4"/>',
  bio:'<path d="M3 18a6 6 0 0 1 12 0zM15 18h6v-6h-4M9 12V9c0-2 2-4 5-4 0 3-2 4.500-5 4.500"/>',tr:'<circle cx="12" cy="8.500" r="4.500"/><circle cx="12" cy="15.500" r="4.500"/><path d="M12 2v2M12 20v2"/>',
  oh:'<path d="M6 21 7.500 5M18 21 16.500 5M4 8h7M13 8h7M7.500 8c2 3 7 3 9 0"/>',ug:'<path d="M3 9h18M5 9v3a3 3 0 0 0 3 3h8a3 3 0 0 1 3 3v2" stroke-dasharray="3 2.200"/><path d="M3 6h18"/>',
  r1:'<path d="M8 21 10 3M16 21 14 3" stroke-dasharray="2 2"/>',r2:'<path d="M7 21 10 3M17 21 14 3M12 5v3M12 11v3M12 17v3"/>',r3:'<path d="M4 21 8 3M20 21 16 3M10 21l.7-18M14 21l-.7-18"/>',
  r:'<path d="M4 11 12 4l8 7M6 9.500V20h12V9.500M10 20v-5h4v5"/>',c:'<path d="M4 9.500 5.500 4h13L20 9.500M4 9.500c0 3 4 3 4 0 0 3 4 3 4 0 0 3 4 3 4 0 0 3 4 3 4 0M5.500 12v8h13v-8"/>',i:'<path d="M3 20V10l5 3.500V10l5 3.500V10l5 3.500V4h3v16z"/>',z0:'<rect x="4" y="4" width="16" height="16" rx="2" stroke-dasharray="3 2.500"/><path d="m9 9 6 6M15 9l-6 6"/>',
  ev:'<path d="M5 20V5a1.500 1.500 0 0 1 1.500-1.500h6A1.500 1.500 0 0 1 14 5v15M3.500 20h12M14 11h2a1.500 1.500 0 0 1 1.500 1.500V16a1.500 1.500 0 0 0 3 0V9l-2.500-2.500M10 7l-2 4h3l-2 4"/>',park:'<path d="M12 21v-6M12 15c-4 0-6-2-6-5 0-4 3-7 6-7s6 3 6 7c0 3-2 5-6 5z"/>',sch:'<path d="M12 4 2.500 9 12 14l9.500-5zM6.500 11.500V17c1.500 1.600 9.500 1.600 11 0v-5.500M21.500 9v5"/>',hos:'<rect x="4" y="4" width="16" height="16" rx="3"/><path d="M12 8v8M8 12h8"/>',
  del:'<path d="M5 7h14M10 4h4M7 7l1 13h8l1-13"/>',info:'<circle cx="12" cy="12" r="8.500"/><path d="M12 11v5M12 8v.01"/>',arrow:'<path d="m9 5 7 7-7 7"/>',target:'<circle cx="12" cy="12" r="7"/><path d="M12 2v5M12 17v5M2 12h5M17 12h5"/>',save:'<path d="M5 4h11l3 3v13H5zM8 4v5h7V4M8 20v-6h8v6"/>',loop:'<path d="M5 12a7 7 0 0 1 12-5l2 2M19 12a7 7 0 0 1-12 5l-2-2M19 4v5h-5M5 20v-5h5"/>'
};
export const ic=(k,s=22)=>`<svg viewBox="0 0 24 24" width="${s}" height="${s}" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${P[k]||P.info}</svg>`;
