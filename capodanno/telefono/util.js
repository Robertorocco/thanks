// Attrezzi comuni: creazione DOM sicura, liste senza sfarfallio, pressione lunga, foto, avatar protetti dagli errori.
import { fotoDi } from '../comune/api.js';
import { creaAvatar } from '../comune/avatar.js';
import { icona } from './icone.js';

// Il testo passa sempre da textContent: nessun nick finisce in HTML.
export function h(tag, attr = {}, ...figli) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attr || {})) {
    if (v == null || v === false) continue;
    if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k === 'class') el.className = v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  if (tag === 'button' && !attr?.type) el.type = 'button';
  el.append(...figli.flat().filter(f => f != null && f !== false));
  return el;
}

// Scrive solo se cambia: evita ridisegni inutili.
export const testo = (el, t) => { t = String(t ?? ''); if (el.textContent !== t) el.textContent = t; };

// Riallinea i figli di `cont` ai dati riusando i nodi: un tocco in corso non perde mai il suo bottone.
export function lista(cont, dati, chiave, crea, aggiorna) {
  const mappa = cont._mappa ||= new Map();
  const visti = new Set();
  dati.forEach((d, i) => {
    const k = chiave(d);
    visti.add(k);
    let n = mappa.get(k);
    if (!n) mappa.set(k, n = crea(d));
    aggiorna?.(n, d, i);
    if (cont.children[i] !== n) cont.insertBefore(n, cont.children[i] || null);
  });
  for (const [k, n] of mappa) if (!visti.has(k)) { n.remove(); mappa.delete(k); }
}

export const vibra = p => { try { navigator.vibrate?.(p); } catch { /* non c'e' */ } };

// Tenere premuto per `ms`. Il riempimento si vede con la variabile CSS --tieni (0..1).
export function tieni(el, ms, fatto) {
  let t0 = null, raf = 0;
  const stop = () => { t0 = null; cancelAnimationFrame(raf); el.style.setProperty('--tieni', 0); el.classList.remove('tenuto'); };
  const passo = () => {
    if (t0 == null) return;
    const q = Math.min(1, (performance.now() - t0) / ms);
    el.style.setProperty('--tieni', q);
    if (q >= 1) { stop(); fatto(); } else raf = requestAnimationFrame(passo);
  };
  el.addEventListener('pointerdown', e => {
    if (e.button || el.disabled || t0 != null) return;
    try { el.setPointerCapture(e.pointerId); } catch { /* ok */ }
    t0 = performance.now(); el.classList.add('tenuto'); passo();
  });
  for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) el.addEventListener(n, stop);
}

// Tocco immediato (pointerdown). Con tastiera o lettori di schermo resta il click.
export function subitoAlTocco(el, fai) {
  let ultimo = -1e9;
  el.addEventListener('pointerdown', e => { if (e.button || !e.isPrimary) return; ultimo = performance.now(); fai(e); });
  el.addEventListener('click', e => { if (performance.now() - ultimo > 900) fai(e); });
}

// --- foto: al massimo 4 scaricamenti insieme, per non intasare la rete di casa ---
const attesa = []; let attive = 0;
function prossima() {
  while (attive < 4 && attesa.length) { attive++; attesa.shift()().finally(() => { attive--; prossima(); }); }
}
const pronte = new Map();   // foto gia' arrivate, per disegnarle senza un fotogramma vuoto
export const fotoPronte = g => pronte.get(`${g.id}.${g.foto_ver}`) || null;
export async function foto(g, urgente = false) {
  const k = `${g.id}.${g.foto_ver}`;
  if (pronte.has(k)) return pronte.get(k);
  const prendi = async () => { const f = await fotoDi(g); if (f) pronte.set(k, f); return f; };
  return urgente ? prendi() : new Promise(ok => { attesa.push(() => prendi().then(ok, () => ok(null))); prossima(); });
}
const buona = s => typeof s === 'string' && /^(data:image\/|blob:)/.test(s);

// Faccina tonda. aggiorna(g) cambia foto se cambia la versione.
export function faccia(g, umore = 'normale', classe = '') {
  const img = h('img', { alt: '', draggable: 'false' });
  img.hidden = true;
  const el = h('span', { class: `faccia ${classe}` }, icona('sagoma'), img);
  let k = null;
  el.metti = (g2, u = umore) => {
    const k2 = `${g2.id}.${g2.foto_ver}.${u}`;
    if (k2 === k) return;
    k = k2;
    const usa = f => { if (k === k2 && f && buona(f[u] || f.normale)) { img.src = f[u] || f.normale; img.hidden = false; } };
    const f = fotoPronte(g2);
    if (f) usa(f); else { img.hidden = true; foto(g2).then(usa); }
  };
  el.metti(g);
  return el;
}

// Avatar intero con foto caricate da sole. Se il componente si rompe resta la faccina: la partita continua.
export function omino(g, opz = {}) {
  let a = null, k = null;
  try { a = creaAvatar({ id: g.id, nick: g.nick, sesso: g.sesso, foto: fotoPronte(g) || undefined, shot: g.shot || 0 }); } catch (e) { console.error(e); }
  const el = a?.el || h('div', { class: 'omino-riserva' }, faccia(g), h('b', {}, g.nick));
  const prova = f => { try { return a && f(); } catch (e) { console.error(e); } };
  let sparito = false, posa = null;
  const o = {
    id: g.id, el,
    aggiorna(c) { prova(() => a.aggiorna(c)); return o; },
    posa(p) { if (p !== posa) { posa = p; prova(() => a.posa(p)); } return o; },
    async anima(n) { try { await a?.anima(n); } catch (e) { console.error(e); } },
    giocatore(g2) {
      const k2 = `${g2.id}.${g2.foto_ver}`;
      if (k2 !== k) {
        k = k2;
        const f = fotoPronte(g2);
        if (f) prova(() => a.aggiorna({ foto: f }));
        else foto(g2, true).then(f => { if (f && k === k2 && !sparito) prova(() => a.aggiorna({ foto: f })); });
      }
      o.aggiorna({ shot: g2.shot || 0 });
      return o;
    },
    distruggi() { sparito = true; prova(() => a.distruggi()); el.remove(); },
  };
  o.giocatore(g).aggiorna({ umore: 'normale', cuori: null, contaShot: false, colpi: null, kill: null, scudo: false, nome: true, online: true, ...opz });
  return o;
}

export function cuori(n) {
  const el = h('span', { class: 'cuori' });
  el.metti = v => {
    if (el._n === v) return;
    el._n = v;
    el.setAttribute('aria-label', `${v} cuori`);
    el.replaceChildren(...[0, 1, 2].map(i => icona(i < v ? 'cuore' : 'cuorevuoto')));
  };
  el.metti(n);
  return el;
}

// Bottone cartone: icona + parola.
export function tasto(nome, parola, fai, classe = '') {
  return h('button', { class: `tasto ${classe}`, onclick: fai }, nome && icona(nome), parola && h('span', {}, parola));
}

// Un'azione alla volta per bottone: i doppi tocchi non partono due volte.
export function unaVolta(f) {
  let corre = false;
  return async (...x) => { if (corre) return; corre = true; try { return await f(...x); } finally { corre = false; } };
}

// Passi a tempo agganciati all'inizio della fase (orario del server). In ritardo: `f(true)`, senza animazione.
export function scaletta(ora) {
  let t = [];
  return {
    a(quando, f) {
      const manca = quando - ora();
      if (manca <= 0) f(manca < -700); else t.push(setTimeout(() => { try { f(false); } catch (e) { console.error(e); } }, manca));
    },
    via() { t.forEach(clearTimeout); t = []; },
  };
}
