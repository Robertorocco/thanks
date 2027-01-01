// La corsa dei cavalli sul telefono: la propria corsia vista di lato, due tasti grandi e la carota. Il cavallo corre qui, senza aspettare la rete;
// al server si racconta dove sta. Mentre la TV spiega il gioco, qui si provano i tasti.
import { oraServer, chiama, fotoDi } from '../comune/api.js';
import { Fantino, VMAX, SALTO, CAROTA } from '../comune/corsa.js';
import { creaCavallo } from '../comune/cavallo.js';
import { OSTACOLI, TRAGUARDO } from '../comune/pista.js';
import { h, testo, vibra } from './util.js';
import { icona } from './icone.js';
import { giocatoreIo } from './viste.js';

const LUNGO = 20, QUI = .23;              // quanti metri e' lungo il cavallo disegnato (piu' sono, piu' pista si vede), e dove sta sullo schermo
const DETTI = { via: ['Che scatto!', 'bene'], presto: ['Troppo presto!', 'male'], netto: ['Perfetto!', 'oro'], salto: ['Bravo', 'bene'], urto: ['Ahia!', 'male'], sfinito: ['Senza fiato!', 'male'] };
const LEZIONI = ['Clicca GALOPPA 5 volte al secondo', 'SALTA quando sei sulla striscia verde', 'Troppi clic finiscono il fiato', 'La carota dà uno scatto, una volta sola'];
const ordinale = n => `${n}°`, tempo = ms => `${(ms / 1000).toFixed(2).replace('.', ',')} s`;

export function vistaCorsa(ctx) {
  const posto = h('b', { class: 'cor-posto' }), meta = h('i'), cammino = h('div', { class: 'cor-cammino' }, h('div', { class: 'cor-linea' }), meta), alto = h('header', { class: 'cor-alto' }, posto, cammino, h('span', { class: 'cor-bandiera' }, icona('bandiera')));
  const colline = h('div', { class: 'cor-colline' }), siepe = h('div', { class: 'cor-steccato' }), terra = h('div', { class: 'cor-terra' }), cose = h('div', { class: 'cor-cose' }), striscia = h('div', { class: 'cor-striscia' }), grande = h('div', { class: 'cor-grande' }), detto = h('div', { class: 'cor-detto' }), lezione = h('p', { class: 'cor-lezione' });
  const scena = h('div', { class: 'scena cor-scena' }, colline, siepe, terra, striscia, cose, grande, detto, lezione);
  const pieno = h('i'), fiato = h('div', { class: 'cor-fiato' }, h('span', {}, 'Fiato'), h('div', { class: 'cor-tubo' }, pieno));
  const bCarota = h('button', { class: 'cor-carota' }, icona('carota'), h('b', {}, 'Carota')), bGaloppa = h('button', { class: 'cor-galoppa' }, icona('ferro'), h('b', {}, 'Galoppa')), bSalta = h('button', { class: 'cor-salta' }, icona('salto'), h('b', {}, 'Salta'));
  const comandi = h('div', { class: 'cor-comandi' }, h('div', { class: 'cor-riga' }, fiato, bCarota), bGaloppa, bSalta);
  const el = h('section', { class: 'corsa' }, alto, scena, comandi);
  let v = null, k = '', f = null, gara = '', prova = false, cavallo = null, chiCavallo = '', nodi = [], larga = 0, metro = 9, spedendo = false, prossimo = 0, chiusa = '', consegnato = false, conto = '', viva = true, finito = false;
  const S = () => v?.partita?.sfida || {}, dati = () => S().dati || {}, C = () => v?.partita?.corsa || {}, chiave = () => `${v.partita.n}.${dati().seme}`;
  const misura = () => { larga = scena.clientWidth || innerWidth; metro = Math.min(larga * .504, (scena.clientHeight || 400) * .62) / LUNGO; };   // come --cav nel CSS
  const tela = new ResizeObserver(misura); tela.observe(scena);

  const adesso = () => (oraServer() - v.fase_inizio - (prova ? 0 : dati().da)) / 1000;
  function nuova(seme, lunga, da = {}) {
    f = new Fantino({ seme, lunga, ...da }); cose.replaceChildren(); nodi = f.ostacoli.map(o => { const e = h('div', { class: `cor-ostacolo t${o.tipo}` }); e.innerHTML = OSTACOLI[o.tipo]; e.hidden = true; cose.append(e); return { x: o.x, e }; });
    const e = h('div', { class: 'cor-traguardo' }); e.innerHTML = TRAGUARDO; e.hidden = true; cose.append(e); nodi.push({ x: lunga, e }); conto = ''; detto.className = 'cor-detto'; finito = false;
  }
  function parla([t, cls]) { testo(detto, t); detto.className = `cor-detto ${cls}`; void detto.offsetWidth; detto.classList.add('su'); }
  function leggi() {
    for (const e of f.leggi()) {
      if (DETTI[e]) parla(DETTI[e]);
      if (e === 'urto') { vibra([120, 40, 120]); cavallo?.a.anima('colpito'); } else if (e === 'netto') vibra([20, 30, 50]); else if (e === 'presto' || e === 'sfinito') vibra([200]); else if (e === 'via') vibra(60);
      if (e === 'arrivo' && !prova) { prossimo = 0; vibra([60, 40, 60, 40, 200]); }
    }
  }
  const corre = () => f && v && !v.pausa && (prova ? v.fase === 'sfida_via' : v.fase === 'sfida');
  const tocca = (b, fai) => b.addEventListener('pointerdown', e => { if (e.button) return; e.preventDefault(); b.classList.add('giu'); setTimeout(() => b.classList.remove('giu'), 80); if (corre() && (prova || f.arrivo == null)) { fai(adesso()); leggi(); } });
  tocca(bGaloppa, t => f.galoppa(t)); tocca(bSalta, t => { if (f.salta(t)) vibra(12); }); tocca(bCarota, t => { if (f.daiCarota(t)) { vibra([30, 20, 30]); parla(['Via col vento!', 'oro']); } });
  for (const n of ['touchstart', 'contextmenu']) comandi.addEventListener(n, e => e.preventDefault(), { passive: false });

  // Dove sta il cavallo, ogni 350 ms. Un messaggio perso non fa danni: il prossimo dice di piu'. L'arrivo si ripete finche' il server non risponde.
  async function spedisci() {
    if (spedendo || !f || prova || consegnato || chiusa === gara) return; spedendo = true; const g = gara, q = f, arrivo = q.arrivo;
    const segni = (q.corre ? 1 : 0) + (q.sfinito > q.t ? 2 : 0) + (q.carota ? 4 : 0) + (q.fermo > q.t && q.fermo > 0 ? 8 : 0), due = n => Math.round(n * 100) / 100;
    try {
      const r = await chiama('corri', { p_token: ctx.app.token, p_giro: g, p_gara: [Math.round(q.t * 1000), due(Math.min(q.x, q.lunga)), due(q.v), due(q.saltoX), due(q.colpoX), segni, arrivo == null ? null : Math.round(arrivo * 1000)] }, { attesa: 2500 });
      if (gara === g) { if (r.ok) { if (arrivo != null) consegnato = true; } else if (r.errore === 'token') ctx.tokenPerso(); else if (r.errore === 'fase' && !v?.pausa) chiusa = g; }
    } catch { if (f?.arrivo != null) prossimo = 0; } finally { spedendo = false; }
  }
  function classifica() {
    const g = C().gare || {}, t = C().tempi || {}, io = v.io, tutti = v.partita.cerchio || [], ora = f ? f.t : 0;
    if (t[io] != null) return 1 + tutti.filter(id => id !== io && t[id] != null && t[id] < t[io]).length;
    // gli altri arrivano in ritardo di qualche decimo: si portano avanti alla loro velocita'
    return 1 + tutti.filter(id => id !== io && (t[id] != null || (g[id] && g[id][1] + g[id][2] * Math.min(1.5, Math.max(0, ora - g[id][0] / 1000)) > f.x))).length;
  }

  return {
    el,
    aggiorna(nuovaVista) {
      v = nuovaVista; const me = giocatoreIo(v), i = Math.max(0, (v.partita.cerchio || []).indexOf(v.io)), nk = `${v.fase}.${v.partita.n}.${v.fase_inizio}.${dati().seme ?? ''}`, cambiata = nk !== k; k = nk;
      const cc = `${me.id}.${me.foto_ver}.${i}`; if (chiCavallo !== cc) { chiCavallo = cc; cavallo?.distruggi(); cavallo = creaCavallo(me, i, { foto: fotoDi }); scena.insertBefore(cavallo.el, grande); }
      if (v.fase === 'sfida' && f && !prova && f.t > 0 && f.arrivo == null) testo(posto, ordinale(classifica()));
      if (!cambiata) return;
      misura(); el.dataset.fase = v.fase; cavallo.umore('normale'); testo(grande, ''); lezione.hidden = true;
      if (v.fase === 'sfida_via') { prova = true; nuova(7, 4000); testo(posto, 'Prova!'); lezione.hidden = false; vibra([40, 60, 40]); }
      else if (v.fase === 'sfida') {
        prova = false; const q = chiave();
        if (gara !== q || !f) { gara = q; const m = C().gare?.[v.io]; nuova(dati().seme, dati().lunga, m ? { x: m[1], t: m[0] / 1000, carota: !!(m[5] & 4) } : { t: -dati().da / 1000 }); consegnato = C().tempi?.[v.io] != null; if (consegnato) { f.x = f.lunga; f.arrivo = C().tempi[v.io] / 1000; } chiusa = ''; }
        testo(posto, '');
      } else if (v.fase === 'sfida_podio') {
        const o = C().ordine || [], n = o.indexOf(v.io) + 1, t = C().tempi?.[v.io]; prova = false; testo(posto, n ? ordinale(n) : ''); testo(detto, ''); testo(grande, n ? `${ordinale(n)}${n === 1 ? '!' : ''}` : ''); grande.className = 'cor-grande su fermo';
        lezione.hidden = false; testo(lezione, t != null ? tempo(t) : 'Non sei arrivato al traguardo'); cavallo.umore(n === 1 ? 'felice' : 'triste'); vibra(n === 1 ? [60, 40, 60, 40, 200] : 60);
      }
    },
    battito() {
      if (!v || !f || !cavallo) return; const t = adesso();
      if (v.pausa) return;
      if (corre()) { f.avanza(t); if (prova) { if (f.carota && !f.corre) f.carota = false; testo(lezione, LEZIONI[Math.floor(Math.max(0, t) / 4) % LEZIONI.length]); } leggi(); if (!prova && performance.now() > prossimo && t > -1) { prossimo = performance.now() + 350; spedisci(); } }
      else if (v.fase === 'sfida_podio' && f.v > 0) f.avanza(f.t + 1 / 60);
      const K = metro, px = f.x * K, qui = larga * QUI, alza = f.alza, imp = f.fermo > f.t && f.fermo > 0;
      if (v.fase === 'sfida' && !prova) {
        const m = -t, c = m > 3 ? '' : m > 0 ? String(Math.ceil(m)) : t < .9 ? 'VIA!' : f.arrivo != null ? 'ARRIVATO!' : '';
        if (c !== conto) { conto = c; testo(grande, c); grande.className = `cor-grande ${c === 'VIA!' ? 'verde' : ''} ${c ? 'su' : ''}`; if (c && m > 0) vibra(15); }
        el.classList.toggle('pronti', t < 0); el.classList.toggle('arrivato', f.arrivo != null);
        if (f.arrivo != null && !finito) { finito = true; cavallo.umore('felice'); testo(posto, ordinale(classifica())); lezione.hidden = false; testo(lezione, `${tempo(f.arrivo * 1000)} · guarda la TV`); }
      } else { el.classList.remove('pronti', 'arrivato'); }
      colline.style.transform = `translate3d(${(-(px * .12) % 600).toFixed(1)}px,0,0)`; siepe.style.transform = `translate3d(${(-(px * .8) % 120).toFixed(1)}px,0,0)`; terra.style.transform = `translate3d(${(-px % 240).toFixed(1)}px,0,0)`;
      for (const { x, e } of nodi) { const s = qui + (x - f.x) * K, su = s > -140 && s < larga + 140; if (e.hidden === su) e.hidden = !su; if (su) e.style.transform = `translate3d(${s.toFixed(1)}px,0,0)`; }
      // la striscia verde: staccando da li' il salto e' perfetto, a qualunque velocita'
      const o = f.ostacoli[f.prossimo], d = f.v * SALTO, sx = o && f.v > 4 && !f.inAria ? qui + (o.x - d * .65 - f.x) * K : -999, sl = d * .3 * K;
      const vede = sx > -sl && sx < larga; striscia.hidden = !vede; if (vede) { striscia.style.width = `${sl.toFixed(1)}px`; striscia.style.transform = `translate3d(${sx.toFixed(1)}px,0,0)`; }
      bSalta.classList.toggle('ora', !!vede && sx <= qui && sx + sl >= qui);
      cavallo.el.style.transform = `translate3d(${qui.toFixed(1)}px,0,0)`; cavallo.muovi(Math.min(1.2, f.v / VMAX), alza, f.inAria ? -Math.cos(Math.PI * Math.min(1, (f.t - f.salto) / SALTO)) : 0, imp); cavallo.classe('scatta', f.corre); cavallo.classe('urtato', f.inciampo > f.t);
      pieno.style.transform = `scaleX(${f.fiato.toFixed(3)})`; fiato.classList.toggle('poco', f.fiato < .25); fiato.classList.toggle('zero', f.sfinito > f.t);
      bCarota.classList.toggle('usata', f.carota && !f.corre); bCarota.style.setProperty('--resta', f.corre ? Math.max(0, (f.carotaFine - f.t) / CAROTA).toFixed(2) : 0);
      meta.style.left = `${(100 * Math.min(1, prova ? 0 : f.x / f.lunga)).toFixed(1)}%`;
    },
    smonta() { viva = false; tela.disconnect(); cavallo?.distruggi(); },
  };
}
