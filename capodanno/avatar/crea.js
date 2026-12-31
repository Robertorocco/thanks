// Creazione dell'avatar: nome, sesso, tre foto ritagliate, salvataggio. Una bozza resta nel telefono finche' non e' salvata.
import { chiama, CODICE_FESTA, memoria } from '../comune/api.js';
import { creaAvatar } from '../comune/avatar.js';
import { caricaFoto, Ritaglio } from './foto.js';

const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const UMORI = ['normale', 'triste', 'felice'];
const TITOLI = { normale: 'Faccia normale', triste: 'Faccia triste', felice: 'Faccia felice' };
const app = $('#app');
// `chiave` diventa il segreto dell'avatar: se la risposta del server si perde, la ripetizione ritrova lo stesso avatar.
const chiaveNuova = () => crypto.randomUUID?.() ?? '10000000-1000-4000-8000-100000000000'.replace(/[018]/g, c => (c ^ crypto.getRandomValues(new Uint8Array(1))[0] & 15 >> c / 4).toString(16));
const vuota = () => ({ chiave: chiaveNuova(), id: null, nick: '', sesso: null, foto: {}, cambiate: {}, extra: false, perso: false });
let B = vuota();                 // cio' che si sta componendo
let schermo = 'avvio', umore = 'normale', daRiepilogo = false, salvando = false;
let nomiPresi = new Map();       // nick in minuscolo -> id

const json = k => { try { return JSON.parse(memoria.leggi(k)); } catch { return null; } };
const bozza = () => memoria.scrivi('bozza', JSON.stringify({ ...B, festa: CODICE_FESTA, schermo, umore }));

// ---------- scena ----------
const attore = creaAvatar({ id: 'anteprima', sesso: 'm', nome: true });
$('#attore').append(attore.el);
const provini = ['m', 'f'].map(s => { const a = creaAvatar({ id: 'anteprima', sesso: s }); $(`.sesso[data-sesso=${s}] i`).append(a.el); return a; });
for (let i = 0; i < 34; i++) {
  const s = document.createElement('i'), d = 1.5 + Math.random() * 3;
  s.style.cssText = `left:${Math.random() * 100}%;top:${Math.random() * 60}%;width:${d}px;height:${d}px;opacity:${.3 + Math.random() * .6}`;
  $('#cielo').append(s);
}
function coriandoli(si) {
  $$('#cielo b').forEach(b => b.remove());
  if (si) for (let i = 0; i < 26; i++) {
    const b = document.createElement('b');
    b.style.cssText = `left:${Math.random() * 100}%;background:${['#ffc83d', '#ef3e4a', '#4cc9f0', '#3ecf8e', '#8d5bff'][i % 5]};animation-delay:-${(Math.random() * 3.4).toFixed(2)}s;--dx:${Math.round(Math.random() * 90 - 45)}px`;
    $('#cielo').append(b);
  }
}
// l'avatar occupa lo spazio che il pannello lascia libero (cappello, salto e cuori compresi)
function dimensiona() {
  const p = $('#palco'), libero = p.clientHeight - parseFloat(getComputedStyle(p).paddingBottom);
  p.style.setProperty('--altezza', `${Math.max(90, Math.min(400, Math.floor(libero / (schermo === 'fine' ? 1.27 : 1.08))))}px`);
}
if (self.ResizeObserver) new ResizeObserver(dimensiona).observe($('#palco'));
addEventListener('resize', dimensiona);
function vesti() {
  attore.aggiorna({ nick: B.nick || ' ', sesso: B.sesso || 'm', foto: { ...B.foto } });
  $$('.sesso').forEach(b => b.setAttribute('aria-checked', String(b.dataset.sesso === B.sesso)));
}
function avviso(t) { const a = $('#avviso'); a.hidden = true; if (t) { a.textContent = t; void a.offsetWidth; a.hidden = false; navigator.vibrate?.(60); } }
function attesa(t) { $('#attesa').hidden = !t; $('#attesa span').textContent = t || ''; }

// ---------- schermate ----------
function vai(s, { spingi = true, umore: u } = {}) {
  if (u) umore = u;
  schermo = s; app.dataset.s = s; app.scrollTop = 0; avviso('');
  if (document.activeElement?.blur) document.activeElement.blur();
  const tappa = s === 'nome' ? 0 : s === 'riepilogo' ? 4 : 1 + UMORI.indexOf(umore);
  $$('#tappe li').forEach((l, i) => { l.className = i === tappa ? 'ora' : i < tappa || (i > 0 && i < 4 && B.foto[UMORI[i - 1]]) ? 'fatta' : ''; });
  $('#indietro').classList.toggle('via', s === 'fine' || s === 'codice' || (s === 'nome' && !B.id && !daRiepilogo));
  coriandoli(s === 'fine');
  vesti();
  const faccia = s === 'foto' || s === 'ritaglio' ? umore : 'normale';
  attore.aggiorna({ umore: faccia, nome: s !== 'ritaglio' && s !== 'codice', posa: s === 'fine' ? 'esulta' : faccia === 'triste' ? 'triste' : faccia === 'felice' ? 'esulta' : 'fermo' });
  if (s === 'nome') $('#nick').value = B.nick;
  if (s === 'foto') { $('#t-foto').textContent = TITOLI[umore]; $('#tieni').hidden = !B.foto[umore]; }
  if (s === 'riepilogo') $$('#facce [data-foto]').forEach(b => { b.firstElementChild.src = B.foto[b.dataset.foto] || ''; });
  dimensiona();
  if (s === 'ritaglio') ritaglio.misura(); else ritaglio.svuota();
  if (s !== 'fine' && s !== 'codice') bozza();
  // il tasto Indietro di Android torna alla schermata prima invece di chiudere la pagina
  try { history[spingi ? 'pushState' : 'replaceState']({ s, umore, daRiepilogo }, ''); } catch { /* browser interni */ }
}
addEventListener('popstate', e => {
  const p = e.state;
  if (!p || salvando || schermo === 'fine' || schermo === 'codice') return;
  daRiepilogo = !!p.daRiepilogo;
  vai(p.s === 'ritaglio' ? 'foto' : p.s === 'fine' ? 'riepilogo' : p.s, { spingi: false, umore: p.umore });
});
const primaMancante = () => UMORI.find(u => !B.foto[u]);
function prosegui() { const u = primaMancante(); daRiepilogo = false; u ? vai('foto', { umore: u }) : vai('riepilogo'); }
$('#indietro').onclick = () => {
  if (salvando) return;
  if (schermo === 'ritaglio') return vai('foto');
  if (daRiepilogo) { daRiepilogo = false; return vai('riepilogo'); }
  if (schermo === 'riepilogo') return B.id ? annullaModifica() : vai('foto', { umore: 'felice' });
  if (schermo === 'foto') { const i = UMORI.indexOf(umore); return i > 0 ? vai('foto', { umore: UMORI[i - 1] }) : vai('nome'); }
};

// --- nome e sesso ---
$('#nick').addEventListener('input', e => { B.nick = e.target.value.replace(/\s+/g, ' ').trimStart(); attore.aggiorna({ nick: B.nick || ' ' }); avviso(''); });
$('#nick').addEventListener('change', bozza);
$$('.sesso').forEach(b => { b.onclick = () => { B.sesso = b.dataset.sesso; vesti(); attore.anima('entra'); avviso(''); bozza(); }; });
$('#f-nome').onsubmit = e => {
  e.preventDefault();
  B.nick = B.nick.trim();
  if (!B.nick) { avviso('Scrivi il tuo nickname'); return $('#nick').focus(); }
  if (!B.sesso) return avviso('Scegli uomo o donna');
  const di = nomiPresi.get(B.nick.toLowerCase());
  if (di && di !== B.id && !B.perso) return avviso('Nickname già preso, scegline un altro');
  prosegui();
};

// --- foto ---
const ritaglio = new Ritaglio({ tela: $('#tela'), cornice: $('#cornice'), cursore: $('#cursore'), suCambio: url => { if (schermo === 'ritaglio') attore.aggiorna({ foto: { ...B.foto, [umore]: url } }); } });
$$('.file').forEach(i => i.addEventListener('change', async () => {
  const f = i.files?.[0]; if (!f) return;
  attesa('Apro la foto…'); avviso('');
  try {
    const img = await caricaFoto(f);
    vai('ritaglio'); ritaglio.apri(img);
  } catch (e) { avviso(e.messaggio || 'Questa foto non si apre. Provane un’altra.'); }
  finally { attesa(''); i.value = ''; }
}));
$('#tieni').onclick = () => { if (daRiepilogo) return prosegui(); const i = UMORI.indexOf(umore); i < 2 ? vai('foto', { umore: UMORI[i + 1] }) : prosegui(); };
$('#ruota').onclick = () => ritaglio.ruota();
$('#altra').onclick = () => vai('foto');
$('#ok-ritaglio').onclick = () => {
  if (schermo !== 'ritaglio' || !ritaglio.pronto) return;
  let url; try { url = ritaglio.esporta(); } catch { return avviso('Non riesco a ritagliare. Prova un’altra foto.'); }
  B.foto[umore] = url; B.cambiate[umore] = true;
  navigator.vibrate?.(25);
  prosegui();
};

// --- riepilogo e salvataggio ---
$$('#facce [data-foto]').forEach(b => { b.onclick = () => { if (salvando) return; daRiepilogo = true; vai('foto', { umore: b.dataset.foto }); }; });
$('#cambia-nome').onclick = () => { if (salvando) return; daRiepilogo = true; vai('nome'); };
const dormi = ms => new Promise(r => setTimeout(r, ms));

async function chiamaTenace(nome, p, attesaMs, tentativi) {
  for (let i = 1; ; i++) {
    try { return await chiama(nome, p, { attesa: attesaMs }); }
    catch (e) { if (nome === 'crea_avatar') { B.perso = true; bozza(); } if (i >= tentativi) throw e; attesa('Rete lenta, riprovo…'); await dormi(900 * i); }
  }
}
async function leggiLista(tentativi = 1) {
  const r = await chiamaTenace('lista_avatar', { p_festa: CODICE_FESTA }, 8000, tentativi);
  if (r.ok) nomiPresi = new Map(r.avatar.map(a => [a.nick.toLowerCase(), a.id]));
  return r;
}
// Se la risposta di una creazione si e' persa per strada, l'avatar puo' esserci gia': si riconosce dalla foto identica.
async function giaSalvato() {
  const r = await leggiLista(2), id = r.ok && nomiPresi.get(B.nick.toLowerCase());
  if (!id) return null;
  const f = await chiamaTenace('foto', { p_festa: CODICE_FESTA, p_id: id }, 20000, 2);
  return f.ok && f.normale === B.foto.normale ? { ok: true, id, segreto: null } : null;
}
$('#salva').onclick = async () => {
  if (salvando) return;                          // doppio tocco
  const u = primaMancante(); if (u) return vai('foto', { umore: u });
  if (!B.nick || !B.sesso) return vai('nome');
  salvando = true; $('#salva').disabled = true; avviso(''); attesa('Salvo…');
  const mioSegreto = B.id ? memoria.leggi('mio_segreto') : B.chiave;
  const manda = s => (B.id && !B.cambiate[s] ? null : B.foto[s]);
  try {
    let r = await chiamaTenace('crea_avatar', { p_festa: CODICE_FESTA, p_nick: B.nick, p_sesso: B.sesso, p_normale: manda('normale'), p_triste: manda('triste'), p_felice: manda('felice'), p_id: B.id, p_segreto: mioSegreto }, 45000, 3);
    if (!r.ok && r.errore === 'nick' && !B.id) r = (await giaSalvato()) || r;
    if (r.ok) return finito(r);
    if (r.errore === 'festa') return vai('codice');
    if (r.errore === 'nick') { daRiepilogo = true; vai('nome'); }
    if (r.errore === 'dati' && B.id) { B.id = null; B.chiave = chiaveNuova(); bozza(); return avviso('Il vecchio avatar non c’è più. Tocca Salva per crearne uno nuovo.'); }
    avviso(r.messaggio || 'Non sono riuscito a salvare. Riprova.');
  } catch { avviso('Rete assente. Non hai perso niente: tocca Salva per riprovare.'); }
  finally { salvando = false; $('#salva').disabled = false; attesa(''); }
};
function finito(r) {
  if (!B.extra) {                                // un avatar fatto per un'altra persona non prende il posto del proprio
    memoria.scrivi('mio_id', r.id);
    if (r.segreto) memoria.scrivi('mio_segreto', r.segreto); else if (!B.id) memoria.scrivi('mio_segreto', null);
    memoria.scrivi('mio_profilo', JSON.stringify({ nick: B.nick, sesso: B.sesso }));
  }
  B.id = r.id; B.cambiate = {}; B.perso = false; nomiPresi.set(B.nick.toLowerCase(), r.id);
  memoria.scrivi('bozza', null);
  mostraFine(); navigator.vibrate?.([40, 60, 40]);
}
let definitivo = null;                           // l'avatar vero ha il colore del suo id
const versoLobby = id => $('#lobby')?.setAttribute('href', `../?festa=${encodeURIComponent(CODICE_FESTA)}${id ? `&nuovo=${encodeURIComponent(id)}` : ''}`);
function mostraFine() {
  versoLobby(B.id);   // la lista del gioco lo mette per primo
  vai('fine');
  definitivo?.distruggi();
  definitivo = creaAvatar({ id: B.id, nick: B.nick, sesso: B.sesso, foto: { ...B.foto }, nome: true, posa: 'esulta', cuori: 3 });
  attore.el.style.display = 'none'; $('#attore').append(definitivo.el); definitivo.anima('entra');
}
function viaDefinitivo() { definitivo?.distruggi(); definitivo = null; attore.el.style.display = ''; }
$('#modifica').onclick = () => {
  viaDefinitivo(); daRiepilogo = false;
  if (B.extra || !memoria.leggi('mio_segreto')) { vai('fine', { spingi: false }); mostraFine(); return avviso('Da questo telefono non si può più modificare: chiedi a Roberto.'); }
  vai('riepilogo');
};
$('#altro').onclick = () => { viaDefinitivo(); B = vuota(); B.extra = !!memoria.leggi('mio_id'); daRiepilogo = false; umore = 'normale'; vai('nome'); };
function annullaModifica() { memoria.scrivi('bozza', null); location.reload(); }

// --- codice festa ---
$('#f-codice').onsubmit = e => {
  e.preventDefault();
  const c = $('#codice').value.trim(); if (!c) return $('#codice').focus();
  memoria.scrivi('festa', c);
  const u = new URL(location.href); u.searchParams.set('festa', c); location.replace(u);
};

// --- browser dentro le app: la fotocamera a volte e' bloccata ---
if (/Instagram|FBAN|FBAV|WhatsApp|Line\/|TikTok|musical_ly/i.test(navigator.userAgent)) {
  const b = $('#app-interna'); b.hidden = false;
  b.onclick = async () => {
    const u = new URL(location.href); u.searchParams.set('festa', CODICE_FESTA);
    try { await navigator.clipboard.writeText(u.href); b.textContent = 'Link copiato! Aprilo in Safari o Chrome'; }
    catch { prompt('Copia questo link e aprilo in Safari o Chrome', u.href); }
  };
}

// ---------- avvio ----------
(async () => {
  if (!CODICE_FESTA) return vai('codice', { spingi: false });
  const b = json('bozza');
  const riprendi = b && b.festa === CODICE_FESTA && (b.nick || b.sesso || Object.keys(b.foto || {}).length) ? b : null;
  const parti = () => {
    daRiepilogo = false;
    if (riprendi) {
      B = { ...vuota(), ...riprendi };
      const s = riprendi.schermo;
      if (s === 'nome' || !B.nick || !B.sesso) return vai('nome', { spingi: false });
      if (s === 'riepilogo' && !primaMancante()) return vai('riepilogo', { spingi: false });
      return vai('foto', { spingi: false, umore: UMORI.includes(riprendi.umore) ? riprendi.umore : primaMancante() || 'normale' });
    }
    vai('nome', { spingi: false });
  };
  const mio = memoria.leggi('mio_id');
  if (!mio || riprendi) {
    parti();                                     // si comincia subito, il controllo del codice arriva dopo
    try { const r = await leggiLista(3); if (!r.ok && r.errore === 'festa') { vai('codice', { spingi: false }); avviso('Codice festa sbagliato'); } } catch { /* si vedra' al salvataggio */ } finally { attesa(''); }
    return;
  }
  attesa('Un attimo…');
  try {
    const r = await leggiLista(3);
    if (!r.ok) { vai('codice', { spingi: false }); return avviso(r.messaggio || 'Codice festa sbagliato'); }
    const io = r.avatar.find(a => a.id === mio) || { ...json('mio_profilo'), id: mio };
    const f = await chiamaTenace('foto', { p_festa: CODICE_FESTA, p_id: mio }, 20000, 3);
    if (!f.ok || !io.nick) { memoria.scrivi('mio_id', null); memoria.scrivi('mio_segreto', null); parti(); return avviso('Il tuo avatar non c’è più: rifallo in un attimo.'); }   // cancellato: se ne crea un altro
    B = { ...vuota(), id: mio, nick: io.nick, sesso: io.sesso, foto: { normale: f.normale, triste: f.triste, felice: f.felice } };
    if (!r.avatar.some(a => a.id === mio)) { vai('riepilogo', { spingi: false }); return avviso('Il tuo avatar non è più nella lista: sistemalo e salva.'); }
    mostraFine();
  } catch {
    vai('fine', { spingi: false }); attore.el.style.display = 'none'; versoLobby();
    avviso('Rete assente. Il tuo avatar è salvo: ricarica fra poco.'); $('#modifica').hidden = $('#altro').hidden = true;
  } finally { attesa(''); }
})();
