// Icone disegnate, tutte su 64x64 con contorno spesso.
const C = 'stroke="#0b0f26" stroke-width="4" stroke-linejoin="round" stroke-linecap="round"';
const L = 'fill="none" stroke="currentColor" stroke-width="6" stroke-linejoin="round" stroke-linecap="round"';
const CUORE = 'M32 56C10 41 6 30 6 22 6 13 13 8 20 8c6 0 10 3 12 8 2-5 6-8 12-8 7 0 14 5 14 14 0 8-4 19-26 34z';
const SCUDO = 'M32 5c8 6 16 8 24 8 1 22-6 38-24 46C14 51 7 35 8 13c8 0 16-2 24-8z';

const D = {
  pistola: `<g ${C}><path d="M20 32 9 55c-1 3 1 4 3 5l8 2c2 0 3-1 4-3l8-20z" fill="#a5642f"/><path d="M36 35c0 9-11 9-12 1" fill="none"/>
    <path d="M12 17l-5-5" /><path d="M10 17h16v19H15c-4 0-6-4-6-8z" fill="#aeb9d6"/><path d="M34 19h27v11H34z" fill="#dfe6f7"/><path d="M55 19v-5h4v5" fill="#dfe6f7"/>
    <rect x="21" y="14" width="17" height="21" rx="4" fill="#8d9ac0"/><path d="M27 19v11M33 19v11" stroke-width="3"/></g>`,
  scudo: `<g ${C}><path d="${SCUDO}" fill="#4cc9f0"/><path d="M32 13c6 4 11 5 17 6 0 16-5 26-17 32z" fill="#2a8fc4" stroke="none"/><path d="M22 31l8 8 14-16" fill="none" stroke="#fff4dc" stroke-width="6"/></g>`,
  scudorotto: `<g ${C}><path d="M30 6C23 11 16 13 8 13c-1 21 5 37 20 45l5-13-8-9 9-10-7-9z" fill="#8d9ac0"/><path d="M39 9c5 3 11 4 17 4 1 20-5 35-20 44l5-13-8-9 9-10-7-8z" fill="#6a78a5"/></g>`,
  proiettile: `<g ${C}><path d="M22 26C22 14 27 7 32 4c5 3 10 10 10 22z" fill="#d98236"/><rect x="20" y="26" width="24" height="27" rx="2" fill="#ffc83d"/><path d="M27 32v14" stroke="#fff4dc"/><rect x="17" y="52" width="30" height="8" rx="3" fill="#ff9f1c"/></g>`,
  cuore: `<g ${C}><path d="${CUORE}" fill="#ef3e4a"/><path d="M15 22c0-4 3-6 6-6" fill="none" stroke="#ffb3b8"/></g>`,
  cuorevuoto: `<path d="${CUORE}" fill="rgba(11,15,38,.45)" stroke="#0b0f26" stroke-width="4"/>`,
  shot: `<g ${C}><path d="M14 10h36l-5 46c0 2-2 3-4 3H23c-2 0-4-1-4-3z" fill="#e9f3ff"/><path d="M17 25h30l-3 25H20z" fill="#ff9f1c" stroke="none"/><path d="M17 25h30" stroke="#ffc83d"/><path d="M14 10h36l-5 46c0 2-2 3-4 3H23c-2 0-4-1-4-3z" fill="none"/></g>`,
  acqua: `<g ${C}><path d="M12 6h40l-5 50c0 2-2 4-4 4H21c-2 0-4-2-4-4z" fill="#eaf7ff"/><path d="M15 22c6-4 11 4 17 0s11 4 17 0l-3 32H18z" fill="#4cc9f0" stroke="none"/><circle cx="26" cy="38" r="3" fill="#fff" stroke="none"/><circle cx="36" cy="46" r="2.5" fill="#fff" stroke="none"/><path d="M12 6h40l-5 50c0 2-2 4-4 4H21c-2 0-4-2-4-4z" fill="none"/></g>`,
  ciabatta: `<g ${C} transform="rotate(38 32 32)"><path d="M32 1c13 0 19 9 18 21-1 8-4 13-4 20 1 12-4 21-14 21s-15-9-14-21c0-7-3-12-4-20C13 10 19 1 32 1z" fill="#6a3fd6"/><path d="M32 8c8 0 12 6 11 14-1 7-3 12-3 20 0 9-2 14-8 14s-8-5-8-14c0-8-2-13-3-20C20 14 24 8 32 8z" fill="#c9b0ff" stroke="none"/><path d="M10 17c13-8 31-8 44 0l-2 17c-12-6-28-6-40 0z" fill="#ef3e4a"/><circle cx="32" cy="21" r="6" fill="#ffc83d" stroke-width="3"/></g>`,
  tv: `<g ${C}><path d="M22 5l10 11L42 5" fill="none"/><rect x="4" y="15" width="56" height="38" rx="7" fill="#a5642f"/><rect x="11" y="21" width="34" height="26" rx="5" fill="#4cc9f0"/><path d="M52 26v0M52 36v0" stroke="#ffc83d" stroke-width="6"/><path d="M16 53l-3 7M48 53l3 7"/><path d="M17 40l9-12" stroke="#d8f5ff"/></g>`,
  corona: `<g ${C}><path d="M8 48L4 18l15 11L32 9l13 20 15-11-4 30z" fill="#ffc83d"/><path d="M9 48h46v8H9z" fill="#ff9f1c"/><circle cx="32" cy="38" r="4" fill="#ef3e4a" stroke-width="3"/></g>`,
  piede: `<g ${C}><path d="M22 6h17c0 14 2 20 12 26 8 5 9 12 5 18-3 4-9 6-16 6H20c-3 0-5-2-4-6 3-12 6-28 6-44z" fill="#f0b48a"/><path d="M42 53v-6M50 50l-1-5" stroke-width="3"/></g><path d="M24 26l5 5m0-5l-5 5" stroke="#ef3e4a" stroke-width="5" stroke-linecap="round"/>`,
  teschio: `<g ${C}><path d="M32 6c15 0 24 10 24 23 0 8-4 13-9 16v10c0 2-1 3-3 3H20c-2 0-3-1-3-3V45c-5-3-9-8-9-16C8 16 17 6 32 6z" fill="#fff4dc"/><circle cx="22" cy="31" r="6" fill="#0b0f26"/><circle cx="42" cy="31" r="6" fill="#0b0f26"/><path d="M27 58v-7M37 58v-7M32 40v3"/></g>`,
  dorme: `<g ${L}><path d="M8 34h18L8 56h18M34 10h20L34 34h20"/></g>`,
  persone: `<g fill="currentColor"><circle cx="24" cy="21" r="11"/><path d="M4 55c0-13 8-20 20-20s20 7 20 20z"/><path d="M42 11a10 10 0 1 1 1 20 17 17 0 0 0-1-20zM50 55c0-9-3-16-8-20 11-1 18 7 18 20z"/></g>`,
  senzarete: `<g ${L}><path d="M6 24c4-4 8-6 13-8M58 24c-7-7-15-10-24-10M17 36c2-2 5-4 8-5M47 36l-3-3M9 8l46 48"/></g><circle cx="32" cy="51" r="5" fill="currentColor"/>`,
  scambia: `<g ${L}><path d="M10 24h42L40 11M54 41H12l12 13"/></g>`,
  occhio: `<g ${L}><path d="M4 32c8-14 17-19 28-19s20 5 28 19c-8 14-17 19-28 19S12 46 4 32z"/></g><circle cx="32" cy="32" r="8" fill="currentColor"/>`,
  occhiochiuso: `<g ${L}><path d="M4 26c8 11 17 16 28 16s20-5 28-16M13 36l-6 9M32 42v11M51 36l6 9"/></g>`,
  cestino: `<g ${L}><path d="M8 16h48M24 16V8h16v8M14 16l4 42h28l4-42M27 28v18M37 28v18"/></g>`,
  pausa: `<path d="M14 9h13v46H14zM37 9h13v46H37z" fill="currentColor"/>`,
  via: `<path d="M16 8c0-3 3-4 5-3l33 23c3 2 3 6 0 8L21 59c-2 1-5 0-5-3z" fill="currentColor"/>`,
  salta: `<path d="M6 12c0-3 2-4 5-2l19 15V12c0-3 2-4 5-2l15 12V9h9v46h-9V42L35 54c-3 2-5 1-5-2V39L11 54c-3 2-5 1-5-2z" fill="currentColor"/>`,
  no: `<path d="M14 14l36 36M50 14L14 50" ${L}/>`,
  si: `<path d="M9 34l16 16 30-35" ${L}/>`,
  piu: `<path d="M32 12v40M12 32h40" ${L}/>`,
  meno: `<path d="M12 32h40" ${L}/>`,
  chiuso: `<g ${L}><path d="M20 28V19a12 12 0 0 1 24 0v9"/></g><rect x="11" y="27" width="42" height="31" rx="6" fill="currentColor"/>`,
  aperto: `<g ${L}><path d="M20 28V17a12 12 0 0 1 23-5"/></g><rect x="11" y="27" width="42" height="31" rx="6" fill="currentColor"/>`,
  condividi: `<g ${L}><path d="M20 28l24-14M20 36l24 14"/></g><g fill="currentColor"><circle cx="15" cy="32" r="9"/><circle cx="49" cy="12" r="9"/><circle cx="49" cy="52" r="9"/></g>`,
  copia: `<g ${L}><rect x="22" y="22" width="34" height="34" rx="5"/><path d="M42 12c0-3-1-4-4-4H12c-3 0-4 1-4 4v26c0 3 1 4 4 4"/></g>`,
  foto: `<path d="M22 12h20l5 8h9c3 0 4 2 4 4v26c0 3-1 5-4 5H8c-3 0-4-2-4-5V24c0-2 1-4 4-4h9z" fill="currentColor"/><circle cx="32" cy="36" r="11" fill="#232c63"/>`,
  gioca: `<path d="M18 16h28c10 0 16 12 16 26 0 11-10 12-15 3l-3-4H20l-3 4C12 54 2 53 2 42 2 28 8 16 18 16z" fill="currentColor"/><g stroke="#232c63" stroke-width="5" stroke-linecap="round"><path d="M20 24v12M14 30h12M42 25v0M49 33v0" /></g>`,
  altro: `<g ${L}><path d="M6 16h22M46 16h12M6 32h6M30 32h28M6 48h26M50 48h8"/></g><g fill="currentColor"><circle cx="37" cy="16" r="8"/><circle cx="21" cy="32" r="8"/><circle cx="41" cy="48" r="8"/></g>`,
  stacca: `<g ${L}><rect x="16" y="5" width="32" height="54" rx="7"/><path d="M26 26l12 12M38 26L26 38"/></g>`,
  porta: `<g ${L}><path d="M34 8H12v48h22M26 32h32M46 20l12 12-12 12"/></g>`,
  matita: `<g ${L}><path d="M10 54l3-14L42 11l11 11-29 29zM36 17l11 11"/></g>`,
  freccia: `<path d="M22 10l22 22-22 22" ${L}/>`,
  sagoma: `<circle cx="32" cy="24" r="13" fill="currentColor"/><path d="M8 62c0-17 9-25 24-25s24 8 24 25z" fill="currentColor"/>`,
  dado: `<g ${C}><rect x="9" y="9" width="46" height="46" rx="10" fill="#fff4dc"/><path d="M22 22v0M42 22v0M32 32v0M22 42v0M42 42v0" stroke-width="8"/></g>`,
  carta: `<g ${C}><rect x="8" y="12" width="30" height="42" rx="5" fill="#ef3e4a" transform="rotate(-12 23 33)"/><rect x="26" y="10" width="30" height="42" rx="5" fill="#fff4dc" transform="rotate(10 41 31)"/><path d="M41 22l6 9-6 9-6-9z" fill="#ef3e4a" stroke="none"/></g>`,
  bang: `<path d="M32 2l7 15 15-9-6 16 15 4-13 9 9 14-17-3-3 15-10-13-13 9 2-17-17-3 14-9L6 14l18 3z" fill="#ffc83d" ${C}/>`,
  grancassa: `<g ${C}><circle cx="32" cy="32" r="29" fill="#ef3e4a"/><circle cx="32" cy="32" r="20.500" fill="#fff4dc"/><path d="M32 19l3.500 9 9.500.4-7.500 6 2.700 9.300L32 38.300l-8.200 5.400 2.700-9.300-7.500-6 9.500-.4z" fill="#3ecf8e" stroke-width="3"/></g><g fill="#ffc83d"><circle cx="32" cy="7.500" r="2.200"/><circle cx="32" cy="56.500" r="2.200"/><circle cx="7.500" cy="32" r="2.200"/><circle cx="56.500" cy="32" r="2.200"/><circle cx="14.700" cy="14.700" r="2.200"/><circle cx="49.300" cy="14.700" r="2.200"/><circle cx="14.700" cy="49.300" r="2.200"/><circle cx="49.300" cy="49.300" r="2.200"/></g>`,
  pandoro: `<g ${C}><path d="M10 58l5-36 5-13 6 5 6-9 6 9 6-5 5 13 5 36q-22 6-44 0z" fill="#f2b441"/><path d="M23 59l2-32M41 59l-2-32M32 60V30" stroke="#c9822a" stroke-width="3"/><path d="M14 27l6-18 6 5 6-9 6 9 6-5 6 18q-5 6-8-2-3 9-7 1-4 9-8 0-4 7-7 0-4 8-6 1z" fill="#fffaf0" stroke-width="3"/></g>`,
  panettone: `<g ${C}><path d="M12 33C2-1 62-1 52 33z" fill="#9a5426"/><path d="M9 32h46l-3 26q-20 4-40 0z" fill="#8d5bff"/><path d="M10 41h44l-1 9H11z" fill="#fff4dc" stroke="none"/><path d="M24 14l8 5 8-6" fill="none" stroke="#e0a05a" stroke-width="3"/><circle cx="21" cy="25" r="3" fill="#ef3e4a" stroke-width="2"/><circle cx="43" cy="23" r="3" fill="#ef3e4a" stroke-width="2"/></g>`,
  bandiera: `<g ${C}><path d="M14 6v54" fill="none" stroke-width="9"/><path d="M14 6v54" fill="none" stroke="#e8c48a" stroke-width="3"/><path d="M16 8c10-5 16 4 24 1s10-4 16-1v27c-6-3-9-2-16 1s-14-6-24-1z" fill="#ef3e4a"/></g>`,
  freccia: `<path ${C} d="M32 5l25 26H43v27H21V31H7z" fill="#ffc83d"/>`,
  mestolo: `<g ${C}><path d="M46 4L34 34" fill="none" stroke-width="11"/><path d="M46 4L34 34" fill="none" stroke="#c98549" stroke-width="5"/><path d="M6 34h46c0 16-10 25-23 25S6 50 6 34z" fill="#aeb9d6"/></g>`,
  quiz: `<g ${C}><path d="M10 8h44a5 5 0 0 1 5 5v29a5 5 0 0 1-5 5H35L21 59V47H10a5 5 0 0 1-5-5V13a5 5 0 0 1 5-5z" fill="#ffc83d"/></g><path d="M24 21q0-7 8-7t8 7q0 4-4 6.500t-4 5" fill="none" stroke="#0b0f26" stroke-width="5" stroke-linecap="round"/><circle cx="32" cy="39.500" r="3" fill="#0b0f26"/>`,
  piatto: `<g ${C}><path d="M32 26v34" fill="none" stroke-width="8"/><ellipse cx="32" cy="26" rx="28" ry="10" fill="#ffc83d" transform="rotate(-10 32 26)"/><ellipse cx="32" cy="22" rx="9" ry="6" fill="#ff9f1c" transform="rotate(-10 32 22)"/></g>`,
  fune: `<g ${C}><path d="M3 22c10-8 18 8 29 0s19-8 29 0" fill="none" stroke-width="13"/><path d="M3 22c10-8 18 8 29 0s19-8 29 0" fill="none" stroke="#d9a860" stroke-width="6"/><path d="M25 22h14v18l-7-5-7 5z" fill="#ef3e4a"/><path d="M12 44h40c0 11-6 16-20 16S12 55 12 44z" fill="#8d9ac0"/><path d="M9 44h46" stroke-width="5"/></g>`,
  disegno: `<g ${C}><path d="M32 6c16 0 27 9 27 22 0 9-8 12-15 11-6-1-9 3-6 8 3 6 0 11-7 11C16 58 5 47 5 32S17 6 32 6z" fill="#fff4dc"/><circle cx="20" cy="22" r="5" fill="#ef3e4a" stroke-width="3"/><circle cx="36" cy="16" r="5" fill="#ffc83d" stroke-width="3"/><circle cx="48" cy="26" r="5" fill="#3ecf8e" stroke-width="3"/><circle cx="16" cy="38" r="5" fill="#4cc9f0" stroke-width="3"/></g>`,
  gomma: `<g ${L}><path d="M8 40L34 12l20 18-24 26H18zM22 26l20 18M30 56h28"/></g>`,
  secchio: `<g ${L}><path d="M8 32L28 12l24 24-18 18c-3 3-6 3-9 0L8 37zM28 12l-8-7M10 35h40"/></g><path d="M56 42c4 6 5 8 5 11a5 5 0 0 1-10 0c0-3 1-5 5-11z" fill="currentColor"/>`,
  linea: `<path d="M12 52L52 12" ${L}/>`, rettangolo: `<rect x="9" y="15" width="46" height="34" ${L}/>`, cerchio: `<circle cx="32" cy="32" r="23" ${L}/>`, triangolo: `<path d="M32 10L56 52H8z" ${L}/>`,
  annulla: `<path d="M22 10L8 24l14 14M10 24h28c11 0 18 7 18 16s-7 15-18 15H24" ${L}/>`, rifai: `<path d="M42 10l14 14-14 14M54 24H26C15 24 8 31 8 40s7 15 18 15h14" ${L}/>`,
  cavallo: `<g ${C}><path d="M14 60C12 40 20 22 34 14l2-9 7 7c9 5 15 13 17 21 1 6-5 9-10 6-4-2-7-3-10-1 0 9 3 15 3 22z" fill="#a5622f"/><path d="M34 13C20 14 9 30 9 50c6-2 10-7 12-13 2-10 7-17 14-20z" fill="#3a1c12"/></g><circle cx="44" cy="23" r="3" fill="#0b0f26"/>`,
  ferro: `<g ${C}><path d="M18 56C4 40 6 8 32 8s28 32 14 48l-10-5c9-12 8-31-4-31s-13 19-4 31z" fill="#dfe6f7"/></g><g fill="#0b0f26"><circle cx="16" cy="28" r="2.500"/><circle cx="48" cy="28" r="2.500"/><circle cx="23" cy="16" r="2.500"/><circle cx="41" cy="16" r="2.500"/><circle cx="17" cy="41" r="2.500"/><circle cx="47" cy="41" r="2.500"/></g>`,
  salto: `<g ${C}><path d="M6 44C14 10 44 6 54 30" fill="none" stroke-width="15"/><path d="M6 44C14 10 44 6 54 30" fill="none" stroke="#ffc83d" stroke-width="7"/><path d="M42 29l20-4-7 20z" fill="#ffc83d"/><path d="M24 58V40M38 58V40M18 47h26" fill="none" stroke-width="11"/><path d="M24 58V40M38 58V40M18 47h26" fill="none" stroke="#fff4dc" stroke-width="4"/></g>`,
  carota: `<g ${C}><path d="M36 20C34 8 40 4 46 4c-1 5-1 8-2 11 4-4 9-6 14-4-2 6-7 9-13 10z" fill="#3ecf8e"/><path d="M34 18c8-3 15 4 12 12C41 44 22 56 6 59 8 42 20 23 34 18z" fill="#ff8a3d"/><path d="M28 30l6 5M20 41l6 4" fill="none" stroke-width="3"/></g>`,
  zzz: `<g ${L}><path d="M8 30h16L8 52h16M36 10h18L36 32h18"/></g>`,
};
export function icona(nome, classe = '') {
  const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  s.setAttribute('viewBox', '0 0 64 64');
  s.setAttribute('aria-hidden', 'true');
  s.setAttribute('class', `ico ico-${nome} ${classe}`);
  s.innerHTML = D[nome] || '';           // solo stringhe scritte qui sopra
  return s;
}
