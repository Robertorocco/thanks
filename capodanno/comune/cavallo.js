// Il cavallo della corsa: dieci disegni affiancati (8 di galoppo, uno fermo, uno in salto) che scorrono in una finestra. Costa poco anche con 20 cavalli.
import { creaAvatar } from './avatar.js';
import { SALTO } from './corsa.js';

const K = '#0b0f26', W = 350, H = 250, N = 10, rad = Math.PI / 180;
// manto, criniera, muso
const MANTI = [['#a5622f', '#3a1c12', '#c98549'], ['#e9dcc2', '#b08a58', '#fff4dc'], ['#4a3a3c', '#14101a', '#6d5a5c'], ['#c98549', '#fff0cf', '#e0a468'], ['#8d93a8', '#4a5070', '#b9bfd2'], ['#7a3a22', '#1d0f0c', '#a5622f']];
const COPERTE = ['#ef3e4a', '#2f80d8', '#28a869', '#ffc020', '#8d5bff', '#ff8a3d', '#1fb5b0', '#e85aa8'];
const punto = (x, y, a, l) => [x + Math.sin(a * rad) * l, y + Math.cos(a * rad) * l];
const f1 = n => n.toFixed(1);

// una zampa: anca, ginocchio, zoccolo. a = coscia, b = quanto piega lo stinco
function zampa(x, y, a, b, col, dietro) {
  const [kx, ky] = punto(x, y, a, 46), [zx, zy] = punto(kx, ky, a + b, 44), [px, py] = punto(zx, zy, a + b * .7 + 60, 11), s = `M${f1(x)},${f1(y)} L${f1(kx)},${f1(ky)} L${f1(zx)},${f1(zy)}`;
  return `<path d="${s}" fill="none" stroke="${K}" stroke-width="25" stroke-linecap="round" stroke-linejoin="round"/><path d="M${f1(zx)},${f1(zy)} L${f1(px)},${f1(py)}" stroke="${K}" stroke-width="22" stroke-linecap="round"/><path d="${s}" fill="none" stroke="${col}" stroke-width="13" stroke-linecap="round" stroke-linejoin="round"${dietro ? ' opacity=".75"' : ''}/>`;
}
function posa(k, [m, c, muso], coperta) {
  const p = k < 8 ? k / 8 * 2 * Math.PI : 0, galoppo = k < 8, salto = k === 9;
  const ang = (fase, avanti) => { if (salto) return avanti ? [62, -96] : [-58, 42]; if (!galoppo) return [avanti ? 2 : -3, avanti ? -3 : 8]; const q = p + fase, a = Math.sin(q) * 46 + (avanti ? 8 : -6), b = Math.max(0, Math.cos(q)) * (avanti ? -88 : 74) + (avanti ? -6 : 10); return [a, b]; };
  const su = galoppo ? Math.sin(p * 1 + .6) * 6 : salto ? -4 : 0, rot = galoppo ? Math.sin(p + 1.2) * 4 : 0, collo = galoppo ? Math.sin(p + 2.2) * 5 : salto ? -6 : 0, onda = Math.sin(p + 1) * 12;
  const Z = (x, y, f, av, d) => { const [a, b] = ang(f, av); return zampa(x, y, a, b, d ? c : m, d); };
  const coda = galoppo || salto ? `M66,112 C34,${92 + onda} 12,${106 - onda} -8,${92 + onda} C0,${118 + onda * .4} 22,${134 - onda * .5} 62,134 Z` : 'M66,110 C40,116 36,150 40,186 C52,176 66,160 72,132 Z';
  return `<g transform="translate(${k * W + 24},${f1(su)})"><g transform="rotate(${f1(rot)} 150 128)">${Z(104, 140, 2.5, false, true)}${Z(208, 142, .5, true, true)}
<path d="${coda}" fill="${c}" stroke="${K}" stroke-width="7" stroke-linejoin="round"/>
<g transform="rotate(${f1(collo)} 214 116)"><path d="M188,98 C206,66 226,40 246,30 L250,14 L262,28 C282,36 300,58 306,74 C308,86 296,92 284,86 C272,82 262,80 256,84 C250,104 244,122 232,142 Z" fill="${m}" stroke="${K}" stroke-width="7" stroke-linejoin="round"/><path d="M284,54 C296,60 304,68 306,76 C306,87 296,92 284,86 C278,76 278,62 284,54 Z" fill="${muso}"/><path d="M248,26 C226,26 196,${62 + onda * .5} 180,${92 + onda * .6} C196,96 208,92 216,82 C226,62 236,48 250,42 Z" fill="${c}" stroke="${K}" stroke-width="6" stroke-linejoin="round"/><circle cx="269" cy="50" r="5.500" fill="${K}"/><circle cx="298" cy="72" r="3" fill="${K}"/><path d="M288,84 L262,60 L246,76" fill="none" stroke="${coperta}" stroke-width="6" stroke-linejoin="round"/></g>
<path d="M70,110 C76,84 104,86 138,92 C168,96 190,82 212,92 C240,104 244,140 222,156 C196,170 168,160 142,164 C110,170 78,166 70,146 C66,134 66,122 70,110 Z" fill="${m}" stroke="${K}" stroke-width="7" stroke-linejoin="round"/>
<path d="M112,88 C132,94 152,96 176,90 L182,136 C160,144 132,144 110,136 Z" fill="${coperta}" stroke="${K}" stroke-width="6" stroke-linejoin="round"/>
<path d="M146,94 C158,112 164,124 160,146" fill="none" stroke="${K}" stroke-width="27" stroke-linecap="round"/><path d="M146,94 C158,112 164,124 160,142" fill="none" stroke="#38468f" stroke-width="14" stroke-linecap="round"/><path d="M156,150 L178,152" stroke="${K}" stroke-width="22" stroke-linecap="round"/><path d="M158,149 L176,151" stroke="#5a3218" stroke-width="10" stroke-linecap="round"/>
${Z(92, 142, 1.9, false, false)}${Z(220, 142, 0, true, false)}</g></g>`;
}
const fogli = new Map();
function foglio(i, j) { const k = `${i}.${j}`; if (!fogli.has(k)) fogli.set(k, `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="${W * N}" height="${H}" viewBox="0 0 ${W * N} ${H}" preserveAspectRatio="none">${Array.from({ length: N }, (_, q) => `<svg x="${q * W}" width="${W}" height="${H}" viewBox="${q * W} 0 ${W} ${H}">${posa(q, MANTI[i], COPERTE[j])}</svg>`).join('')}</svg>`)}`); return fogli.get(k); }
// un solo disegno (0..7 galoppo, 8 fermo, 9 salto), da mettere in un viewBox 350x250
export const disegno = k => posa(k, MANTI[0], COPERTE[1]).replace(/translate\([^,]+,/, 'translate(24,');
export const colore = i => COPERTE[i % COPERTE.length];

// Cavallo e fantino. Misura con `--cav` (larghezza); i piedi stanno sul bordo basso. Muovilo da fuori: qui dentro ci sono solo galoppo, salto e capriole.
export function creaCavallo(g, i, { foto } = {}) {
  const el = document.createElement('div'); el.className = 'cavallo';
  el.innerHTML = '<i class="cav-ombra"></i><div class="cav-corpo"><div class="cav-fantino"></div><div class="cav-finestra"><img alt="" draggable="false"></div></div>';
  const corpo = el.querySelector('.cav-corpo'), img = el.querySelector('img'), a = creaAvatar({ id: g.id, nick: g.nick, sesso: g.sesso, foto: null, shot: g.shot || 0 });
  img.src = foglio(i % MANTI.length, i % COPERTE.length); el.querySelector('.cav-fantino').append(a.el); a.aggiorna({ nome: false, cuori: null, contaShot: false }); a.posa('tira-dx');
  let viva = true, modo = '', an = null, umore = 'normale'; Promise.resolve(foto?.(g)).then(f => { if (f && viva) a.aggiorna({ foto: f }); }).catch(() => {});
  const ferma = q => { an?.pause(); an && (an.currentTime = 0); img.style.translate = `${-100 * q / N}% 0`; };
  return {
    el, a,
    // v 0..1, h = altezza del salto 0..1, ang = -1 in salita .. 1 in discesa, su = impennato
    muovi(v, h, ang, su = false) {
      const m = h > 0 ? 'salto' : su ? 'impenna' : v > .03 ? 'corre' : 'fermo';
      if (m !== modo) { modo = m; if (m === 'corre') { img.style.translate = ''; an ??= img.animate([{ transform: 'translateX(0)' }, { transform: `translateX(${-800 / N}%)` }], { duration: 430, iterations: Infinity, easing: 'steps(8)' }); an.play(); } else ferma(m === 'salto' ? 9 : 8); }
      if (m === 'corre') { const r = Math.round((.35 + .75 * v) * 20) / 20; if (an.playbackRate !== r) an.playbackRate = r; }
      corpo.style.transform = `translateY(${(-h * 34).toFixed(1)}%) rotate(${(su ? -24 : ang * 13).toFixed(1)}deg)`; el.style.setProperty('--ombra', (1 - h * .4).toFixed(2));
    },
    umore(u) { if (u !== umore) { umore = u; a.aggiorna({ umore: u }); } },
    classe(c, si) { el.classList.toggle(c, !!si); },
    distruggi() { viva = false; an?.cancel(); try { a.distruggi(); } catch { /* gia' via */ } el.remove(); },
  };
}
export { SALTO };
