// Tiro alla fune sul telefono: un tamburo solo. I colpi si vedono e si sentono sulla TV; qui si misura quanto si va a tempo.
import { oraServer, chiama, memoria } from '../comune/api.js';
import { contapunti, impacca, moltiplica } from '../comune/contapunti.js';
import { h, testo, vibra } from './util.js';
import { icona } from './icone.js';
import { giocatoreIo, posto, guardaTv } from './viste.js';

export const NOMI = { a: 'Pandoro', b: 'Panettone' };

export function vistaFune(ctx) {
  const io = posto('io'), nome = h('b', {}), dolce = h('span', { class: 'dolce' }), punti = h('div', { class: 'pillole' });
  const bandiera = h('header', { class: 'squadra' }, dolce, nome, punti);
  const nodo = h('i'), barra = h('div', { class: 'fune-barra' }, nodo), voto = h('b', { class: 'voto' }), serie = h('b', { class: 'serie' }), titolo = h('h1', { class: 'titolo' });
  const pelle = h('div', { class: 'cassa' }, icona('grancassa')), area = h('div', { class: 'batti', role: 'button', 'aria-label': 'Tamburo' }, voto, serie, pelle, guardaTv());
  const el = h('section', { class: 'fune' }, bandiera, barra, h('div', { class: 'scena' }, h('div', { class: 'terrazza' }), io.el, titolo), area);
  let v = null, k = '', gara = null, lato = null, spedendo = false, mandato = -1, prossimo = 0, chiusa = '', dito = null, anello = 0;
  const chiave = () => `${v.partita.n}.${v.partita.fune.manche}.${v.partita.fune.seme}`;

  // I totali partono ogni 600 ms: se un messaggio si perde, il prossimo dice le stesse cose e di piu'.
  async function spedisci() {
    const g = gara; if (spedendo || !g || g.c.tocchi === mandato || chiusa === g.k) return;
    spedendo = true; const n = g.c.tocchi;
    try {
      const r = await chiama('tira', { p_token: ctx.app.token, p_manche: g.k, p_punti: g.c.punti.toFixed(2), p_tocchi: String(n), p_scivoli: String(impacca(g.c)) }, { attesa: 2500 });
      if (gara === g) { if (r.ok) mandato = n; else if (r.errore === 'token') ctx.tokenPerso(); else if (r.errore === 'fase' && !v?.pausa) chiusa = g.k; }
    } catch { /* si riprova al prossimo giro */ } finally { spedendo = false; }
  }
  function mostraSerie() { const m = gara ? moltiplica(gara.c.serie) : 1; testo(serie, m > 1 ? `×${String(m).replace('.', ',')}` : ''); serie.classList.toggle('piena', m >= 1.5); }
  // Dito tenuto giu': il bordo del tamburo si riempie fino alla fine della nota.
  function tieni(ms) {
    const g = gara, t0 = performance.now(); area.classList.add('tenuta');
    const giro = () => {
      if (gara !== g || !g.c.tenuta || v?.fase !== 'fune') { molla(); return; }
      pelle.style.setProperty('--pieno', Math.min(1, (performance.now() - t0) / Math.max(1, ms)).toFixed(3));
      const r = g.c.avanza(oraServer() - v.fase_inizio); if (r) { molla(); esito(r); return; }
      anello = requestAnimationFrame(giro);
    };
    cancelAnimationFrame(anello); giro();
  }
  function molla() { cancelAnimationFrame(anello); dito = null; area.classList.remove('tenuta'); pelle.style.removeProperty('--pieno'); }
  function esito(r) {
    mostraVoto(r); mostraSerie();
    if (r.scivolo) { vibra([140, 40, 140]); io.o?.anima('colpito'); } else vibra(r.oro ? [30, 30, 90] : r.finita ? [20, 30, 40] : r.ok ? 14 : [6, 30, 6]);
    if (r.oro) { io.o?.anima('esulta', v.partita.squadre?.a?.includes(v.io) ? 'tira-dx' : 'tira-sx'); prossimo = 0; }
  }
  function mostraVoto(r) {
    testo(voto, r.voto); voto.className = `voto ${r.classe}`;
    voto.getAnimations?.().forEach(a => a.cancel());
    voto.animate?.([{ transform: 'scale(.6)', opacity: 1 }, { transform: 'scale(1.12)', opacity: 1, offset: .25 }, { transform: 'scale(1)', opacity: 1, offset: .7 }, { transform: 'scale(1)', opacity: 0 }], { duration: 620, fill: 'forwards' });
  }
  area.addEventListener('pointerdown', e => {
    const ora = oraServer(); if (e.button || !v || v.pausa) return; e.preventDefault();
    pelle.getAnimations?.().forEach(a => a.cancel()); pelle.animate?.([{ transform: 'scale(.9)' }, { transform: 'none' }], { duration: 150, easing: 'ease-out' });
    if (v.fase !== 'fune' || !gara || (v.fase_fine && ora > v.fase_fine)) { vibra(8); return; }
    const r = gara.c.tocca(ora - v.fase_inizio); if (!r) return;
    esito(r); if (r.tieni) { dito = e.pointerId; tieni(r.tieni); }
  });
  const su = e => { if (dito == null || e.pointerId !== dito || !gara) return; const r = v?.fase === 'fune' ? gara.c.lascia(oraServer() - v.fase_inizio) : null; molla(); if (r) esito(r); };
  addEventListener('pointerup', su); addEventListener('pointercancel', su);
  for (const n of ['touchstart', 'contextmenu']) area.addEventListener(n, e => e.preventDefault(), { passive: false });   // niente menu della pressione lunga
  function segna(vince) { punti.replaceChildren(...['a', 'b'].map(l => h('span', { class: `p-${l}${vince === l ? ' ora' : ''}` }, String(v.partita.fune?.vinte?.[l] ?? 0)))); }

  return {
    el,
    aggiorna(nuova) {
      v = nuova; const p = v.partita, f = p.fune || {}, me = giocatoreIo(v), nk = `${v.fase}.${p.n}.${f.manche}.${v.fase_inizio}`, cambiata = nk !== k; k = nk;
      lato = p.squadre?.a?.includes(v.io) ? 'a' : 'b';
      const segreta = v.fase === 'squadre' && oraServer() < v.fase_inizio + 3900;     // prima lo dice la TV
      el.dataset.squadra = segreta ? '' : lato; el.dataset.fase = v.fase;
      testo(nome, segreta ? '' : NOMI[lato]); if (dolce.dataset.l !== lato) { dolce.dataset.l = lato; dolce.replaceChildren(icona(lato === 'a' ? 'pandoro' : 'panettone')); }
      bandiera.classList.toggle('segreta', segreta);
      const verso = lato === 'a' ? -1 : 1;     // la mia squadra tira sempre verso il basso della barra: verde = stiamo vincendo
      const mia = (f.pos || 0) * -verso; nodo.style.left = `${50 + mia * 46}%`; barra.classList.toggle('bene', mia > .05); barra.classList.toggle('male', mia < -.05);
      const o = io.metti(me, { cuori: null, contaShot: false, colpi: null, kill: null, scudo: false, nome: false, online: true });
      if (!cambiata) return;
      segna(v.fase === 'fune_esito' ? f.vince : null); o.aggiorna({ umore: 'normale' });
      if (v.fase === 'fune') {
        const q = chiave();
        if (gara?.k !== q) { const m = p.mio_tiro || {}; mandato = m.t || 0; gara = { k: q, c: contapunti(f.brano, f.seme, { p: +m.p || 0, t: +m.t || 0, s: +m.s || 0, ritardo: gara?.c.ritardo ?? +(memoria.leggi('ritardo') || 90) }) }; mostraSerie(); }
        o.posa(verso < 0 ? 'tira-dx' : 'tira-sx'); testo(titolo, ''); return;
      }
      if (gara) memoria.scrivi('ritardo', String(gara.c.ritardo));
      if (v.fase === 'squadre') { o.posa('fermo'); testo(titolo, segreta ? 'Si fanno le squadre' : `Sei un ${NOMI[lato]}!`); }
      else if (v.fase === 'fune_via') { gara = null; o.posa(verso < 0 ? 'tira-dx' : 'tira-sx'); testo(titolo, 'Pronti…'); if (oraServer() - v.fase_inizio < 1500) vibra([40, 60, 40]); }
      else if (v.fase === 'fune_esito') {
        const vinto = f.vince === lato; o.posa(vinto ? 'esulta' : 'triste').aggiorna({ umore: vinto ? 'felice' : 'triste' });
        testo(titolo, vinto ? 'Dentro loro!' : 'In pentola!'); vibra(vinto ? [60, 40, 60, 40, 160] : [300]);
      }
    },
    battito(ora) {
      if (!v) return;
      if (v.fase === 'squadre' && !v.pausa && bandiera.classList.contains('segreta') && ora >= v.fase_inizio + (lato === 'a' ? 3900 : 4350)) {
        bandiera.classList.remove('segreta'); el.dataset.squadra = lato; testo(nome, NOMI[lato]); testo(titolo, `Sei un ${NOMI[lato]}!`); vibra([60, 40, 120]); io.o?.anima('esulta');
      }
      if (v.fase === 'fune' && gara && !v.pausa) { const r = gara.c.avanza(ora - v.fase_inizio); if (r) { molla(); esito(r); } else mostraSerie(); }
      if (v.fase === 'fune' && ora > prossimo) { prossimo = ora + 600; spedisci(); }
    },
    smonta() { molla(); removeEventListener('pointerup', su); removeEventListener('pointercancel', su); if (gara) memoria.scrivi('ritardo', String(gara.c.ritardo)); io.via(); },
  };
}
