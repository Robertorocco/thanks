// Pagina del telefono: sessione, ciclo di aggiornamento, scelta della schermata. Lo stato vive nel database.
import { chiama, avviaStato, oraServer, memoria, CODICE_FESTA } from '../comune/api.js';
import { VERSIONE } from '../comune/config.js';
import { sorveglia } from '../comune/versione.js';
import { h, faccia, tasto, tieni } from './util.js';
import { icona } from './icone.js';
import * as S from './viste.js';
import { vistaFune } from './fune.js';
import { vistaSfida } from './sfide.js';
import { vistaQuiz } from './quiz.js';
import { vistaCorsa } from './corsa.js';
import { vistaDisegno } from './disegno.js';
import { creaHost } from './host.js';

const radice = document.getElementById('app'), sopra = document.getElementById('sopra');

// Il token sta in memoria; se il browser non la concede si ripiega su window.name, che sopravvive alla ricarica.
const SEGNO = 'capodanno:';
const leggiToken = () => memoria.leggi('token') || (window.name.startsWith(SEGNO) ? window.name.slice(SEGNO.length) : null) || null;
function salvaToken(t) { memoria.scrivi('token', t); window.name = t ? SEGNO + t : ''; }

const app = { token: leggiToken(), vista: null, spiega: '', festaErrata: false, appenaBevuto: false, nuovo: null };
// Si arriva dalla creazione di un avatar: nella lista va per primo, e chi era gia' dentro con un altro puo' cambiare.
{ const u = new URL(location.href); app.nuovo = u.searchParams.get('nuovo'); if (app.nuovo) { u.searchParams.delete('nuovo'); try { history.replaceState(history.state, '', u); } catch { /* resta nell'indirizzo */ } } }
let proposto = false;
async function proponi(v) {
  if (proposto || !app.nuovo || v.io === app.nuovo || v.fase !== 'lobby') { if (v.io === app.nuovo) proposto = true; return; }
  proposto = true; const io = S.giocatoreIo(v);
  if (await conferma({ faccia: io, titolo: `Ora sei ${io.nick}`, si: 'Cambia avatar', no: 'Resto', legata: true })) ctx.esci();
}

// ---------------------------------------------------------------- avvisi
const striscia = h('div', { class: 'brindisi', role: 'status' }), rete = h('div', { class: 'rete' }, icona('senzarete'), 'Rete assente');
const riprendi = tasto('via', 'Riprendi', () => host.riprendi(), 'verde');
const pausa = h('div', { class: 'inpausa' }, icona('pausa'), h('b', {}, 'Pausa'), riprendi);
const versione = h('span', { class: 'versione' }, `v${VERSIONE}`);
striscia.hidden = rete.hidden = pausa.hidden = true;
let tToast = 0;
function toast(t) {
  if (!t) return;
  striscia.textContent = t;
  striscia.hidden = false;
  striscia.classList.remove('entra'); void striscia.offsetWidth; striscia.classList.add('entra');
  clearTimeout(tToast); tToast = setTimeout(() => { striscia.hidden = true; }, 2800);
}
const suRete = si => { rete.hidden = si; };

// Domanda a due tasti. `legata`: si chiude da sola (No) se la schermata sotto cambia.
const aperte = new Set();
function conferma({ faccia: g, umore = 'normale', titolo, dettaglio, si, no = 'No', nomeIcona, legata = false, pericolo = false, extra = null, campo = null }) {
  return new Promise(ok => {
    const chiudi = r => { if (!aperte.delete(voce)) return; velo.remove(); ok(r); };
    const velo = h('div', { class: 'velo', role: 'dialog', 'aria-modal': 'true' }, h('div', { class: 'foglio' },
      g && faccia(g, umore, 'grande'), !g && nomeIcona && h('div', { class: 'icona-grande' }, icona(nomeIcona)),
      h('h2', {}, titolo), dettaglio && h('p', {}, dettaglio), campo, extra,
      h('div', { class: 'coppia' }, no && tasto(null, no, () => chiudi(false), 'piano'), si && tasto(null, si, () => chiudi(campo ? campo.value.trim() : true), pericolo ? 'rosso' : 'verde'))));
    const voce = { chiudi, legata };
    aperte.add(voce);
    velo.addEventListener('click', e => { if (e.target === velo) chiudi(false); });
    sopra.append(velo);
  });
}

// ---------------------------------------------------------------- azioni
// Insiste due volte se la rete cade; mostra il messaggio del server. Restituisce la risposta, o null.
async function azione(nome, params, { zitta = false } = {}) {
  let r = null;
  for (let i = 0; i < 3 && !r; i++) {
    try { r = await chiama(nome, params); } catch { await new Promise(ok => setTimeout(ok, 400 * (i + 1))); }
  }
  if (!r) { toast('Rete assente, riprova'); return null; }
  if (!r.ok) {
    if (r.errore === 'token') tokenPerso();
    else if (r.errore === 'festa') festaSbagliata();
    else if (!zitta && r.errore !== 'occupato') toast(r.messaggio || 'Non si può adesso');
  }
  return r;
}

// ---------------------------------------------------------------- sessione
let ciclo = null, tokenCiclo;
function avvia() {
  if (ciclo && tokenCiclo === app.token) return;
  ciclo?.ferma(); ciclo = null;
  if (!CODICE_FESTA || app.festaErrata) return;
  // Senza avatar serve lo stato solo all'host, per i comandi.
  if (!app.token && !host.attivo()) return;
  const mio = tokenCiclo = app.token;
  ciclo = avviaStato({ token: mio, ogni: 700, suRete, suStato: v => { if (mio === app.token) ricevi(v); } });
}
function ricevi(v) {
  if (!v.ok) {
    if (v.errore === 'token') tokenPerso();
    else if (v.errore === 'festa') festaSbagliata();
    return;
  }
  if (app.token && !S.giocatoreIo(v)) return tokenPerso();
  app.vista = v;
  if (app.token) app.spiega = '';
  disegna();
  if (app.token) proponi(v);
}
function cambiaToken(t) {
  app.token = t; app.vista = null;
  avvia(); disegna();
}
function tokenPerso() {
  if (!app.token) return;
  const altro = leggiToken();
  if (altro && altro !== app.token) return cambiaToken(altro);   // un'altra scheda e' rientrata: si segue quella
  salvaToken(null);
  app.spiega = 'Il tuo avatar si è staccato. Rientra!';
  cambiaToken(null);
}
function festaSbagliata() {
  if (app.festaErrata) return;
  app.festaErrata = true; ciclo?.ferma(); ciclo = null; app.vista = null; disegna();
}
const ctx = {
  app, toast, conferma, azione, rete: suRete, tokenPerso, festaSbagliata,
  subito: () => ciclo?.subito(),
  entrato(t) { salvaToken(t); app.spiega = ''; cambiaToken(t); },
  async esci() {
    const t = app.token;
    salvaToken(null); app.spiega = ''; cambiaToken(null);
    try { await chiama('esci', { p_token: t }); } catch { /* dopo 15 s l'avatar si libera da solo */ }
  },
  avvia: () => avvia(), disegna: () => disegna(),
};
addEventListener('storage', e => {
  if (e.key !== 'capodanno.token' && e.key !== null) return;
  const t = memoria.leggi('token');
  if (t !== app.token) { if (!t) window.name = ''; app.spiega = ''; cambiaToken(t || null); }
});

// ---------------------------------------------------------------- quale schermata
const VISTE = {
  senza: S.vistaSenza, carico: S.vistaCarico, scegli: S.vistaScegli, lobby: S.vistaLobby, shot: S.vistaShot, gioco: S.vistaGioco,
  spettatore: S.vistaSpettatore, duello: S.vistaDuello, tifo: S.vistaTifo, finale: S.vistaFinale, premio: S.vistaPremio, fune: vistaFune, sfida: vistaSfida, quiz: vistaQuiz, corsa: vistaCorsa, disegno: vistaDisegno, riserva: S.vistaRiserva,
};
function quale() {
  if (!CODICE_FESTA || app.festaErrata) return 'senza';
  if (!app.token) return 'scegli';
  const v = app.vista;
  if (!v) return 'carico';
  const p = v.partita, io = S.giocatoreIo(v);
  if (v.fase === 'lobby' || !p) return io.deve_bere ? 'shot' : 'lobby';
  if (v.fase === 'premio' && p.vincitore === v.io) return 'premio';
  if (['vincitore', 'premio', 'premio_scena'].includes(v.fase)) return 'finale';
  if (v.fase === 'benvenuto' && p.cerchio?.includes(v.io)) return 'riserva';     // cuori e shot si spiegano sulla TV
  if (v.fase.startsWith('duello')) return [p.duello?.a, p.duello?.b].includes(v.io) ? 'duello' : io.deve_bere && !io.in_gioco ? 'shot' : 'tifo';
  const cerchio = v.fase === 'esito' ? p.esito?.cerchio_prima : v.fase === 'sfida_esito' ? p.sfida?.esito?.prima : p.cerchio;
  if (p.gioco === 'quiz' && v.fase.startsWith('sfida') && (cerchio?.includes(v.io) || (v.fase === 'sfida_voto' && !io.deve_bere))) return 'quiz';     // al voto anche chi guarda
  if (p.gioco === 'disegno' && v.fase.startsWith('sfida') && (cerchio?.includes(v.io) || (v.fase === 'sfida_voto' && !io.deve_bere))) return 'disegno';
  if (p.gioco === 'corsa' && v.fase.startsWith('sfida') && cerchio?.includes(v.io)) return 'corsa';
  if (cerchio?.includes(v.io)) return p.gioco === 'fune' ? 'fune' : v.fase.startsWith('sfida') ? 'sfida' : 'gioco';
  return io.deve_bere && !io.in_gioco ? 'shot' : 'spettatore';
}
let corrente = null;
function monta(nome) {
  if (corrente) { try { corrente.vista.smonta?.(); } catch (e) { console.error(e); } }
  for (const a of [...aperte]) if (a.legata) a.chiudi(false);
  const vista = (VISTE[nome] || S.vistaRiserva)(ctx);
  corrente = { nome, vista };
  radice.replaceChildren(vista.el);
  document.body.dataset.vista = nome;
  if (nome === 'scegli') striscia.hidden = true;
}
function disegna() {
  const v = app.vista;
  let nome;
  try {
    nome = quale();
    if (corrente?.nome !== nome) monta(nome);
    corrente.vista.aggiorna(v);
  } catch (e) {
    // Una schermata rotta non ferma la partita: si mostra "guarda la TV" e al prossimo stato si riprova da capo.
    console.error(nome, e);
    try { monta('riserva'); } catch (e2) { console.error(e2); }
  }
  pausa.hidden = !(v?.pausa && app.token); riprendi.hidden = !host.attivo();
  document.body.dataset.fase = v?.fase || '';
  document.body.classList.toggle('host', host.attivo());
  try { host.aggiorna(v); } catch (e) { console.error(e); }
}
(function batti() {
  try { corrente?.vista.battito?.(oraServer()); } catch (e) { console.error(e); }
  requestAnimationFrame(batti);
})();

// ---------------------------------------------------------------- host
const host = creaHost(ctx);
tieni(versione, 3000, async () => {
  const campo = h('input', { type: 'password', class: 'campo', autocomplete: 'off', autocapitalize: 'off', spellcheck: 'false', 'aria-label': 'Chiave' });
  setTimeout(() => campo.focus(), 50);
  const k = await conferma({ titolo: 'Chiave host', nomeIcona: 'corona', campo, si: 'Apri', no: 'Annulla' });
  if (k) host.prova(k);
});

// ---------------------------------------------------------------- telefono: schermo acceso, niente zoom, niente menu
let veglia = null;
async function schermoAcceso() {
  if (document.visibilityState !== 'visible' || (veglia && !veglia.released)) return;
  try { veglia = await navigator.wakeLock?.request('screen'); } catch { veglia = null; }
}
document.addEventListener('visibilitychange', schermoAcceso);
addEventListener('pageshow', e => { schermoAcceso(); if (e.persisted) ciclo?.subito(); });
document.addEventListener('pointerup', schermoAcceso);    // alcuni browser lo danno solo dopo un tocco
schermoAcceso();
for (const n of ['gesturestart', 'dblclick']) document.addEventListener(n, e => e.preventDefault(), { passive: false });
document.addEventListener('contextmenu', e => { if (!/INPUT|TEXTAREA/.test(e.target.tagName)) e.preventDefault(); });
addEventListener('unhandledrejection', e => console.error(e.reason));

// Android: al primo tocco spariscono le barre del browser, come in un'app. Una volta sola: chi ne esce non viene inseguito.
if (/Android/i.test(navigator.userAgent)) {
  const pieno = e => {
    if (!e.target.closest?.('button,.scena,.batti')) return;
    document.removeEventListener('click', pieno, true);
    if (!document.fullscreenElement) { try { document.documentElement.requestFullscreen?.({ navigationUI: 'hide' })?.catch(() => {}); } catch { /* browser dentro un'altra app */ } }
  };
  document.addEventListener('click', pieno, true);
}

sopra.append(pausa, versione, rete, striscia);
window.__partito = true;
avvia();
disegna();
host.inizia();
// versione nuova: ci si aggiorna da soli, ma mai durante una partita o con una domanda aperta. Il token resta, quindi si torna nel proprio posto
sorveglia(ricarica => { if (!aperte.size && !/INPUT|TEXTAREA/.test(document.activeElement?.tagName) && (!app.token || app.vista?.fase === 'lobby')) ricarica(); });
