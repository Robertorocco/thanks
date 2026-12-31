// Comandi di Roberto: una corona sempre raggiungibile apre un pannello sopra il gioco, senza fermarlo.
import { chiama, memoria, CODICE_FESTA } from '../comune/api.js';
import { h, testo, lista, vibra, faccia, foto, cuori, tasto, unaVolta } from './util.js';
import { icona } from './icone.js';

import { SFIDE } from '../comune/sfide.js';
const FASI = { benvenuto: 'Cuori e shot', lobby: 'Lobby', raduno: 'Si comincia', scelta: 'Scelta', esito: 'Spari', duello_passi: 'Duello', duello_attesa: 'Duello', duello_esito: 'Duello', vincitore: 'Vincitore', premio: 'Premio', premio_scena: 'Premio', squadre: 'Squadre', fune_via: 'Tiro alla fune', fune: 'Tiro alla fune', fune_esito: 'Tiro alla fune', sfida_via: 'Sfida', sfida: 'Sfida', sfida_esito: 'Sfida', sfida_voto: 'Voto', sfida_podio: 'Classifica' };

export function creaHost(ctx) {
  let chiave = memoria.leggi('host'), dentro = false, v = null, scheda = 'gioco', aperto = false, timerFoto = 0;
  // La chiave arriva dal link: si salva e sparisce dall'indirizzo, cosi' non finisce in foto o condivisioni.
  const q = new URLSearchParams(location.search);
  if (q.get('host')) {
    chiave = q.get('host').trim();
    q.delete('host');
    if (CODICE_FESTA) q.set('festa', CODICE_FESTA);
    history.replaceState(null, '', `${location.pathname}?${q}`);
  }

  // Un comando. Restituisce la risposta o null; gli errori si vedono in una riga.
  async function cmd(az, dati = {}, { zitta = false } = {}) {
    let r = null;
    for (let i = 0; i < 2 && !r; i++) { try { r = await chiama('host', { p_chiave: chiave, p_azione: az, p_dati: dati }); } catch { /* riprova */ } }
    if (!r) { ctx.toast('Rete assente, riprova'); return null; }
    if (!r.ok && r.errore === 'host') { perdi(); ctx.toast('Chiave host sbagliata'); }
    else if (!r.ok && !zitta) ctx.toast(r.messaggio || 'Non si può adesso');
    if (az !== 'elenco') ctx.subito();
    return r;
  }
  function perdi() {
    dentro = false; memoria.scrivi('host', null); chiave = null;
    mostra(false); corona.hidden = true; ctx.avvia(); ctx.disegna();
  }
  async function prova(k) {
    chiave = k;
    for (;;) {
      let r = null;
      try { r = await chiama('host', { p_chiave: k, p_azione: 'verifica', p_dati: {} }); } catch { await new Promise(ok => setTimeout(ok, 1500)); }
      if (chiave !== k) return;
      if (!r) continue;
      if (!r.ok) { perdi(); ctx.toast('Chiave host sbagliata'); return; }
      break;
    }
    dentro = true; memoria.scrivi('host', k);
    corona.hidden = false; vibra(40);
    ctx.avvia(); ctx.disegna();
  }

  // ---------------------------------------------------------------- telaio
  const corona = h('button', { class: 'corona', 'aria-label': 'Comandi host' }, icona('corona'));
  corona.hidden = true;
  const stato = h('b', { class: 'fase' });
  const corpo = h('div', { class: 'pagine' });
  const SCHEDE = [['gioco', 'gioca', 'Gioco'], ['gente', 'persone', 'Giocatori'], ['foto', 'foto', 'Foto'], ['altro', 'altro', 'Altro']];
  const linguette = SCHEDE.map(([k, ic, nome]) => h('button', { class: 'linguetta', 'data-k': k, onclick: () => vai(k) }, icona(ic), h('span', {}, nome)));
  const pannello = h('div', { class: 'pannello', role: 'dialog', 'aria-label': 'Comandi host' },
    h('header', {}, icona('corona'), stato, h('button', { class: 'tondo', 'aria-label': 'Chiudi', onclick: () => mostra(false) }, icona('no'))),
    corpo, h('nav', {}, linguette));
  pannello.inert = true;
  corona.addEventListener('click', () => mostra(!aperto));
  document.getElementById('sopra').append(corona, pannello);
  function mostra(si) {
    aperto = si;
    pannello.classList.toggle('aperto', si); pannello.inert = !si;
    corona.classList.toggle('attiva', si);
    if (si) { vai(scheda); dipingi(); } else clearTimeout(timerFoto);
  }
  function vai(k) {
    if (k !== scheda) corpo.scrollTop = 0;
    scheda = k;
    linguette.forEach(l => l.classList.toggle('attiva', l.dataset.k === k));
    corpo.replaceChildren(PAGINE[k].el);
    dipingi();
    clearTimeout(timerFoto);
    if (k === 'foto') caricaFoto();
  }

  // ---------------------------------------------------------------- gioco
  const avvisi = h('p', { class: 'nota' });
  const avviaGioco = gioco => unaVolta(async () => {
    if (!v) return;
    const bere = v.giocatori.filter(g => g.deve_bere);
    let forza = false;
    if (bere.length) {
      const nomi = bere.map(g => g.nick).join(', ');
      const scelta = await scegliFra(bere.length > 1 ? 'Devono ancora bere' : 'Deve ancora bere', nomi, [['bevuti', bere.length > 1 ? 'Tutti bevuti' : 'Ha bevuto', 'verde'], ['forza', 'Parti senza', 'oro']]);
      if (!scelta) return;
      if (scelta === 'bevuti') { if (!(await cmd('bevuto_tutti'))?.ok) return; } else forza = true;
    }
    const r = await cmd('avvia', { gioco, forza });
    if (r?.ok) { vibra([40, 40, 80]); mostra(false); }
  });
  function scegliFra(titolo, dettaglio, voci) {
    return new Promise(ok => {
      let scelto = null;
      const extra = h('div', { class: 'colonna' }, voci.map(([k, t, c]) => tasto(null, t, () => { scelto = k; extra.closest('.velo').querySelector('.coppia button').click(); }, `largo ${c}`)));
      ctx.conferma({ nomeIcona: 'shot', titolo, dettaglio, extra, no: 'Annulla' }).then(() => ok(scelto));
    });
  }
  const carta007 = h('button', { class: 'carta-gioco c007', onclick: avviaGioco('007') }, icona('pistola'), h('b', {}, '007'), h('span', {}, 'Gioca'));
  const cartaFune = h('button', { class: 'carta-gioco cfune', onclick: avviaGioco('fune') }, icona('fune'), h('b', {}, 'Fune'), h('span', {}, 'Gioca'));
  const sfide = Object.entries(SFIDE).map(([k, q]) => h('button', { class: `carta-gioco csfida c-${k}`, onclick: avviaGioco(k) }, icona(q.icona), h('b', {}, q.nome)));
  const inLobby = h('div', {}, avvisi, h('div', { class: 'carte-gioco' }, carta007, cartaFune, ...sfide));
  const bPausa = tasto('pausa', 'Pausa', unaVolta(() => cmd(v?.pausa ? 'riprendi' : 'pausa')), 'largo oro');
  const bSalta = tasto('salta', 'Salta fase', unaVolta(() => cmd('salta')), 'largo');
  const bAnnulla = tasto('no', 'Annulla partita', unaVolta(async () => {
    if (await ctx.conferma({ nomeIcona: 'no', titolo: 'Annullo la partita?', dettaglio: 'Nessuno perde cuori', si: 'Annulla partita', no: 'No', pericolo: true })) cmd('annulla');
  }), 'largo rosso');
  const inPartita = h('div', { class: 'colonna' }, bPausa, bSalta, bAnnulla);
  const pGioco = h('div', { class: 'pagina' }, inLobby, inPartita);

  // ---------------------------------------------------------------- giocatori
  let espanso = null;
  const attesi = {};     // valori appena toccati, finche' il server non li conferma
  const vale = (g, campo) => attesi[`${g.id}.${campo}`] ?? g[campo];
  async function regola(id, campo, passo) {
    const g = v.giocatori.find(x => x.id === id), k = `${id}.${campo}`;
    if (!g) return;
    const n = Math.max(0, Math.min(campo === 'cuori' ? 3 : 999, vale(g, campo) + passo));
    if (n === vale(g, campo)) return;
    attesi[k] = n; vibra(15); dipingi();
    await cmd(campo, { id, valore: n });
    setTimeout(() => { if (attesi[k] === n) { delete attesi[k]; dipingi(); } }, 900);
  }
  const gente = h('div', { class: 'gente' }), nessuno = h('p', { class: 'nota' }, 'Lobby vuota');
  const conta = (ic, campo, id) => {
    const n = h('b');
    return Object.assign(h('div', { class: 'conta' }, icona(ic), h('button', { class: 'tondo', 'aria-label': 'Meno', onclick: () => regola(id, campo, -1) }, icona('meno')), n,
      h('button', { class: 'tondo', 'aria-label': 'Più', onclick: () => regola(id, campo, 1) }, icona('piu'))), { n });
  };
  function rigaGiocatore({ id }) {
    const g = () => v.giocatori.find(x => x.id === id);
    const chiedi = (titolo, dettaglio, si, az) => unaVolta(async () => {
      const x = g();
      if (x && await ctx.conferma({ faccia: x, titolo: titolo(x), dettaglio, si, pericolo: true })) cmd(az, { id });
    });
    const f = faccia(g()), nome = h('b', { class: 'nome' }), c = cuori(0), s = h('span', { class: 'nshot' }, icona('shot'), h('b'));
    const cc = conta('cuore', 'cuori', id), cs = conta('shot', 'shot', id);
    const bevuto = tasto('shot', 'Ha bevuto', unaVolta(() => cmd('bevuto', { id })), 'oro largo');
    const elimina = tasto('teschio', 'Elimina', chiedi(x => `Elimino ${x.nick}?`, 'Fuori da questa partita', 'Elimina', 'elimina'));
    const stacca = tasto('stacca', 'Stacca tel.', chiedi(x => `Stacco il telefono di ${x.nick}?`, 'L’avatar resta in lobby', 'Stacca', 'libera'));
    const caccia = tasto('porta', 'Caccia', chiedi(x => `Caccio ${x.nick}?`, 'Esce dalla lobby', 'Caccia', 'caccia'), 'rosso');
    const testa = h('button', { class: 'testa', onclick: () => { espanso = espanso === id ? null : id; dipingi(); } }, f, nome, c, s);
    const sotto = h('div', { class: 'dettagli' }, bevuto, h('div', { class: 'conti' }, cc, cs), h('div', { class: 'tre' }, elimina, stacca, caccia));
    const el = h('div', { class: 'riga' }, testa, sotto);
    el.metti = x => {
      f.metti(x); testo(nome, x.nick);
      el.classList.toggle('assente', !x.online); el.classList.toggle('beve', !!x.deve_bere);
      c.metti(vale(x, 'cuori')); testo(s.lastChild, vale(x, 'shot')); testo(cc.n, vale(x, 'cuori')); testo(cs.n, vale(x, 'shot'));
      sotto.hidden = espanso !== id; bevuto.hidden = !x.deve_bere;
      elimina.disabled = !v.partita?.cerchio?.includes(id) || !['benvenuto', 'raduno', 'scelta', 'esito', 'duello_passi', 'duello_attesa', 'squadre', 'fune_via', 'fune', 'fune_esito', 'sfida_via', 'sfida', 'sfida_esito', 'sfida_voto', 'sfida_podio'].includes(v.fase);
    };
    return el;
  }
  const pGente = h('div', { class: 'pagina' }, nessuno, gente);

  // ---------------------------------------------------------------- foto da moderare
  const album = h('div', { class: 'album' }), nFoto = h('p', { class: 'nota' }, 'Carico…');
  let elenco = null;
  async function caricaFoto() {
    clearTimeout(timerFoto);
    const r = await cmd('elenco', {}, { zitta: true });
    if (r?.ok) { elenco = r.avatar || r.elenco || []; dipingi(); }
    clearTimeout(timerFoto);
    if (aperto && scheda === 'foto') timerFoto = setTimeout(caricaFoto, 6000);
  }
  function rigaFoto(a) {
    let g = a, k = '';
    const nome = h('b', { class: 'nome' });
    const tre = ['normale', 'triste', 'felice'].map(u => {
      const b = h('button', { class: 'scatto', 'aria-label': u }, h('img', { alt: '', draggable: 'false' }));
      b.addEventListener('click', () => { if (b.firstChild.src) ingrandisci(b.firstChild.src, g.nick); });
      return b;
    });
    const occhio = tasto('occhio', 'Nascondi', unaVolta(async () => { await cmd('nascondi', { id: g.id, valore: !g.nascosto }); await caricaFoto(); }));
    const via = tasto('cestino', null, unaVolta(async () => {
      if (await ctx.conferma({ faccia: g, titolo: `Cancello ${g.nick}?`, dettaglio: 'Per sempre, foto comprese', si: 'Cancella', pericolo: true })) { await cmd('cancella', { id: g.id }); await caricaFoto(); }
    }), 'rosso');
    via.setAttribute('aria-label', 'Cancella');
    const el = h('div', { class: 'voce-album' }, h('div', { class: 'scatti' }, tre), h('div', { class: 'piede' }, nome, occhio, via));
    el.metti = x => {
      g = x; testo(nome, x.nick);
      el.classList.toggle('nascosto', !!x.nascosto);
      if (occhio._n !== !!x.nascosto) { occhio._n = !!x.nascosto; occhio.replaceChildren(icona(x.nascosto ? 'occhiochiuso' : 'occhio'), h('span', {}, x.nascosto ? 'Mostra' : 'Nascondi')); occhio.classList.toggle('verde', !!x.nascosto); }
      const k2 = `${x.id}.${x.foto_ver}`;
      if (k2 !== k) {
        k = k2;
        foto(x).then(f => { if (f && k === k2) ['normale', 'triste', 'felice'].forEach((u, i) => { if (/^data:image\//.test(f[u] || '')) tre[i].firstChild.src = f[u]; }); });
      }
    };
    return el;
  }
  function ingrandisci(src, nick) {
    const velo = h('div', { class: 'velo', onclick: () => velo.remove() }, h('div', { class: 'ingrandita' }, h('img', { src, alt: '' }), h('h2', {}, nick)));
    document.getElementById('sopra').append(velo);
  }
  const pFoto = h('div', { class: 'pagina' }, nFoto, album);

  // ---------------------------------------------------------------- altro
  const imposta = x => cmd('impostazioni', { perde: v.impostazioni.perde, secondi_turno: v.impostazioni.secondi_turno, ...x });
  const bTutti = h('button', { onclick: () => imposta({ perde: 'tutti' }) }, 'Tutti tranne chi vince'), bPrimo = h('button', { onclick: () => imposta({ perde: 'primo' }) }, 'Solo il primo fuori');
  const nSec = h('b'); let secondi = null, tSec = 0;
  const sec = d => {
    secondi = Math.max(3, Math.min(15, (secondi ?? v.impostazioni.secondi_turno) + d)); testo(nSec, `${secondi} s`);
    clearTimeout(tSec); tSec = setTimeout(async () => { await imposta({ secondi_turno: secondi }); setTimeout(() => { secondi = null; dipingi(); }, 900); }, 400);
  };
  const bBlocca = tasto('aperto', 'Ingressi aperti', unaVolta(() => cmd('blocca', { valore: !v.bloccata })), 'largo');
  const link = d => new URL(`${d}?festa=${encodeURIComponent(CODICE_FESTA)}`, location.href.split('?')[0]).href;
  async function condividi(titolo, url) {
    if (navigator.share) { try { await navigator.share({ title: titolo, url }); return; } catch (e) { if (e?.name === 'AbortError') return; } }
    copia(url);
  }
  async function copia(url) {
    try { await navigator.clipboard.writeText(url); ctx.toast('Link copiato'); } catch {
      const campo = h('input', { class: 'campo', readonly: true, value: url });
      setTimeout(() => { campo.focus(); campo.select(); }, 50);
      ctx.conferma({ nomeIcona: 'copia', titolo: 'Copia il link', campo, no: 'Chiudi' });
    }
  }
  const rigaLink = (ic, nome, titolo, d) => h('div', { class: 'riga-link' }, icona(ic), h('b', {}, nome),
    h('button', { class: 'tondo', 'aria-label': `Copia link ${nome}`, onclick: () => copia(link(d)) }, icona('copia')),
    h('button', { class: 'tondo oro', 'aria-label': `Condividi link ${nome}`, onclick: () => condividi(titolo, link(d)) }, icona('condividi')));
  const rispiega = tasto('cuore', 'Rispiega cuori e shot', unaVolta(async () => { if ((await cmd('rispiega'))?.ok) ctx.toast('Al prossimo gioco'); }), 'largo');
  const nuova = tasto('bang', 'Nuova serata', unaVolta(async () => {
    if (!await ctx.conferma({ nomeIcona: 'bang', titolo: 'Nuova serata?', dettaglio: 'Lobby vuota, cuori pieni, shot a zero', si: 'Avanti', pericolo: true })) return;
    if (!await ctx.conferma({ nomeIcona: 'bang', titolo: 'Sicuro sicuro?', dettaglio: 'Si perdono tutti i conteggi', si: 'Sì, azzera', pericolo: true })) return;
    if ((await cmd('nuova_serata'))?.ok) ctx.toast('Nuova serata!');
  }), 'largo rosso');
  const esciHost = tasto('corona', 'Togli i comandi da qui', unaVolta(async () => {
    if (await ctx.conferma({ nomeIcona: 'corona', titolo: 'Tolgo i comandi?', dettaglio: 'Per riaverli serve il link host', si: 'Togli', pericolo: true })) perdi();
  }), 'largo piano');
  const pAltro = h('div', { class: 'pagina' },
    h('h3', {}, 'Link'), rigaLink('matita', 'Crea avatar', 'Crea il tuo avatar per Capodanno', 'avatar/'), rigaLink('tv', 'TV', 'Schermo TV', 'tv/'),
    h('h3', {}, 'Perde un cuore'), h('div', { class: 'segmento' }, bTutti, bPrimo),
    h('h3', {}, 'Tempo per turno'), h('div', { class: 'conta sola' }, h('button', { class: 'tondo', 'aria-label': 'Meno', onclick: () => sec(-1) }, icona('meno')), nSec, h('button', { class: 'tondo', 'aria-label': 'Più', onclick: () => sec(1) }, icona('piu'))),
    h('h3', {}, 'Serata'), h('div', { class: 'colonna' }, bBlocca, rispiega, nuova, esciHost));

  // ---------------------------------------------------------------- disegno (solo la scheda aperta)
  const PAGINE = {
    gioco: { el: pGioco, metti() {
      const lobby = v.fase === 'lobby' || !v.partita;
      inLobby.hidden = !lobby; inPartita.hidden = lobby;
      const pronti = v.giocatori.filter(g => g.online && !g.deve_bere).length, bere = v.giocatori.filter(g => g.deve_bere);
      testo(avvisi, bere.length ? `${bere.length > 1 ? 'Devono' : 'Deve'} bere: ${bere.map(g => g.nick).join(', ')}` : pronti < 2 ? 'Servono almeno 2 giocatori' : `${pronti} pronti`);
      avvisi.classList.toggle('attento', !!bere.length || pronti < 2);
      if (bPausa._p !== !!v.pausa) { bPausa._p = !!v.pausa; bPausa.replaceChildren(icona(v.pausa ? 'via' : 'pausa'), h('span', {}, v.pausa ? 'Riprendi' : 'Pausa')); bPausa.classList.toggle('verde', !!v.pausa); }
    } },
    gente: { el: pGente, metti() {
      const qui = v.giocatori.filter(g => !g.uscito);
      nessuno.hidden = qui.length > 0;
      lista(gente, qui, g => g.id, rigaGiocatore, (n, g) => n.metti(g));
    } },
    foto: { el: pFoto, metti() {
      if (!elenco) return;
      testo(nFoto, elenco.length ? `${elenco.length} avatar` : 'Ancora nessun avatar');
      lista(album, elenco, a => a.id, rigaFoto, (n, a) => n.metti(a));
    } },
    altro: { el: pAltro, metti() {
      const i = v.impostazioni || {};
      bTutti.classList.toggle('attivo', i.perde !== 'primo'); bPrimo.classList.toggle('attivo', i.perde === 'primo');
      if (secondi == null) testo(nSec, `${i.secondi_turno} s`);
      if (bBlocca._b !== !!v.bloccata) { bBlocca._b = !!v.bloccata; bBlocca.replaceChildren(icona(v.bloccata ? 'chiuso' : 'aperto'), h('span', {}, v.bloccata ? 'Ingressi chiusi' : 'Ingressi aperti')); bBlocca.classList.toggle('oro', !!v.bloccata); }
    } },
  };
  function dipingi() {
    if (!aperto || !v) return;
    testo(stato, v.pausa ? 'In pausa' : `${FASI[v.fase] || v.fase}${v.fase === 'scelta' && v.partita ? ` · turno ${v.partita.turno}` : ''}`);
    PAGINE[scheda].metti();
  }

  return {
    attivo: () => dentro,
    riprendi: unaVolta(() => cmd('riprendi')),
    inizia() { if (chiave) { memoria.scrivi('host', chiave); prova(chiave); } },
    prova,
    aggiorna(nuova) {
      if (nuova) v = nuova;
      corona.classList.toggle('chiama', !!nuova?.pausa);
      dipingi();
    },
  };
}
