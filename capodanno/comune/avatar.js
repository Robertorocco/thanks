// Avatar della festa: volto = foto nell'ovale, corpo da cartone animato in SVG con braccia a due ossa.
// API in SPEC.md. Riquadro 200x300, piedi in basso al centro. Le mani si mettono con la cinematica inversa,
// quindi una posa si descrive dicendo DOVE stanno le mani, non con gli angoli.

if (!document.querySelector('link[data-avatar]')) {
  const l = document.createElement('link');
  l.rel = 'stylesheet'; l.href = new URL('avatar.css', import.meta.url).href; l.dataset.avatar = '';
  document.head.append(l);
}

const B = '#0b0f26', PANNA = '#fff4dc', ORO = '#ffc83d', ROSSO = '#ef3e4a';
const COLORI = ['#ef3e4a', '#ff8a1f', '#ffc93f', '#9ed13a', '#1fb978', '#19bdb8', '#3fb2f7', '#4a72ff', '#9163ff', '#cf46dc', '#ff76ad', '#c9d3e8'];
const RIDOTTO = matchMedia('(prefers-reduced-motion: reduce)');
let contatore = 0;
// Tutte le classi portano il prefisso av-, cosi' il CSS delle pagine (.s, .oro, .testa...) non puo' rovinare il disegno.
const pre = html => html.replace(/class="([^"]*)"/g, (_, c) => `class="${c.split(/\s+/).filter(Boolean).map(k => k.startsWith('av-') ? k : 'av-' + k).join(' ')}"`);
const sel = s => s.replace(/\.(?=[a-z])/g, '.av-');

const hash = s => { let h = 2166136261; for (const c of String(s ?? '')) h = Math.imul(h ^ c.charCodeAt(0), 16777619); h ^= h >>> 15; h = Math.imul(h, 2246822507); return (h ^ (h >>> 13)) >>> 0; };
const mischia = (a, b, t) => '#' + [1, 3, 5].map(i => Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - t) + parseInt(b.slice(i, i + 2), 16) * t).toString(16).padStart(2, '0')).join('');

// ---------- scheletro ----------
const L = 28;                                   // lunghezza di braccio e avambraccio
const SPALLA = { d: [131, 190], s: [69, 190] };
const FIANCO = { d: [113, 240], s: [87, 240] };
const gradi = r => r * 180 / Math.PI;
// mano -> angoli [spalla, gomito, polso]; 0 = in giu', positivo = orario. k: da che parte piega il gomito; r: angolo assoluto della mano
function ossa(lato, [x, y], k, r = 0) {
  const [sx, sy] = SPALLA[lato];
  const dx = x - sx, dy = y - sy, d = Math.min(Math.hypot(dx, dy), 2 * L - .01);
  let t = gradi(Math.atan2(-dx, dy));
  if (lato === 'd' && t > 100) t -= 360;        // il braccio si alza sempre dalla parte esterna
  if (lato === 's' && t < -100) t += 360;
  const a = gradi(Math.acos(d / (2 * L)));
  const s = t + k * a, g = -2 * k * a;
  return [s, g, r - s - g];
}

// d/s: [mano, verso del gomito, angolo della mano]. o: oggetti. gd/gs: gambe. v: espressione imposta dalla posa.
const GIU_D = [[144, 242], -1], GIU_S = [[56, 242], 1];
const POSE = {
  fermo: { d: GIU_D, s: GIU_S },
  cammina: { d: GIU_D, s: GIU_S, passo: true },
  scudo: { d: [[126, 218], -1], s: [[74, 218], 1], o: 'scudo', testa: -3 },
  ricarica: { d: [[120, 180], -1], s: [[57, 238], 1], o: 'ric', testa: -4 },
  'spara-dx': { d: [[186, 184], -1, 0], s: [[60, 230], 1], o: 'pd', testa: 4, gd: -9, gs: 9 },
  'spara-sx': { s: [[14, 184], 1, 0], d: [[140, 230], -1], o: 'ps', testa: -4, gd: -9, gs: 9 },
  'mira-dx': { d: [[186, 178], -1, -2], s: [[52, 226], 1], o: 'pd', testa: 5, gd: -14, gs: 12, cap: 'cowboy' },
  'mira-sx': { s: [[14, 178], 1, 2], d: [[148, 226], -1], o: 'ps', testa: -5, gd: -12, gs: 14, cap: 'cowboy' },
  fondina: { d: [[163, 226], -1], s: [[41, 230], 1], o: 'fond', gd: -14, gs: 14, cap: 'cowboy' },
  spalle: { d: GIU_D, s: GIU_S, retro: true },
  morto: { d: [[172, 205], -1], s: [[26, 214], 1], v: 'triste', gd: -16, gs: 12, testa: 6 },
  esulta: { d: [[163, 143], -1, 14], s: [[37, 143], 1], o: 'stella', v: 'felice', gd: -10, gs: 10 },
  triste: { d: [[138, 245], -1], s: [[62, 245], 1], v: 'triste', testa: 9 },
  'beve-acqua': { d: [[131, 151], -1, -38], s: [[58, 236], 1], o: 'acqua', testa: 5, v: 'felice' },
  'beve-shot': { d: [[126, 149], -1, -62], s: [[57, 228], 1], o: 'shot', testa: 10 },
  lancia: { d: [[166, 142], -1, 25], s: [[40, 214], 1], o: 'ciab', testa: -6, gd: -14, gs: 12, v: 'felice' },
  colpito: { d: [[176, 160], -1], s: [[24, 164], 1], v: 'triste', testa: 15, gd: -20, gs: 6 },
  piede: { d: [[150, 236], -1, 62], s: [[40, 160], 1], o: 'pd male', v: 'triste', testa: -7, gd: -34 },
  dorme: { d: [[137, 245], -1], s: [[63, 245], 1], testa: 17, cap: 'notte' },
  // tiro alla fune: mani sulla corda dopo che la figura si e' inclinata di 12 gradi all'indietro; "alto" = fila davanti
  'tira-dx': { d: [[176, 219], -1], s: [[118, 207], 1], testa: -4, gd: -22, gs: -6 },
  'tira-sx': { s: [[24, 219], 1], d: [[82, 207], -1], testa: 4, gs: 22, gd: 6 },
  'tira-dx-alto': { d: [[176, 191], -1], s: [[118, 178], 1], testa: -4, gd: -22, gs: -6 },
  'tira-sx-alto': { s: [[24, 191], 1], d: [[82, 178], -1], testa: 4, gs: 22, gd: 6 },
  // fotogrammi interni delle animazioni
  _tiro: { d: [[186, 196], -1, 80], s: [[52, 236], 1], testa: 8, gd: -20, gs: 16, v: 'felice' },
  _carica: { d: [[150, 135], -1, -10], s: [[34, 200], 1], o: 'ciab', testa: -13, gd: -8, gs: 16, v: 'felice' },
  _acqua0: { d: [[152, 196], -1, 0], s: [[56, 240], 1], o: 'acqua', v: 'felice' },
  _shot0: { d: [[150, 186], -1, 0], s: [[56, 240], 1], o: 'shot' },
  _brivido: { d: [[160, 214], -1], s: [[40, 214], 1], testa: -8, v: 'triste' },
  _piede0: { d: [[150, 232], -1, 80], s: [[52, 230], 1], o: 'pd', testa: 9 },
  _abbraccio: { d: [[118, 212], -1], s: [[82, 212], 1], testa: 7, v: 'felice' },
};
export const NOMI_POSE = Object.keys(POSE).filter(p => p[0] !== '_');
export const NOMI_ANIMAZIONI = ['sparo-sx', 'sparo-dx', 'muori', 'colpito', 'esulta', 'beve-acqua', 'beve-shot', 'lancia', 'perde-cuore', 'prende-cuore', 'piede', 'entra'];

// ---------- disegni ----------
const CUORE = 'M16 28C6 20 2 15 2 9.500A7 7 0 0 1 16 7A7 7 0 0 1 30 9.500C30 15 26 20 16 28Z';
const svgCuore = (cls = '') => `<svg viewBox="0 0 32 30" class="${cls}"><path d="${CUORE}"/><path class="luce" d="M7 10a3.500 3.500 0 0 1 4-3.500q-3 1-3 4Z"/></svg>`;
const CUORE_GRANDE = `<svg viewBox="0 0 32 30"><path d="${CUORE}" fill="${ROSSO}" stroke="${B}" stroke-width="3" stroke-linejoin="round"/><path d="M7 11a4 4 0 0 1 5-4.500q-3 1.500-3 5Z" fill="#ffb3b0"/></svg>`;
const MEZZO = l => `<svg viewBox="0 0 32 30"><path d="${l ? 'M16 28C6 20 2 15 2 9.500A7 7 0 0 1 16 7L12 13L18 18Z' : 'M16 28L18 18L12 13L16 7A7 7 0 0 1 30 9.500C30 15 26 20 16 28Z'}" fill="${ROSSO}" stroke="${B}" stroke-width="3" stroke-linejoin="round"/></svg>`;
const IC_SHOT = `<svg viewBox="0 0 22 26"><path d="M2 2H20L17 24H5Z" fill="#fff" stroke="${B}" stroke-width="3.500" stroke-linejoin="round"/><path d="M4.500 10H17.500L16 22.300H6Z" fill="#ff9f1c"/></svg>`;
const IC_COLPO = `<svg viewBox="0 0 16 28"><path d="M2 12Q2 4 8 1.500Q14 4 14 12Z" fill="#d8743a" stroke="${B}" stroke-width="2.800" stroke-linejoin="round"/><path d="M2 12H14V26H2Z" fill="#ffd65c" stroke="${B}" stroke-width="2.800" stroke-linejoin="round"/></svg>`;
const IC_KILL = `<svg viewBox="0 0 26 26"><path d="M13 1.500C5.500 1.500 2 6.500 2 12Q2 16.500 6 18.500V24H20V18.500Q24 16.500 24 12C24 6.500 20.500 1.500 13 1.500Z" fill="#fff" stroke="${B}" stroke-width="3" stroke-linejoin="round"/><circle cx="8.700" cy="12" r="3" fill="${B}"/><circle cx="17.300" cy="12" r="3" fill="${B}"/><path d="M10.500 20V24M15.500 20V24" stroke="${B}" stroke-width="2"/></svg>`;
const IC_OK = `<svg viewBox="0 0 40 40"><circle cx="20" cy="20" r="17" fill="#3ecf8e" stroke="${B}" stroke-width="5"/><path d="M11 21L18 27L29 13" fill="none" stroke="#fff" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
const IC_FILI = `<svg viewBox="0 0 40 40"><circle cx="20" cy="20" r="17" fill="${ROSSO}" stroke="${B}" stroke-width="5"/><path d="M9 17Q20 8 31 17M14 23Q20 18 26 23" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round"/><circle cx="20" cy="28" r="2.800" fill="#fff"/><path d="M11 30L29 10" stroke="${B}" stroke-width="4.500" stroke-linecap="round"/></svg>`;
const SPIRALE = c => `<svg viewBox="0 0 40 40"><path d="M20 20q3-4 6 0t-6 7q-10 0-10-9t12-11q14 2 12 16t-16 13" fill="none" stroke="${B}" stroke-width="8" stroke-linecap="round"/><path d="M20 20q3-4 6 0t-6 7q-10 0-10-9t12-11q14 2 12 16t-16 13" fill="none" stroke="${c}" stroke-width="4" stroke-linecap="round"/></svg>`;
const LACRIMA = `<svg viewBox="0 0 20 30"><path d="M10 2Q18 14 18 20A8 8 0 0 1 2 20Q2 14 10 2Z" fill="#4cc9f0" stroke="${B}" stroke-width="3.500"/></svg>`;
const STELLA = `<svg viewBox="0 0 40 40"><path d="M20 2L25 14L38 15L28 23L32 36L20 29L8 36L12 23L2 15L15 14Z" fill="${ORO}" stroke="${B}" stroke-width="4" stroke-linejoin="round"/></svg>`;
export const DISEGNI = { cuore: CUORE_GRANDE, shot: IC_SHOT, colpo: IC_COLPO, kill: IC_KILL, stella: STELLA, ok: IC_OK };

// revolver: la mano e' nell'origine, la canna guarda a destra, la bocca sta in (47,-13)
const PISTOLA = `<path class="s" fill="#8a4f28" d="M-6 -8L8 -8L5 13Q-5 17 -10 11Z"/><path class="s" fill="#aab6cf" d="M-7 -20H16V-7H-4Q-9 -9 -7 -20Z"/><path class="s" fill="#dbe3f2" d="M14 -19H47V-8H14Z"/><path class="s" fill="#7e8bab" d="M20 -8H38V-4H20Z"/><rect class="s" x="1" y="-22" width="15" height="17" rx="4" fill="#eef2fa"/><path d="M4 -16.500H13M4 -11H13" stroke="${B}" stroke-width="2.200"/><path class="s" fill="#aab6cf" d="M-7 -19L-12 -25L-4 -23Z"/><path class="s" fill="${ORO}" d="M42 -19V-24H46V-19Z"/><path class="n s" d="M4 -5Q6 4 13 -4"/>`;
const FIAMMA = `<path class="s" fill="${ORO}" d="M50 -13L62 -31L66 -20L86 -26L76 -13L88 -1L67 -5L62 7Z"/><path fill="#fff" d="M54 -13L64 -20L74 -13L64 -6Z"/>`;
const DITA = `<path d="M-6 -3Q-2 -7 3 -5M-7 2Q-2 -1 4 1" fill="none" stroke="${B}" stroke-width="2.200" stroke-linecap="round"/>`;

function cappelloFesta(f, n, c) {
  const a = c.accento;
  if (n === 0) return `<g transform="translate(118 58) rotate(17)"><path class="c" fill="${a}" d="M-21 0Q0 8 21 0L1 -42Z"/><path d="M-13 -13Q0 -8 13 -14M-8 -25Q0 -21 7 -26" fill="none" stroke="${PANNA}" stroke-width="5"/><circle class="s" cx="1" cy="-43" r="7" fill="${PANNA}"/></g>`;
  if (f) return n === 1
    ? `<g transform="translate(100 52)"><path class="c" fill="${ORO}" d="M-35 12L-38 -14L-20 -3L0 -27L20 -3L38 -14L35 12Q0 -7 -35 12Z"/><circle class="s" cx="0" cy="-9" r="5.500" fill="${ROSSO}"/><circle cx="-24" cy="1" r="3.500" fill="${PANNA}"/><circle cx="24" cy="1" r="3.500" fill="${PANNA}"/></g>`
    : `<g transform="translate(128 62) rotate(24)"><path class="c" fill="${a}" d="M0 0Q-26 -24 -30 -4Q-29 14 0 0Q26 -24 30 -4Q29 14 0 0Z"/><circle class="s" cx="0" cy="-1" r="7.500" fill="${ORO}"/></g>`;
  return n === 1
    ? `<g transform="translate(108 53) rotate(9)"><path class="c" fill="#39427e" d="M-24 0L-27 -36Q0 -44 27 -36L24 0Z"/><path fill="${a}" d="M-24.500 -14Q0 -7 24.500 -14L23.800 -3Q0 4 -23.800 -3Z"/><path class="c" fill="#39427e" d="M-38 0Q0 -12 38 0Q0 15 -38 0Z"/></g>`
    : `<g transform="translate(100 53)"><path class="c" fill="${ORO}" d="M-32 12L-36 -20L-17 -6L0 -28L17 -6L36 -20L32 12Q0 -6 -32 12Z"/><circle cx="0" cy="-8" r="4.500" fill="${ROSSO}"/><circle cx="-21" cy="0" r="3.500" fill="#4cc9f0"/><circle cx="21" cy="0" r="3.500" fill="#4cc9f0"/></g>`;
}

function braccio(l, c) {
  const [x, y] = SPALLA[l], d = l === 'd', w = c.f ? 13 : 17;
  const osso = (spess, col1, col2, coda) => `<g class="art b1" style="transform-origin:${x}px ${y}px"><path class="osso" d="M${x} ${y}V${y + L}" stroke="${col1}" stroke-width="${spess}"/><g class="art b2" style="transform-origin:${x}px ${y + L}px"><path class="osso" d="M${x} ${y + L}V${y + 2 * L - (col2 ? 3 : 0)}" stroke="${col1}" stroke-width="${spess}"/>${coda}</g></g>`;
  const oggetti = d
    ? `<g class="ogg og-pd">${PISTOLA}<g class="ogg og-fiamma-d">${FIAMMA}</g></g><circle class="pt-pd" cx="47" cy="-13" r=".5" fill="none"/>
<g class="ogg og-acqua"><path class="s" fill="#eafaff" d="M-15 -40H15L11 4H-11Z"/><path fill="#4cc9f0" d="M-12.500 -27Q0 -32 12.500 -27L10 2H-10Z"/><path d="M-9 -35L-7 -5" stroke="#fff" stroke-width="3.500" stroke-linecap="round"/></g>
<g class="ogg og-shot"><path class="s" fill="#fff" d="M-12 -26H12L8 4H-8Z"/><path fill="#ff9f1c" d="M-9.500 -17H9.500L7 2H-7Z"/></g>
<g class="ogg og-ciab"><path class="s" fill="#ff76ad" d="M-13 8Q-17 -14 -13 -36Q0 -50 13 -36Q17 -14 13 8Q0 18 -13 8Z"/><path class="s" fill="#4cc9f0" d="M-16 -27Q0 -44 16 -27L15 -10Q0 -23 -15 -10Z"/><circle class="s" cx="0" cy="-27" r="4.500" fill="${ORO}"/></g>
<g class="ogg og-stella"><path class="s n" d="M0 0V-30"/><path d="M0 -58V-22M-18 -40H18M-13 -53L13 -27M13 -53L-13 -27" stroke="${ORO}" stroke-width="4.500" stroke-linecap="round"/><circle cx="0" cy="-40" r="7" fill="#fff"/></g>`
    : `<g class="ogg og-ps" transform="scale(-1 1)">${PISTOLA}<g class="ogg og-fiamma-s">${FIAMMA}</g></g><circle class="pt-ps" cx="-47" cy="-13" r=".5" fill="none"/>`;
  const polso = c.f ? `<path d="M${x - 8} ${y + 2 * L - 13}H${x + 8}" stroke="${ORO}" stroke-width="5"/>` : `<path d="M${x - 8.500} ${y + 2 * L - 9}H${x + 8.500}" stroke="${PANNA}" stroke-width="5"/>`;
  const mano = `<g class="art b3" style="transform-origin:${x}px ${y + 2 * L}px"><g transform="translate(${x} ${y + 2 * L})">${oggetti}<circle class="s" r="10" fill="${c.guanti}"/>${DITA}<circle class="pt-m${l}" r=".5" fill="none"/></g></g>`;
  // prima tutto il contorno, poi il colore: cosi' il gomito non ha righe
  return `<g class="osc-b${l}">${osso(w + 9, B, '', '')}${osso(w, c.f ? c.guanti : c.base, 1, polso + mano)}</g>`;
}

function gamba(l, c) {
  const [x, y] = FIANCO[l], v = l === 'd' ? 1 : -1, w = c.f ? 11 : 18;
  const scarpa = c.f
    ? `<path class="s" fill="${c.accento}" d="M-7 -13H7Q19 -7 20 0H5L-3 -4V2H-8Z"/>`
    : `<path class="s" fill="#39427e" d="M-10 -13H8Q21 -11 21 2H-10Z"/><path d="M8 -7Q14 -6 15 -3" fill="none" stroke="#fff" stroke-width="2.500" stroke-linecap="round" opacity=".7"/>`;
  return `<g class="osc-g${l}"><g class="art g${l}" style="transform-origin:${x}px ${y}px"><path class="osso" d="M${x} ${y}V${y + 42}" stroke="${B}" stroke-width="${w + 9}"/><path class="osso" d="M${x} ${y}V${y + 42}" stroke="${c.f ? '#5a4a8a' : c.scuro}" stroke-width="${w}"/>
<g transform="translate(${x} 290)"><g class="scarpa" style="transform:scaleX(${v})"><g class="${l === 'd' ? 'piede-sano' : ''}">${scarpa}</g>${l === 'd' ? `<g class="ogg og-male"><ellipse class="c" cx="8" cy="-10" rx="22" ry="16" fill="${ROSSO}"/><circle class="s" cx="28" cy="-19" r="7" fill="#ff8a8a"/><path d="M-6 -16L14 -4M14 -18L-4 -3" stroke="${PANNA}" stroke-width="6" stroke-linecap="round"/></g>` : ''}</g>${l === 'd' ? '<circle class="pt-pi" cy="-6" r=".5" fill="none"/>' : ''}</g></g></g>`;
}

function busto(c) {
  const lustri = [[72, 246], [90, 236], [112, 246], [130, 250], [100, 254], [84, 222], [118, 226], [92, 190], [111, 196], [66, 256], [137, 238]].map(([x, y], i) => `<path d="M${x} ${y - 4}L${x + 1.300} ${y - 1.300}L${x + 4} ${y}L${x + 1.300} ${y + 1.300}L${x} ${y + 4}L${x - 1.300} ${y + 1.300}L${x - 4} ${y}L${x - 1.300} ${y - 1.300}Z" fill="${i % 3 ? '#fff' : c.chiaro}" opacity="${i % 3 ? .9 : 1}"/>`).join('');
  if (c.f) {
    const sagoma = `<path class="c" fill="${c.base}" d="M72 181Q100 165 128 181Q129 198 121 209Q146 234 150 259Q100 275 50 259Q54 234 79 209Q71 198 72 181Z"/>`;
    return `<g class="fronte">${sagoma}<path fill="${c.scuro}" d="M53 252Q100 268 147 252L149 257Q100 273 51 257Z"/>${lustri}<path class="s" fill="${ORO}" d="M79 205Q100 213 121 205V213Q100 221 79 213Z"/><path class="s" fill="${PANNA}" d="M84 176Q100 197 116 176"/><circle class="s" cx="100" cy="190" r="4.500" fill="${ORO}"/></g>
<g class="retro">${sagoma}${lustri}<path class="s" fill="${ORO}" d="M79 205Q100 213 121 205V213Q100 221 79 213Z"/><path class="s" fill="${ORO}" d="M100 210Q84 200 82 211Q84 221 100 212Q116 221 118 211Q116 200 100 210Z"/></g>`;
  }
  const sagoma = `<path class="c" fill="${c.base}" d="M68 183Q100 164 132 183L137 243Q100 253 63 243Z"/>`;
  return `<g class="fronte">${sagoma}<path class="s" fill="${PANNA}" d="M82 172H118L100 228Z"/><path class="s" fill="${c.scuro}" d="M80 172L100 229L83 209L87 202L72 192Z"/><path class="s" fill="${c.scuro}" d="M120 172L100 229L117 209L113 202L128 192Z"/><circle cx="100" cy="237" r="3" fill="${B}"/><path class="s" fill="${PANNA}" d="M116 219L122 213L127 220Z"/>
<g class="papillon"><path class="s" fill="${c.accento}" d="M100 185L82 176V196ZM100 185L118 176V196Z"/><circle class="s" cx="100" cy="186" r="4.500" fill="${c.accento}"/></g></g>
<g class="retro">${sagoma}<path d="M100 214V247M76 194Q100 203 124 194" fill="none" stroke="${c.scuro}" stroke-width="4" stroke-linecap="round"/></g>`;
}

function segnaposto(c) {
  const occhi = (s) => s === 'triste'
    ? `<circle cx="80" cy="108" r="6.500" fill="${B}"/><circle cx="120" cy="108" r="6.500" fill="${B}"/><circle cx="82" cy="105" r="2.200" fill="#fff"/><circle cx="122" cy="105" r="2.200" fill="#fff"/><path class="n c" d="M68 97L86 90M132 97L114 90M86 143Q100 130 114 143"/>`
    : s === 'felice'
      ? `<path class="n c" d="M71 108Q80 95 89 108M111 108Q120 95 129 108"/><path class="c" fill="#a51d33" d="M79 125Q100 131 121 125Q118 152 100 152Q82 152 79 125Z"/><path fill="#ff8a8a" d="M88 146Q100 136 112 146Q100 153 88 146Z"/>`
      : `<circle cx="80" cy="107" r="6.500" fill="${B}"/><circle cx="120" cy="107" r="6.500" fill="${B}"/><circle cx="82" cy="104" r="2.200" fill="#fff"/><circle cx="122" cy="104" r="2.200" fill="#fff"/><path class="n c" d="M70 92Q79 86 88 91M130 92Q121 86 112 91M83 134Q100 146 117 134"/>`;
  return s => `<ellipse cx="100" cy="110" rx="51" ry="61" fill="#ffd9a0"/><ellipse cx="68" cy="127" rx="10" ry="6" fill="#ff9c7a" opacity=".7"/><ellipse cx="132" cy="127" rx="10" ry="6" fill="#ff9c7a" opacity=".7"/><path class="n" d="M97 118Q100 122 104 118" stroke="${B}" stroke-width="3.500" stroke-linecap="round"/>${occhi(s)}`;
}

function figura(u, c) {
  const vuoto = segnaposto(c);
  const viso = s => `<g class="viso viso-${s}"><g class="disegno">${vuoto(s)}</g><image x="39" y="49" width="122" height="122" preserveAspectRatio="xMidYMid slice"/></g>`;
  return `<defs><clipPath id="${u}o"><ellipse cx="100" cy="110" rx="50" ry="60"/></clipPath><radialGradient id="${u}g"><stop offset="0" stop-color="#ff2b3d" stop-opacity=".85"/><stop offset="1" stop-color="#ff2b3d" stop-opacity="0"/></radialGradient></defs>
${gamba('s', c)}${gamba('d', c)}${busto(c)}
<g class="ogg og-fond"><path class="s" fill="#7a4520" d="M62 232Q100 244 138 232V241Q100 253 62 241Z"/><path class="s" fill="${ORO}" d="M93 235H107V249H93Z"/><g transform="translate(140 243) rotate(8)"><path class="s" fill="#8a4f28" d="M-7 -20L6 -22L4 -4H-6Z"/><path class="s" fill="#a5642f" d="M-10 -8H11L6 27H-5Z"/></g></g>
<g class="osc-testa"><g class="testa">
 <g class="retro">${c.f ? '<path class="c capelli" d="M100 44C58 44 46 80 48 122Q46 168 56 190Q100 204 144 190Q154 168 152 122C154 80 142 44 100 44Z"/><path d="M78 80Q72 130 78 184M100 70V190M122 80Q128 130 122 184" fill="none" stroke="#0b0f26" stroke-width="3" opacity=".28" stroke-linecap="round"/>' : '<ellipse class="c" cx="48" cy="118" rx="9" ry="13" fill="#f2b98a"/><ellipse class="c" cx="152" cy="118" rx="9" ry="13" fill="#f2b98a"/><ellipse class="c" cx="100" cy="110" rx="52" ry="62" fill="#f2b98a"/><path class="c capelli" d="M100 47C62 47 46 78 48 118Q52 146 66 152Q74 146 82 153Q91 147 100 154Q109 147 118 153Q126 146 134 152Q148 146 152 118C154 78 138 47 100 47Z"/><path d="M100 62Q82 66 76 84M106 60Q124 66 128 86" fill="none" stroke="#0b0f26" stroke-width="3" opacity=".28" stroke-linecap="round"/>'}</g>
 <g class="fronte"><ellipse cx="100" cy="110" rx="56" ry="66" fill="${B}"/><g clip-path="url(#${u}o)"><rect x="40" y="48" width="120" height="124" fill="#ffd9a0"/>${viso('normale')}${viso('triste')}${viso('felice')}
  <g class="ube ube4"><ellipse cx="100" cy="110" rx="51" ry="61" fill="#6fce2e" opacity=".42"/></g>
  <g class="ube ube1"><circle cx="70" cy="126" r="19" fill="url(#${u}g)"/><circle cx="130" cy="126" r="19" fill="url(#${u}g)"/></g><g class="ube ube2"><circle cx="100" cy="117" r="13" fill="url(#${u}g)"/></g></g>
  <ellipse cx="100" cy="110" rx="51" ry="61" fill="none" stroke="${PANNA}" stroke-width="3"/>
  <g class="croci"><path d="M68 90L90 112M90 90L68 112M110 90L132 112M132 90L110 112" stroke="${B}" stroke-width="13" stroke-linecap="round"/><path d="M68 90L90 112M90 90L68 112M110 90L132 112M132 90L110 112" stroke="${PANNA}" stroke-width="6" stroke-linecap="round"/></g></g>
 <g class="cap cap-festa">${cappelloFesta(c.f, c.cappello, c)}</g>
 <g class="cap cap-cravatta"><path class="s" fill="${ROSSO}" d="M147 80L166 96L176 146L163 156L153 143Z"/><path d="M156 101L168 107M158 121L171 126" stroke="${ORO}" stroke-width="5"/><path class="c" fill="${ROSSO}" d="M46 84Q100 56 154 76L153 91Q100 71 47 100Z"/><path d="M68 76L66 90M92 69L92 83M117 69L119 83" stroke="${ORO}" stroke-width="5"/><path class="s" fill="${ROSSO}" d="M142 71L160 75L157 95L143 91Z"/></g>
 <g class="cap cap-cowboy"><path class="c" fill="#a5642f" d="M66 56Q68 14 86 17Q100 26 114 17Q132 14 134 56Z"/><path fill="${ROSSO}" d="M67 43Q100 53 133 43L134 54Q100 64 66 54Z"/><path class="c" fill="#c07a3c" d="M34 46Q58 62 100 60Q142 62 166 46Q164 72 100 74Q36 72 34 46Z"/></g>
 <g class="cap cap-notte"><path class="c" fill="#4a72ff" d="M52 78Q60 26 104 28Q150 32 168 88Q142 62 146 78Q100 52 52 78Z"/><path d="M82 40L88 62M112 36L112 60" stroke="#a9c0ff" stroke-width="6" stroke-linecap="round"/><circle class="s" cx="168" cy="92" r="10" fill="${PANNA}"/><path class="c" fill="${PANNA}" d="M48 76Q100 46 152 76Q154 90 148 90Q100 62 52 90Q45 88 48 76Z"/></g>
 <circle class="pt-te" cx="100" cy="110" r=".5" fill="none"/></g></g>
<circle class="pt-cu" cx="100" cy="205" r=".5" fill="none"/>
${braccio('s', c)}${braccio('d', c)}
<g class="ogg og-ric"><g transform="translate(58 238) rotate(-7) scale(1.750)">${PISTOLA}</g><circle class="s" cx="57" cy="238" r="11" fill="${c.guanti}"/><g transform="translate(57 238)">${DITA}</g><g class="tamburo"><circle class="c" cx="98" cy="222" r="20" fill="#dbe3f2"/>${[0, 1, 2, 3, 4, 5].map(i => `<circle class="s" cx="${(98 + 11.500 * Math.cos(i * Math.PI / 3)).toFixed(1)}" cy="${(222 + 11.500 * Math.sin(i * Math.PI / 3)).toFixed(1)}" r="4.500" fill="${i % 2 ? '#39427e' : ORO}" stroke-width="2"/>`).join('')}</g></g>
<g class="ogg og-ric osc-bd"><g transform="translate(112 180)"><path class="s" fill="#d8743a" d="M-7 15Q-7 24 0 27Q7 24 7 15Z"/><path class="s" fill="${ORO}" d="M-7 -4H7V15H-7Z"/><circle class="s" cx="6" cy="-2" r="10.500" fill="${c.guanti}"/><g transform="translate(6 -2)">${DITA}</g></g></g>
<g class="ogg og-scudo"><path class="c" fill="${ORO}" d="M100 154Q124 170 152 166Q158 238 100 278Q42 238 48 166Q76 170 100 154Z"/><path class="s" fill="#3f6bff" d="M100 167Q122 180 141 178Q143 232 100 264Q57 232 59 178Q78 180 100 167Z"/><path fill="#6d91ff" d="M100 167V264Q57 232 59 178Q78 180 100 167Z"/><path class="s" fill="${ROSSO}" d="M84 193Q100 186 114 194Q124 222 98 252Q104 224 84 193Z"/><path class="s" fill="${ORO}" d="M80 190Q98 178 117 190L115 199Q98 190 84 198Z"/><path d="M103 204Q107 218 104 230" fill="none" stroke="#ff9aa0" stroke-width="4" stroke-linecap="round"/></g>`;
}

// colore dei capelli per la vista di spalle: si legge dal bordo alto della foto
const _capelli = new Map();
function capelliDa(src) {
  if (!_capelli.has(src)) _capelli.set(src, new Promise(r => {
    const i = new Image();
    i.onerror = () => r(null);
    i.onload = () => { try {
      const k = document.createElement('canvas'); k.width = k.height = 1;
      const x = k.getContext('2d');
      x.drawImage(i, i.naturalWidth * .36, i.naturalHeight * .02, i.naturalWidth * .28, i.naturalHeight * .08, 0, 0, 1, 1);
      const [a, b, c] = x.getImageData(0, 0, 1, 1).data; r(`rgb(${a},${b},${c})`);
    } catch { r(null); } };
    i.src = src;
  }));
  return _capelli.get(src);
}
const fotoValida = s => typeof s === 'string' && /^(data:image\/|blob:|https?:)/.test(s) ? s : null;

const el = (cls, html) => { const d = document.createElement('div'); d.className = cls; if (html) d.innerHTML = pre(html); return d; };

export function creaAvatar(dati = {}) {
  const uid = `av${++contatore}_`;
  const S = { id: dati.id, nick: '', sesso: 'm', foto: {}, umore: 'normale', shot: 0, cuori: null, contaShot: false, colpi: null, kill: null,
    scudo: false, online: true, evidenzia: false, nome: false, scelto: false, specchio: false, posa: 'fermo', cappello: null };
  let vista = 'fermo', giro = null, distrutto = false;

  // struttura: ogni strato ha il suo solo movimento, cosi' non si pestano i piedi
  const root = el('av');
  root.style.cssText = 'position:relative;width:calc(var(--altezza,300px)*2/3);height:var(--altezza,300px)';
  const rnd = hash(S.id ?? contatore);
  root.style.setProperty('--rit', `${-(rnd % 2600)}ms`);
  const aura = el('av-aura'), ombra = el('av-ombra'), specchio = el('av-specchio'), dPosa = el('av-posa'), moto = el('av-moto'), ebbro = el('av-ebbro'), loop = el('av-loop');
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', '0 0 200 300'); svg.setAttribute('class', 'av-svg'); svg.setAttribute('aria-hidden', 'true');
  const fx = el('av-fx',
    [[20, 12, 0], [74, 8, .8], [84, 24, 1.6]].map(([x, y, t]) => `<i class="bolla" style="left:${x}%;top:${y}%;animation-delay:-${t}s"></i>`).join('') +
    `<i class="spira" style="left:3%;top:9%">${SPIRALE(ORO)}</i><i class="spira" style="left:82%;top:9%;animation-direction:reverse">${SPIRALE('#ff76ad')}</i>` +
    `<i class="goccia" style="left:33%;top:38%">${LACRIMA}</i><i class="goccia" style="left:60%;top:38%;animation-delay:-.6s">${LACRIMA}</i>` +
    `<i class="stellina" style="left:4%;top:12%">${STELLA}</i><i class="stellina" style="left:83%;top:16%;animation-delay:-.25s">${STELLA}</i>`);
  loop.append(svg, fx); ebbro.append(loop); moto.append(ebbro); dPosa.append(moto); specchio.append(dPosa);
  const zeta = [0, .9, 1.8].map(t => { const z = el('av-zeta'); z.textContent = 'Z'; z.style.animationDelay = `-${t}s`; return z; });
  const sopra = el('av-sopra'), rigaGioco = el('av-riga'), rigaVita = el('av-riga');
  const gCuori = el('av-cuori', svgCuore() + svgCuore() + svgCuore()), gShot = el('av-gettone', IC_SHOT), gColpi = el('av-gettone av-oro', IC_COLPO), gKill = el('av-gettone av-rosso', IC_KILL);
  const num = [gShot, gColpi, gKill].map(g => { const n = document.createElement('span'); g.append(n); return n; });
  rigaGioco.append(gColpi, gKill); rigaVita.append(gCuori, gShot); sopra.append(rigaGioco, rigaVita);
  const nome = el('av-nome'), ok = el('av-segno av-ok', IC_OK), fili = el('av-segno av-fili', IC_FILI);
  root.append(aura, ombra, specchio, ...zeta, sopra, nome, ok, fili);

  let R = {};
  function costruisci() {
    const base = COLORI[rnd % COLORI.length], caldo = rnd % COLORI.length < 3 || rnd % COLORI.length > 8;
    const f = S.sesso === 'f';
    svg.innerHTML = pre(figura(uid, { f, base, scuro: mischia(base, '#141a3c', .42), chiaro: mischia(base, '#ffffff', .6), accento: caldo ? '#3f6bff' : ROSSO, guanti: f ? '#fff4dc' : '#ffffff', cappello: (rnd >>> 8) % 3 }));
    const q = s => svg.querySelector(sel(s)), qq = s => [...svg.querySelectorAll(sel(s))];
    R = { testa: q('.testa'), gd: q('.gd'), gs: q('.gs'), scarpe: qq('.scarpa'), capelli: q('.capelli'),
      d: ['.b1', '.b2', '.b3'].map(b => qq(`.osc-bd ${b}`)), s: ['.b1', '.b2', '.b3'].map(b => qq(`.osc-bs ${b}`)),
      visi: Object.fromEntries(['normale', 'triste', 'felice'].map(s => [s, q(`.viso-${s}`)])),
      pt: { mano: q('.pt-md'), manoS: q('.pt-ms'), testa: q('.pt-te'), cuore: q('.pt-cu'), piede: q('.pt-pi'), pd: q('.pt-pd'), ps: q('.pt-ps') } };
    mettiFoto(); mostra(vista);
  }
  function mettiFoto() {
    const n = fotoValida(S.foto?.normale) || fotoValida(S.foto?.felice) || fotoValida(S.foto?.triste);
    for (const s in R.visi) {
      const img = R.visi[s].querySelector('image'), src = fotoValida(S.foto?.[s]) || n;
      if (src) { if (img.getAttribute('href') !== src) img.setAttribute('href', src); } else img.removeAttribute('href');
      img.style.display = src ? '' : 'none';
      R.visi[s].querySelector('.av-disegno').style.display = src ? 'none' : '';
    }
    R.capelli.style.fill = '#4a2f27';
    if (n) capelliDa(n).then(c => { if (c && !distrutto && R.capelli) R.capelli.style.fill = c; });
  }

  const classi = new Map();                       // gruppi di classi "una sola alla volta"
  function classe(gruppo, nuove) {
    const v = nuove.filter(Boolean).map(k => 'av-' + k), prima = classi.get(gruppo) || [];
    if (v.join() === prima.join()) return;
    root.classList.remove(...prima); root.classList.add(...v); classi.set(gruppo, v);
  }
  const ruota = (e, g) => { e.style.transform = `rotate(${g.toFixed(1)}deg)`; };
  // disegna una posa (non cambia lo stato)
  function mostra(n, extra = '') {
    vista = n;
    const p = POSE[n] || POSE.fermo, livello = Math.min(4, Math.floor((S.shot || 0) / 2));
    let d = p.d, s = p.s, o = (p.o || '') + ' ' + extra;
    if (S.scudo && !o.includes('scudo') && n !== 'morto' && n !== 'spalle') { o = o.trim() ? o + ' scudo' : 'scudo'; if (n === 'fermo') ({ d, s } = POSE.scudo); }
    ossa('d', ...d).forEach((g, i) => R.d[i].forEach(e => ruota(e, g)));
    ossa('s', ...s).forEach((g, i) => R.s[i].forEach(e => ruota(e, g)));
    ruota(R.testa, p.testa || 0); ruota(R.gd, p.gd || 0); ruota(R.gs, p.gs || 0);
    R.scarpe[0].style.transform = `scaleX(${p.passo ? 1 : -1})`;
    dPosa.style.transform = n === 'morto' ? 'translate(-56%,-18%) scale(.94) rotate(90deg)' : '';
    ombra.style.transform = n === 'morto' ? 'scaleX(1.6)' : '';
    classe('posa', ['p-' + n.replace('_', '')]);
    classe('oggetti', o.split(/\s+/).filter(Boolean).map(x => 'o-' + x));
    classe('lato', [p.retro && 'v-retro']);
    classe('ebbro', [1, 2, 3, 4].filter(i => livello >= i).map(i => 'e' + i));
    classe('cappello', ['h-' + (p.cap || S.cappello || (livello >= 3 ? 'cravatta' : 'festa'))]);
    const umore = p.v || (R.visi[S.umore] ? S.umore : 'normale');
    for (const k in R.visi) R.visi[k].classList.toggle('av-su', k === umore);
  }

  const saltella = e => { e.classList.remove('av-salta'); void e.offsetWidth; e.classList.add('av-salta'); };
  function indicatori(prima = {}) {
    gCuori.hidden = S.cuori == null; gCuori.style.display = S.cuori == null ? 'none' : '';
    [...gCuori.children].forEach((c, i) => {
      c.classList.toggle('av-no', i >= (S.cuori ?? 0));
      if (prima.cuori != null && S.cuori != null && (i >= S.cuori) !== (i >= prima.cuori)) saltella(c);
    });
    const metti = (g, n, v, k, visibile = v != null) => {
      g.style.display = visibile ? '' : 'none';
      const t = String(v ?? 0);
      if (n.textContent !== t) { n.textContent = t; if (prima[k] != null) saltella(g); }
      g.classList.toggle('av-zero', k !== 'shot' && !v);
    };
    metti(gShot, num[0], S.shot || 0, 'shot', !!S.contaShot);
    metti(gColpi, num[1], S.colpi, 'colpi'); metti(gKill, num[2], S.kill, 'kill');
    rigaGioco.classList.toggle('av-vuota', S.colpi == null && S.kill == null);
    rigaVita.classList.toggle('av-vuota', S.cuori == null && !S.contaShot);
  }

  function aggiorna(n = {}) {
    if (distrutto || !n) return api;
    const prima = { ...S };
    for (const k in S) if (k !== 'id' && n[k] !== undefined) S[k] = n[k];
    if (!POSE[S.posa] || S.posa[0] === '_') S.posa = 'fermo';
    if (S.sesso !== prima.sesso) { S.sesso = S.sesso === 'f' ? 'f' : 'm'; costruisci(); }
    if (n.foto !== undefined) mettiFoto();
    nome.textContent = S.nick ?? ''; nome.style.display = S.nome ? '' : 'none';
    specchio.classList.toggle('av-gira', !!S.specchio);
    root.classList.toggle('av-evidenzia', !!S.evidenzia); root.classList.toggle('av-scelto', !!S.scelto); root.classList.toggle('av-spento', S.online === false);
    indicatori(prima);
    if (!giro) {                                  // durante un'animazione la nuova posa aspetta la fine
      const giravolta = !!POSE[S.posa].retro !== !!POSE[vista]?.retro && root.isConnected && !RIDOTTO.matches && !document.hidden;
      mostra(S.posa);
      if (giravolta) moto.animate([{ transform: 'scaleX(.08)' }, { transform: 'scaleX(1)' }], { duration: 220, easing: 'ease-out' });
    }
    return api;
  }

  // ---------- animazioni una tantum ----------
  // attendi(ms) si interrompe se l'animazione viene superata, se la scheda si nasconde o al tetto di 3 s.
  const T = (...f) => f.map(transform => ({ transform }));
  function anima(quale) {
    giro?.finisci();
    if (distrutto || !NOMI_ANIMAZIONI.includes(quale)) return Promise.resolve();
    if (quale === 'muori') S.posa = 'morto';      // resta a terra
    else if (quale === 'entra' && S.posa === 'morto') S.posa = 'fermo';
    return new Promise(risolvi => {
      const attive = [], volanti = [];
      let finita = false, timer = null;
      const g = { finisci() {
        if (finita) return; finita = true;
        clearTimeout(timer); clearTimeout(tetto); document.removeEventListener('visibilitychange', nascosta);
        attive.forEach(a => { try { a.cancel(); } catch { /* gia' finita */ } }); volanti.forEach(v => v.remove());
        if (giro === g) giro = null;
        if (!distrutto) mostra(S.posa);
        risolvi();
      } };
      const nascosta = () => { if (document.hidden) g.finisci(); };
      const tetto = setTimeout(g.finisci, 2950);
      giro = g;
      if (document.hidden) return g.finisci();
      document.addEventListener('visibilitychange', nascosta);
      const C = {
        attendi: ms => new Promise(ok => { timer = setTimeout(() => { if (!finita) ok(); }, ms); }),
        muovi: (e, frames, ms, easing = 'ease-out') => { if (RIDOTTO.matches || !e.animate) return; const a = e.animate(frames, { duration: ms, easing }); attive.push(a); return a; },
        vola: (html, frames, ms, easing = 'ease-out', stile = '') => { const v = el('av-volo', html); v.style.cssText = stile; root.append(v); volanti.push(v); C.muovi(v, frames, ms, easing); v.style.opacity = 0; if (RIDOTTO.matches) v.style.opacity = 1; },
      };
      Promise.resolve(FILM[quale](C)).then(g.finisci, e => { console.error(e); g.finisci(); });
    });
  }
  const sparo = (v, l) => async C => {
    const posa = 'spara-' + v, tiene = S.posa.startsWith('mira-') ? S.posa.replace(/..$/, v) : posa;
    if (vista !== tiene) { mostra(tiene); await C.attendi(170); }
    mostra(tiene, 'fiamma-' + l);
    const k = v === 'dx' ? -1 : 1;
    C.muovi(moto, T('none', `translateX(${6 * k}%) rotate(${6 * k}deg)`, `translateX(${2 * k}%) rotate(${2 * k}deg)`, 'none'), 420);
    await C.attendi(130); mostra(tiene); await C.attendi(420);
  };
  const FILM = {
    'sparo-dx': sparo('dx', 'd'), 'sparo-sx': sparo('sx', 's'),
    async muori(C) {
      mostra('colpito');
      C.muovi(moto, T('none', 'translateY(-9%) rotate(-10deg)', 'translateY(0) rotate(9deg)', 'rotate(-5deg)', 'rotate(7deg)'), 620);
      await C.attendi(620);
      mostra('morto'); C.muovi(moto, T('translateY(-14%)', 'translateY(0)', 'translateY(-4%)', 'translateY(0)'), 480, 'ease-in');
      await C.attendi(650);
    },
    async colpito(C) {
      mostra('colpito');
      C.muovi(moto, T('none', 'translate(-7%,-6%) rotate(-13deg)', 'translate(4%,0) rotate(8deg)', 'translateX(-3%) rotate(-5deg)', 'none'), 750);
      await C.attendi(900);
    },
    async esulta(C) { mostra('esulta'); await C.attendi(1900); },
    async 'beve-acqua'(C) {
      mostra('_acqua0'); await C.attendi(420); mostra('beve-acqua'); await C.attendi(1250);
      mostra('_acqua0'); C.muovi(moto, T('none', 'scale(1.06,.95)', 'scale(.97,1.05)', 'none'), 380); await C.attendi(480);
    },
    async 'beve-shot'(C) {
      mostra('_shot0'); await C.attendi(420); mostra('beve-shot'); await C.attendi(620);
      mostra('_brivido'); C.muovi(moto, T(...[0, -4, 4, -4, 4, -3, 3, -2, 0].map(x => `translateX(${x}%) rotate(${x}deg)`)), 700, 'linear'); await C.attendi(760);
      mostra('esulta'); await C.attendi(620);
    },
    async lancia(C) {
      mostra('lancia'); await C.attendi(380);
      mostra('_carica'); C.muovi(moto, T('none', 'rotate(-9deg)'), 330).finished?.catch(() => {}); await C.attendi(320);
      mostra('_tiro'); C.muovi(moto, T('rotate(-9deg)', 'translateX(6%) rotate(11deg)', 'none'), 520); await C.attendi(720);
    },
    async 'perde-cuore'(C) {
      mostra('colpito');
      C.muovi(moto, T('none', 'rotate(-8deg)', 'rotate(7deg)', 'none'), 520);
      C.vola(CUORE_GRANDE, [{ transform: 'translateY(40%) scale(.3)', opacity: 1 }, { transform: 'translateY(-110%) scale(1.25)', opacity: 1 }], 620);
      await C.attendi(610); mostra('triste');
      for (const l of [1, 0]) C.vola(MEZZO(l), [{ transform: 'translateY(-110%) scale(1.25)', opacity: 1 }, { transform: `translate(${l ? -75 : 75}%,-150%) scale(1.2) rotate(${l ? -25 : 25}deg)`, opacity: 1, offset: .3 }, { transform: `translate(${l ? -140 : 140}%,90%) scale(.9) rotate(${l ? -90 : 90}deg)`, opacity: 0 }], 850, 'ease-in');
      await C.attendi(1100);
    },
    async 'prende-cuore'(C) {
      mostra('esulta');
      C.vola(CUORE_GRANDE, [{ transform: 'translateY(-420%) scale(.5)', opacity: 0 }, { transform: 'translateY(-270%) scale(1.5)', opacity: 1, offset: .4 }, { transform: 'translateY(60%) scale(.7)', opacity: 1 }], 950, 'ease-in-out');
      await C.attendi(930); mostra('_abbraccio');
      C.muovi(moto, T('none', 'scale(1.13)', 'scale(.97)', 'scale(1.05)', 'none'), 560); await C.attendi(800);
    },
    async piede(C) {
      mostra('_piede0'); await C.attendi(420);
      mostra('_piede0', 'fiamma-d'); C.muovi(moto, T('none', 'translateY(-15%)', 'none'), 420); await C.attendi(150);
      mostra('piede'); await C.attendi(1700);
    },
    async entra(C) {
      mostra('esulta');
      C.muovi(moto, [{ transform: 'translateY(-60%) scale(.3)', opacity: 0 }, { transform: 'translateY(0) scale(1.15,.82)', opacity: 1, offset: .5 }, { transform: 'translateY(-7%) scale(.95,1.08)', offset: .72 }, { transform: 'none' }], 620);
      await C.attendi(1300);
    },
  };

  function punto(q = 'testa') {
    const sin = classi.get('oggetti')?.includes('av-o-ps');
    const e = q === 'pistola' ? (sin ? R.pt.ps : R.pt.pd) : q === 'mano' ? (sin ? R.pt.manoS : R.pt.mano) : R.pt[q] || R.pt.testa;
    const r = e.getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
  }

  const api = {
    el: root, aggiorna, anima, punto,
    posa(p) { return aggiorna({ posa: p }); },
    get stato() { return { ...S }; },
    distruggi() { if (distrutto) return; distrutto = true; giro?.finisci(); root.remove(); },
  };
  S.sesso = dati.sesso === 'f' ? 'f' : 'm'; S.foto = dati.foto || {};
  costruisci();
  aggiorna({ ...dati, sesso: S.sesso, foto: undefined });
  return api;
}
