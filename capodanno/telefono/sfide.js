// Le quattro sfide sul telefono: pochi tasti enormi. Le domande si vedono solo sulla TV; qui si misura il momento del tocco.
import { oraServer, chiama } from '../comune/api.js';
import { SFIDE, BANDIERE, MOTIVI, votoRitmo } from '../comune/sfide.js';
import { h, testo, vibra } from './util.js';
import { icona } from './icone.js';
import { giocatoreIo, posto } from './viste.js';

const svg = (vb, d) => { const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); s.setAttribute('viewBox', vb); s.setAttribute('aria-hidden', 'true'); s.innerHTML = d; return s; };
const TASTI = {
  bandiere: d => BANDIERE.slice(0, d?.colori || 2).map((b, i) => h('button', { 'data-v': i, 'aria-label': b.nome, style: `background:${b.col}` }, svg('-22 -22 44 44', `<path d="${b.d}" fill="#fff" stroke="#0b0f26" stroke-width="3" stroke-linejoin="round"/>`))),
  frecce: () => ['Su', 'Destra', 'Giù', 'Sinistra'].map((n, i) => h('button', { 'data-v': i, 'aria-label': n }, svg('-60 -60 120 120', `<path transform="rotate(${i * 90})" d="M0,-52 L46,0 H20 V50 H-20 V0 H-46 Z" fill="#ffc83d" stroke="#0b0f26" stroke-width="9" stroke-linejoin="round"/>`))),
  mestolo: () => [h('button', { 'data-v': 1 }, h('span', {}, 'TIENI'))],
  ritmo: () => [h('button', { 'data-v': 0 }, icona('grancassa'), 'Tamburo'), h('button', { 'data-v': 1 }, icona('piatto'), 'Piatto')],
};

export function vistaSfida(ctx) {
  const io = posto('io'), titolo = h('h1', { class: 'titolo' }), sotto = h('p', { class: 'sotto' }), comandi = h('div', { class: 'comandi' });
  const el = h('section', { class: 'sfida' }, titolo, sotto, h('div', { class: 'scena' }, h('div', { class: 'terrazza' }), io.el), comandi);
  let v = null, k = '', gioco = '', fatto = false, tocchi = [], dito = null, sceso = false, mandato = false, viva = true;
  const S = () => v?.partita?.sfida || {}, chiave = () => `${v.partita.n}.${S().giro}`, spento = si => comandi.classList.toggle('spenti', si);

  // Insiste finche' il server risponde o il giro e' passato.
  async function manda(valore, t, giro = chiave()) {
    for (let i = 0; i < 12 && viva; i++) {
      try { const r = await chiama('sfida', { p_token: ctx.app.token, p_giro: giro, p_valore: String(valore), p_t: String(Math.round(t)) }, { attesa: 2500 }); if (!r.ok && r.errore === 'token') ctx.tokenPerso(); return r.ok; } catch { await new Promise(ok => setTimeout(ok, 150)); }
      if (chiave() !== giro) return false;
    }
    return false;
  }
  function tasti() { comandi.className = 'comandi'; comandi.replaceChildren(...TASTI[gioco](S().dati)); }
  const mostra = (t, s = '') => { testo(titolo, t); testo(sotto, s); };
  function giuTesta(t) { if (sceso || dito == null) return; dito = null; sceso = true; comandi.firstChild?.classList.remove('giu'); comandi.classList.add('fatto'); manda(0, t); vibra([20, 30, 20]); mostra('Giù!', 'Ora si aspetta il mestolo'); io.o?.posa('triste'); }
  function suTesta(id, t) { if (sceso || dito != null) return; dito = id; comandi.firstChild?.classList.add('giu'); testo(comandi.firstChild.firstChild, 'LASCIA per scendere'); comandi.firstChild.style.fontSize = '34px'; manda(1, t); vibra(20); mostra('Testa fuori!'); io.o?.posa('esulta'); }

  comandi.addEventListener('pointerdown', e => {
    const b = e.target.closest('button'), ora = oraServer(); if (e.button || !b || !v || v.pausa) return; e.preventDefault();
    const val = +b.dataset.v, t = ora - v.fase_inizio, d = S().dati || {};
    b.classList.add('giu'); if (gioco !== 'mestolo') setTimeout(() => b.classList.remove('giu'), 110);
    if (gioco === 'mestolo') { if (v.fase === 'sfida') suTesta(e.pointerId, t); else if (v.fase === 'sfida_via') { b._id = e.pointerId; } return; }
    if (v.fase === 'sfida_esito' && gioco === 'ritmo' && S().esito?.migliore === v.io && !d.finale) { if (mandato) return; mandato = true; manda(val, 0); vibra(30); comandi.classList.add('fatto'); b.classList.add('mio'); mostra(val ? 'Piatto!' : 'Tamburo!', 'Il tuo colpo si aggiunge'); return; }
    if (v.fase !== 'sfida') { vibra(6); return; }
    if (gioco === 'ritmo') { vibra(12); if (t > d.ripeti - 700) tocchi.push([t - d.ripeti, val]); return; }
    if (fatto || t < (d.da || 0)) return;
    fatto = true; comandi.classList.add('fatto'); b.classList.add('mio'); vibra(20); manda(val, t); mostra('Fatto!', 'Guarda la TV');
  });
  const su = e => { const b = comandi.firstChild; if (gioco !== 'mestolo') return; if (b && b._id === e.pointerId) { b._id = null; b.classList.remove('giu'); } if (dito != null && e.pointerId === dito) giuTesta(oraServer() - v.fase_inizio); };
  addEventListener('pointerup', su); addEventListener('pointercancel', su);
  for (const n of ['touchstart', 'contextmenu']) comandi.addEventListener(n, e => e.preventDefault(), { passive: false });

  return {
    el,
    aggiorna(nuova) {
      v = nuova; const me = giocatoreIo(v), nk = `${v.fase}.${v.partita.n}.${S().giro}.${v.fase_inizio}`, cambiata = nk !== k; k = nk;
      const o = io.metti(me, { cuori: null, contaShot: false, colpi: null, kill: null, scudo: false, nome: false, online: true }); if (!cambiata) return;
      gioco = v.partita.gioco; el.className = `sfida g-${gioco}`; o.aggiorna({ umore: 'normale' }); const q = SFIDE[gioco], mia = v.partita.mia_scelta, e = S().esito;
      if (v.fase === 'sfida_via') {
        const premuto = comandi.firstChild?._id; o.posa('fermo'); tasti(); spento(true); if (premuto != null && gioco === 'mestolo') comandi.firstChild._id = premuto;
        if (S().giro === 1) mostra(q.nome, q.regola); else mostra(v.partita.cerchio.length === 2 && gioco !== 'ritmo' ? 'Siete in due!' : 'Pronti…'); if (oraServer() - v.fase_inizio < 1200) vibra([40, 60, 40]);
      } else if (v.fase === 'sfida') {
        const premuto = comandi.firstChild?._id; tasti(); tocchi = []; mandato = false; fatto = !!mia; sceso = gioco === 'mestolo' && mia?.v === 0; dito = null; o.posa('fermo');
        if (gioco === 'ritmo') { if (mia) mandato = true; mostra('Ascolta', S().dati.finale ? 'Gran finale!' : ''); }
        else if (gioco === 'mestolo') { if (sceso) { comandi.classList.add('fatto'); mostra('Giù!'); } else { mostra('Tieni premuto!'); if (premuto != null) suTesta(premuto, oraServer() - v.fase_inizio); else if (mia?.v === 1) giuRicarica(); } }
        else if (fatto) { comandi.classList.add('fatto'); mostra('Fatto!', 'Guarda la TV'); } else mostra('Guarda la TV', gioco === 'frecce' ? 'Quale direzione manca?' : 'Aspetta la bandierina alzata');
      } else {
        dito = null; const motivo = e?.motivi?.[v.io], fuori = e?.fuori?.includes(v.io); comandi.className = 'comandi spenti'; comandi.firstChild?.classList.remove('giu');
        if (gioco === 'ritmo') {
          const s = e?.scelte?.[v.io], primo = e?.migliore === v.io, finale = S().dati.finale, perc = x => x != null ? `${Math.round(x / 100)}%` : '…', media = e?.medie?.[v.io], nome = v.giocatori.find(g => g.id === e?.migliore)?.nick || '…';
          if (finale) mostra(perc(media ?? s?.v), primo ? 'La media migliore!' : `La tua media. Vince ${nome}`);
          else mostra(perc(s?.v), primo ? 'Sei il migliore: aggiungi un colpo!' : `Il migliore: ${nome}`);
          o.posa(primo ? 'esulta' : 'fermo').aggiorna({ umore: primo ? 'felice' : 'normale' }); mandato = false; if (primo && !S().dati.finale) { tasti(); spento(false); vibra([60, 40, 120]); }
        } else { mostra(fuori ? 'Sei fuori!' : e?.fuori?.length ? 'Salvo!' : 'Tutti salvi!', fuori ? MOTIVI[motivo] || '' : ''); o.posa(fuori ? 'triste' : 'esulta').aggiorna({ umore: fuori ? 'triste' : 'felice' }); vibra(fuori ? [300] : [40, 40, 40]); }
      }
    },
    battito(ora) {
      if (!v || v.fase !== 'sfida' || v.pausa || gioco !== 'ritmo') return; const d = S().dati, t = ora - v.fase_inizio, fine = d.ripeti + d.note.at(-1)[0] * d.passo + 750;
      if (!mandato && t > d.ripeti - 700 && t < fine) { if (titolo.textContent !== 'Tocca a te!') { mostra('Tocca a te!'); } }
      if (!mandato && t >= fine) { mandato = true; manda(votoRitmo(d.note, d.passo, tocchi), tocchi.length); mostra('Fatto!', 'Guarda la TV'); comandi.classList.add('spenti'); }
    },
    smonta() { viva = false; removeEventListener('pointerup', su); removeEventListener('pointercancel', su); io.via(); },
  };
  // pagina ricaricata con la testa fuori: il dito non c'e' piu', quindi si scende
  function giuRicarica() { dito = -1; giuTesta(oraServer() - v.fase_inizio); }
}
