// Il capolavoro sul telefono: uno sceglie cosa disegnare, tutti disegnano, poi si vota (mai il proprio).
import { oraServer, chiama } from '../comune/api.js';
import { SFIDE } from '../comune/sfide.js';
import { disegnoDi } from '../comune/disegni.js';
import { h, testo, vibra } from './util.js';
import { icona } from './icone.js';
import { creaFoglio } from './foglio.js';

const voti = n => (n === 1 ? '1 voto' : `${n} voti`);
const cassetto = { leggi() { try { return JSON.parse(sessionStorage.getItem('capodanno.disegno')) || {}; } catch { return {}; } }, scrivi(x) { try { sessionStorage.setItem('capodanno.disegno', JSON.stringify(x)); } catch { /* pieno o vietato */ } } };

export function vistaDisegno(ctx) {
  const alto = h('p', { class: 'dis-alto' }), resta = h('b', { class: 'dis-resta' }), testa = h('header', { class: 'dis-testa' }, alto, resta), corpo = h('div', { class: 'dis-corpo' }), el = h('section', { class: 'disegno' }, testa, corpo);
  let v = null, k = '', viva = true, sporco = false, giroMio = '', spedendo = null, prossimo = 0, chiuso = false, consegnato = false, scelto = null, votato = null, battuta = null, tSalva = 0;
  const S = () => v?.partita?.sfida || {}, D = () => v?.partita?.disegno || {}, chiave = () => `${v.partita.n}.${S().giro}`, nick = id => v.giocatori.find(g => g.id === id)?.nick || '';
  const foglio = creaFoglio({ cambiato: () => { sporco = true; clearTimeout(tSalva); tSalva = setTimeout(salva, 350); } });
  function salva() { if (!foglio.occupato() && sporco) cassetto.scrivi({ giro: giroMio, u: foglio.immagine() }); }      // se la pagina si ricarica il disegno resta
  const bFinito = h('button', { class: 'tasto verde largo dis-finito', onclick: () => finito(!consegnato) }, 'Finito!'), lavagna = h('div', { class: 'dis-lavagna' }, h('div', { class: 'dis-posto' }, foglio.carta), foglio.attrezzi, bFinito);

  const disegna = (cosa, dato, giro = chiave(), attesa = 9000) => chiama('disegna', { p_token: ctx.app.token, p_giro: giro, p_cosa: cosa, p_dato: dato }, { attesa });
  // Il disegno parte da solo ogni tanto e alla fine: se il telefono si spegne resta l'ultima copia arrivata.
  async function spedisci(insisti = false) {
    while (spedendo) await spedendo; if (!sporco || !viva) return true; const giro = chiave();
    const fa = (async () => {
      for (let i = 0; i < (insisti ? 8 : 1); i++) {
        sporco = false; const u = foglio.immagine(); cassetto.scrivi({ giro, u });
        try { const r = await disegna('disegno', u, giro); if (r.ok) return true; if (r.errore === 'token') ctx.tokenPerso(); if (r.errore === 'fase' || r.errore === 'token') return false; } catch { /* rete */ }
        sporco = true; if (giro !== chiave()) return false; await new Promise(s => setTimeout(s, 250));
      } return false;
    })(); spedendo = fa; const r = await fa; spedendo = null; return r;
  }
  async function finito(si) {
    if (bFinito.disabled || chiuso || v.fase !== 'sfida') return; if (si && !foglio.toccato && !cassetto.leggi().u) return ctx.toast('Disegna qualcosa!');
    bFinito.disabled = true; if (si) { foglio.apri(false); if (!foglio.toccato) sporco = true; await spedisci(true); }
    try { const r = await disegna(si ? 'finito' : 'riapri', null); if (r.ok) { consegnato = si; vibra(si ? [30, 30, 60] : 20); } else if (r.errore !== 'fase') ctx.toast(r.messaggio); } catch { ctx.toast('Rete assente, riprova'); }
    bFinito.disabled = false; segnaFinito();
  }
  const segnaFinito = () => { testo(bFinito, consegnato ? 'Continua a disegnare' : 'Finito!'); bFinito.classList.toggle('verde', !consegnato); foglio.apri(!consegnato && !chiuso); el.classList.toggle('consegnato', consegnato); };

  function vTema() {
    battuta = null; if (D().sceglie !== v.io) { corpo.replaceChildren(h('div', { class: 'dis-centro' }, icona('disegno'), h('h1', { class: 'titolo' }, `Sceglie ${nick(D().sceglie)}`), h('p', {}, 'Scalda la matita'))); return; }
    const idee = v.partita.idee || [{ g: '', t: '' }]; let i = 0, mandata = false; vibra([60, 40, 60, 40, 120]);
    const gruppo = h('p', { class: 'dis-gruppo' }), campo = h('input', { class: 'campo', maxlength: 60, autocomplete: 'off', enterkeyhint: 'send', 'aria-label': 'Cosa si disegna' }), mostra = () => { campo.value = ''; campo.placeholder = idee[i].t; testo(gruppo, idee[i].g); };
    const giro = chiave(), manda = async () => {
      if (mandata) return; mandata = true; campo.blur(); via.disabled = true; const t = campo.value.trim() || idee[i].t;
      for (let q = 0; q < 6; q++) { try { const r = await disegna('tema', t, giro, 3000); if (!r.ok && r.errore === 'token') ctx.tokenPerso(); ctx.subito(); return; } catch { await new Promise(s => setTimeout(s, 250)); } } mandata = false; via.disabled = false;
    };
    const via = h('button', { class: 'tasto verde largo', onclick: manda }, 'Si disegna questo!'), altra = h('button', { class: 'tasto piano largo', onclick: () => { i = (i + 1) % idee.length; mostra(); } }, icona('dado'), h('span', {}, 'Altra idea'));
    campo.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); manda(); } }); mostra();
    corpo.replaceChildren(h('div', { class: 'dis-centro' }, h('h1', { class: 'titolo' }, 'Cosa si disegna?'), gruppo, campo, idee.length > 1 ? altra : null, via)); battuta = manca => { if (manca < 350) manda(); };   // a tempo scaduto vale quello che c'e' scritto
  }
  function vDisegna() {
    const q = chiave();
    if (giroMio !== q) { giroMio = q; chiuso = consegnato = sporco = false; foglio.pulisci(); const c = cassetto.leggi(); if (c.giro === q && c.u) { foglio.carica(c.u); setTimeout(() => { sporco = true; }, 500); } else cassetto.scrivi({}); vibra([60, 40, 60]); }
    consegnato = !!v.partita.mia_scelta; prossimo = performance.now() + 6000; segnaFinito(); corpo.replaceChildren(lavagna);
    battuta = manca => { if (manca <= 0 && !chiuso) { chiuso = true; foglio.apri(false); spedisci(true); vibra(150); } else if (!chiuso && sporco && !foglio.occupato() && performance.now() > prossimo) { prossimo = performance.now() + 9000; spedisci(); } };
  }
  function vVoto() {
    battuta = null; scelto = null; const giro = chiave(), mio = v.partita.mio_numero, n = D().quanti, griglia = h('div', { class: `dis-griglia scorri ${n > 6 ? 'tre' : ''}` }), bVota = h('button', { class: 'tasto verde largo' }, 'Scegline uno'); votato = v.partita.mia_scelta?.v ?? null; vibra([40, 60, 40]);
    const segna = () => { [...griglia.children].forEach(b => { b.classList.toggle('scelto', +b.dataset.n === (votato ?? scelto)); }); el.classList.toggle('votato', votato != null); bVota.disabled = votato != null || scelto == null; testo(bVota, votato != null ? 'Votato!' : scelto == null ? 'Scegline uno' : `Vota il ${scelto + 1}`); };
    for (let i = 0; i < n; i++) {
      const img = h('img', { alt: '' }), b = h('button', { class: 'dis-quadro', 'data-n': i, disabled: i === mio }, img, h('b', {}, i === mio ? 'Il tuo' : String(i + 1))); img.hidden = true; disegnoDi(giro, i).then(u => { if (u) { img.src = u; img.hidden = false; } });
      b.addEventListener('click', () => { if (votato != null) return; scelto = i; vibra(15); segna(); }); griglia.append(b);
    }
    bVota.addEventListener('click', async () => {
      if (scelto == null || votato != null) return; const x = scelto; votato = x; segna(); vibra(40);
      for (let i = 0; i < 12 && viva; i++) { try { const r = await chiama('sfida', { p_token: ctx.app.token, p_giro: giro, p_valore: String(x), p_t: '0' }, { attesa: 2500 }); if (!r.ok) { if (r.errore === 'token') ctx.tokenPerso(); else ctx.toast(r.messaggio); } return; } catch { await new Promise(s => setTimeout(s, 200)); } if (chiave() !== giro || v.fase !== 'sfida_voto') return; }
    });
    segna(); corpo.replaceChildren(griglia, bVota);
  }
  function vEsito() {
    battuta = null; const e = S().esito || {}, io = v.io, n = e.voti?.[io], quadro = h('div', { class: 'dis-mio' }), i = (e.mostra || []).indexOf(io); if (i >= 0) disegnoDi(chiave(), i).then(u => { if (u) quadro.append(h('img', { src: u, alt: '' })); });
    corpo.replaceChildren(h('div', { class: 'dis-centro' }, i >= 0 ? quadro : icona('disegno'), h('h1', { class: `titolo ${e.vince === io ? 'oro' : ''}` }, n == null ? 'Guarda la TV' : voti(n)), h('p', {}, e.vince === io ? 'Il più votato!' : e.deriso === io ? 'Ah ah ah! Guarda la TV' : 'Guarda la TV'))); vibra(e.vince === io ? [40, 40, 40, 40, 160] : e.deriso === io ? [250, 80, 250] : 30);
  }
  function vPodio() { battuta = null; const o = D().ordine || [], i = o.indexOf(v.io); corpo.replaceChildren(h('div', { class: 'dis-centro' }, icona(i === 0 ? 'corona' : 'disegno'), h('h1', { class: 'titolo' }, i < 0 ? 'Guarda la TV' : `${i + 1}°`), i < 0 ? null : h('p', {}, `${voti(D().punti?.[v.io] || 0)} in tutto`))); }

  return {
    el,
    aggiorna(nuova) {
      v = nuova; const nk = `${v.fase}.${v.partita.n}.${S().giro}.${v.fase === 'sfida' ? '' : v.fase_inizio}`; if (nk === k) return; k = nk; el.dataset.fase = v.fase; el.classList.remove('votato', 'consegnato');
      testo(alto, v.fase === 'sfida' || v.fase === 'sfida_voto' ? D().tema : SFIDE.disegno.nome); testo(resta, ''); document.activeElement?.blur?.();
      if (v.fase === 'sfida_tema') vTema(); else if (v.fase === 'sfida') vDisegna(); else if (v.fase === 'sfida_voto') vVoto(); else if (v.fase === 'sfida_esito') vEsito(); else if (v.fase === 'sfida_podio') vPodio();
      else { battuta = null; corpo.replaceChildren(h('div', { class: 'dis-centro' }, icona('disegno'), h('h1', { class: 'titolo' }, 'Guarda la TV'))); vibra([40, 60, 40]); }
    },
    battito(ora) {
      if (!v || v.pausa || !['sfida_tema', 'sfida', 'sfida_voto'].includes(v.fase)) return; const manca = v.fase_fine - ora, s = Math.max(0, Math.ceil(manca / 1000));
      testo(resta, s); resta.classList.toggle('poco', s <= 10); battuta?.(manca);
    },
    smonta() { viva = false; clearTimeout(tSalva); },
  };
}
