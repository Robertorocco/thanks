// Il foglio da disegno: matita, gomma, secchiello, forme, quattro spessori, annulla e rifai. Si disegna su una tela quadrata di 640 punti, qualunque sia lo schermo.
import { h, vibra } from './util.js';
import { icona } from './icone.js';

const L = 640, PASSI = 20;
export const COLORI = ['#101010', '#7d7d7d', '#ffffff', '#8b4a20', '#e8262d', '#ff8a1f', '#ffd21f', '#8fd14f', '#1f9a4d', '#35c4f0', '#2456d6', '#7a3fe0', '#ff6fb5', '#c2185b', '#ffd9b8', '#c98a5c', '#0e3b5c', '#f4b400'];
const SPESSORI = [5, 12, 26, 54];
const STRUMENTI = [['matita', 'Matita'], ['gomma', 'Gomma'], ['secchio', 'Riempi'], ['linea', 'Linea'], ['rettangolo', 'Rettangolo'], ['cerchio', 'Cerchio'], ['triangolo', 'Triangolo']];
const rgb = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16));

// Riempie la zona toccata. I bordi sfumati dei tratti contano come bordo; il colore ci entra sotto di un punto, cosi' non resta l'alone bianco.
export function riempi(img, x, y, colore) {
  const { data: d, width: W, height: H } = img, [r, g, b] = rgb(colore), i0 = (y * W + x) * 4, R = d[i0], G = d[i0 + 1], B = d[i0 + 2];
  if (Math.abs(R - r) + Math.abs(G - g) + Math.abs(B - b) < 6) return false;
  const M = new Uint8Array(W * H), simile = p => { const i = p * 4; return Math.abs(d[i] - R) + Math.abs(d[i + 1] - G) + Math.abs(d[i + 2] - B) < 110; }, pila = [y * W + x];
  while (pila.length) {
    const p = pila.pop(); if (M[p]) continue; const riga = p - p % W; let a = p, z = p;
    while (a > riga && !M[a - 1] && simile(a - 1)) a--; while (z < riga + W - 1 && !M[z + 1] && simile(z + 1)) z++;
    for (let q = a, su = false, giu = false; q <= z; q++) {
      M[q] = 1;
      if (q >= W) { const s = !M[q - W] && simile(q - W); if (s && !su) pila.push(q - W); su = s; }
      if (q < W * (H - 1)) { const s = !M[q + W] && simile(q + W); if (s && !giu) pila.push(q + W); giu = s; }
    }
  }
  for (let p = 0; p < M.length; p++) { const c = p % W; if (M[p] || (c && M[p - 1]) || (c < W - 1 && M[p + 1]) || (p >= W && M[p - W]) || (p < W * (H - 1) && M[p + W])) { const i = p * 4; d[i] = r; d[i + 1] = g; d[i + 2] = b; d[i + 3] = 255; } }
  return true;
}

export function creaFoglio({ cambiato = () => {} } = {}) {
  const tela = h('canvas', { width: L, height: L, class: 'dis-tela' }), velina = h('canvas', { width: L, height: L, class: 'dis-tela' }), carta = h('div', { class: 'dis-carta' }, tela, velina);
  const c = tela.getContext('2d', { willReadFrequently: true }), s = velina.getContext('2d'); let strumento = 'matita', colore = COLORI[0], spesso = 1, prima = [], dopo = [], dito = null, da = null, a = null, mezzo = null, aperto = true;
  const bianco = () => { c.fillStyle = '#fff'; c.fillRect(0, 0, L, L); }; bianco();
  for (const q of [c, s]) { q.lineCap = q.lineJoin = 'round'; }
  const foto = () => c.getImageData(0, 0, L, L), ricorda = () => { prima.push(foto()); if (prima.length > PASSI) prima.shift(); dopo = []; };
  const punto = e => { const r = velina.getBoundingClientRect(); return [(e.clientX - r.left) * L / r.width, (e.clientY - r.top) * L / r.height]; };
  const pennello = q => { q.strokeStyle = strumento === 'gomma' ? '#fff' : colore; q.lineWidth = SPESSORI[spesso] * (strumento === 'gomma' ? 1.6 : 1); };
  function forma(q) {
    const [x, y] = da, [u, v] = a; pennello(q); q.beginPath();
    if (strumento === 'linea') { q.moveTo(x, y); q.lineTo(u, v); } else if (strumento === 'rettangolo') q.rect(Math.min(x, u), Math.min(y, v), Math.abs(u - x), Math.abs(v - y));
    else if (strumento === 'cerchio') q.ellipse((x + u) / 2, (y + v) / 2, Math.abs(u - x) / 2, Math.abs(v - y) / 2, 0, 0, Math.PI * 2); else { q.moveTo((x + u) / 2, y); q.lineTo(u, v); q.lineTo(x, v); q.closePath(); }
    q.stroke();
  }
  const mano = () => strumento === 'matita' || strumento === 'gomma';
  function tratto(p) { const m = [(a[0] + p[0]) / 2, (a[1] + p[1]) / 2]; c.beginPath(); c.moveTo(...mezzo); c.quadraticCurveTo(...a, ...m); c.stroke(); mezzo = m; a = p; }
  velina.addEventListener('pointerdown', e => {
    if (!aperto || dito != null || e.button) return; e.preventDefault(); const p = punto(e);
    if (strumento === 'secchio') { const i = foto(), x = Math.max(0, Math.min(L - 1, Math.floor(p[0]))), y = Math.max(0, Math.min(L - 1, Math.floor(p[1]))); ricorda(); if (riempi(i, x, y, colore)) { c.putImageData(i, 0, 0); fatto(); vibra(12); } else prima.pop(); return; }
    dito = e.pointerId; try { velina.setPointerCapture(dito); } catch { /* ok */ } ricorda(); da = a = mezzo = p;
    if (mano()) { pennello(c); c.beginPath(); c.moveTo(...p); c.lineTo(p[0] + .01, p[1]); c.stroke(); }
  });
  velina.addEventListener('pointermove', e => {
    if (e.pointerId !== dito) return; e.preventDefault();
    if (mano()) { const v = e.getCoalescedEvents?.() || []; for (const q of v.length ? v : [e]) tratto(punto(q)); } else { a = punto(e); s.clearRect(0, 0, L, L); forma(s); }
  });
  function alza(e) {
    if (dito == null || (e && e.pointerId !== dito)) return; dito = null;
    if (mano()) { c.beginPath(); c.moveTo(...mezzo); c.lineTo(...a); c.stroke(); } else { s.clearRect(0, 0, L, L); if (Math.hypot(a[0] - da[0], a[1] - da[1]) > 4) forma(c); else { prima.pop(); return; } }
    fatto();
  }
  for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) velina.addEventListener(n, alza);
  for (const n of ['touchstart', 'touchmove']) velina.addEventListener(n, e => e.preventDefault(), { passive: false });

  const tocca = (attr, ico, fai) => { const b = h('button', attr, ico); b.addEventListener('click', () => { if (aperto) { fai(); segna(); } }); return b; };
  const bColori = COLORI.map(k => { const b = tocca({ class: 'dis-colore', 'aria-label': 'Colore' }, null, () => { colore = k; if (strumento === 'gomma') strumento = 'matita'; }); b.style.background = k; return b; });
  const bStrumenti = STRUMENTI.map(([k, nome]) => tocca({ class: 'dis-strumento', 'aria-label': nome }, icona(k), () => { strumento = k; }));
  const bSpessori = SPESSORI.map((q, i) => { const p = h('i'); p.style.width = p.style.height = `${[7, 12, 19, 28][i]}px`; return tocca({ class: 'dis-strumento', 'aria-label': 'Spessore' }, p, () => { spesso = i; }); });
  const cambia = (via, verso) => { if (dito != null || !via.length) return; verso.push(foto()); c.putImageData(via.pop(), 0, 0); cambiato(); };
  const bAnnulla = tocca({ class: 'dis-strumento', 'aria-label': 'Annulla' }, icona('annulla'), () => cambia(prima, dopo)), bRifai = tocca({ class: 'dis-strumento', 'aria-label': 'Rifai' }, icona('rifai'), () => cambia(dopo, prima));
  const bVuota = tocca({ class: 'dis-strumento', 'aria-label': 'Cancella tutto' }, icona('cestino'), () => { if (dito == null) { ricorda(); bianco(); fatto(); } });
  function segna() { bColori.forEach((b, i) => b.classList.toggle('scelto', COLORI[i] === colore && strumento !== 'gomma')); bStrumenti.forEach((b, i) => b.classList.toggle('scelto', STRUMENTI[i][0] === strumento)); bSpessori.forEach((b, i) => b.classList.toggle('scelto', i === spesso)); bAnnulla.disabled = !prima.length; bRifai.disabled = !dopo.length; }
  function fatto() { cambiato(); segna(); } segna();
  return {
    carta, attrezzi: h('div', { class: 'dis-attrezzi' }, h('div', { class: 'dis-colori' }, bColori), h('div', { class: 'dis-riga' }, bStrumenti), h('div', { class: 'dis-riga' }, bSpessori, h('span', { class: 'dis-vuoto' }), bAnnulla, bRifai, bVuota)),
    immagine() { const u = tela.toDataURL('image/png'); return u.length < 600000 ? u : tela.toDataURL('image/jpeg', .8); },
    get toccato() { return prima.length > 0; }, occupato: () => dito != null,
    apri(si) { if (!si) alza(); aperto = si; carta.classList.toggle('chiusa', !si); },
    pulisci() { dito = null; prima = []; dopo = []; s.clearRect(0, 0, L, L); bianco(); segna(); },
    carica(u) { const i = new Image(); i.onload = () => { c.drawImage(i, 0, 0, L, L); segna(); }; i.src = u; },
  };
}
