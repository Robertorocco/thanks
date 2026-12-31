// Le schermate. Ognuna si ricostruisce dalla sola vista `stato`: crea(ctx) -> { el, aggiorna(v), battito?(ora), smonta?() }.
import { oraServer, chiama, memoria, CODICE_FESTA } from '../comune/api.js';
import { h, testo, lista, vibra, tieni, subitoAlTocco, faccia, omino, cuori, tasto, unaVolta, scaletta } from './util.js';
import { icona } from './icone.js';

const dorme = ms => new Promise(ok => setTimeout(ok, ms));
export const giocatoreIo = v => v?.giocatori?.find(g => g.id === v.io) || null;
const trova = (v, id) => v.giocatori.find(g => g.id === id) || null;
const nomeDi = (v, id) => trova(v, id)?.nick || '…';
export const guardaTv = (parola = 'Guarda la TV') => h('div', { class: 'guarda' }, icona('tv'), h('b', {}, parola));

// Un posto in scena: tiene lo stesso avatar finche' il giocatore non cambia.
export function posto(classe) {
  const el = h('div', { class: `posto ${classe}` });
  let o = null;
  return {
    el, get o() { return o; },
    metti(g, opz) {
      if (!g) { o?.distruggi(); o = null; return null; }
      if (o?.id !== g.id) { o?.distruggi(); o = omino(g); el.append(o.el); } else o.giocatore(g);
      if (opz) o.aggiorna(opz);
      return o;
    },
    via() { o?.distruggi(); o = null; },
  };
}

// Conto alla rovescia ad anello.
function anello() {
  const G = 2 * Math.PI * 42;
  const el = h('div', { class: 'anello', role: 'timer' });
  el.innerHTML = `<svg viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="42" class="pista"/><circle cx="50" cy="50" r="42" class="corsa" stroke-dasharray="${G}"/></svg><b></b>`;
  const corsa = el.querySelector('.corsa'), n = el.querySelector('b');
  el.metti = (manca, totale) => {
    if (manca == null) { el.classList.add('spento'); testo(n, ''); return; }
    el.classList.remove('spento');
    const q = Math.max(0, Math.min(1, manca / totale));
    corsa.style.strokeDashoffset = G * (1 - q);
    testo(n, Math.max(0, Math.ceil(manca / 1000)));
    el.classList.toggle('fretta', manca < 2000);
  };
  return el;
}

// ---------------------------------------------------------------- senza codice festa / attesa
export function vistaSenza() {
  return { el: h('section', { class: 'centro' }, guardaTv('Scansiona il QR sulla TV')), aggiorna() {} };
}
export function vistaCarico() {
  return { el: h('section', { class: 'centro' }, h('div', { class: 'girella' })), aggiorna() {} };
}
export function vistaRiserva() {
  return { el: h('section', { class: 'centro' }, guardaTv()), aggiorna() {} };
}

// ---------------------------------------------------------------- scelta avatar
export function vistaScegli(ctx) {
  const spiega = h('p', { class: 'spiega' }), sei = h('div', { class: 'seitu' }), griglia = h('div', { class: 'griglia' });
  const vuoto = h('p', { class: 'vuoto' }, 'Ancora nessun avatar');
  const link = h('a', { class: 'tasto largo oro', href: `avatar/?festa=${encodeURIComponent(CODICE_FESTA)}` }, icona('matita'), h('span', {}, 'Crea il tuo avatar'));
  const scorri = h('div', { class: 'scorri' }, spiega, sei, griglia, vuoto);
  const el = h('section', { class: 'scegli' }, h('h1', { class: 'titolo' }, 'Chi sei?'), scorri, h('footer', {}, link));
  vuoto.hidden = true; spiega.hidden = true;
  let vivo = true, timer = 0, avatar = null, mioK = '';

  const entra = unaVolta(async (g, segreto) => {
    el.classList.add('occupata');
    const r = await ctx.azione('entra', { p_festa: CODICE_FESTA, p_id: g.id, p_segreto: segreto });
    el.classList.remove('occupata');
    if (!vivo) return;
    if (r?.ok) { vibra(40); ctx.entrato(r.token); return; }
    if (r?.errore === 'occupato') ctx.toast(`${g.nick} è già su un altro telefono`);
    carica();
  });
  async function tocca(g) {
    if (g.occupato) { ctx.toast(`${g.nick} è già in gioco`); vibra([20, 40, 20]); return; }
    const si = await ctx.conferma({ faccia: g, titolo: `Sei ${g.nick}?`, si: 'Sì, entro', no: 'No', legata: true });
    if (si && vivo) entra(g, null);
  }
  function mostra() {
    if (!avatar) return;
    const mio = memoria.leggi('mio_id'), segreto = memoria.leggi('mio_segreto');
    const g = segreto && avatar.find(a => a.id === mio);
    const k = g ? `${g.id}.${g.foto_ver}.${g.nick}` : '';
    if (k !== mioK) {
      mioK = k;
      sei.replaceChildren(...(g ? [
        faccia(g, 'felice', 'grande'),
        h('div', {}, h('small', {}, 'Sei tu?'), h('b', { class: 'nome' }, g.nick)),
        tasto(null, 'Entro', () => entra(g, segreto), 'verde'),
      ] : []));
    }
    sei.hidden = !g;
    testo(link.lastChild, g ? 'Cambia le tue foto' : 'Crea il tuo avatar');
    link.classList.toggle('oro', !g);
    vuoto.hidden = avatar.length > 0;
    const nuovo = ctx.app.nuovo;
    lista(griglia, avatar.filter(a => a !== g).sort((a, b) => (b.id === nuovo) - (a.id === nuovo)), a => a.id, a => {
      const b = h('button', { class: 'carta-avatar' }, faccia(a), h('b', { class: 'nome' }), h('i', { class: 'bollo' }, icona('chiuso')));
      b.addEventListener('click', () => tocca(b._g));
      return b;
    }, (n, a) => {
      n._g = a;
      n.firstChild.metti(a);
      testo(n.children[1], a.nick);
      n.classList.toggle('preso', !!a.occupato); n.classList.toggle('nuovo', a.id === nuovo && !a.occupato);
      n.setAttribute('aria-disabled', !!a.occupato);
    });
  }
  async function carica() {
    clearTimeout(timer);
    let r = null;
    if (document.visibilityState === 'visible') {
      try { r = await chiama('lista_avatar', { p_festa: CODICE_FESTA }); ctx.rete(true); } catch { ctx.rete(false); }
    }
    if (!vivo) return;
    if (r && !r.ok && r.errore === 'festa') return ctx.festaSbagliata();
    if (r?.ok) { avatar = r.avatar || []; try { mostra(); } catch (e) { console.error(e); } }
    clearTimeout(timer);
    timer = setTimeout(carica, r ? 2500 : 1000);
  }
  carica();
  return {
    el,
    aggiorna() { testo(spiega, ctx.app.spiega); spiega.hidden = !ctx.app.spiega; },
    smonta() { vivo = false; clearTimeout(timer); },
  };
}

// ---------------------------------------------------------------- uscita / cambio avatar
function bottoneCambia(ctx) {
  const b = h('button', { class: 'tondo cambia', 'aria-label': 'Cambia avatar' }, icona('scambia'));
  b.addEventListener('click', async () => {
    const v = ctx.app.vista, g = giocatoreIo(v);
    const mio = g && memoria.leggi('mio_id') === g.id && memoria.leggi('mio_segreto');
    const s = await ctx.conferma({
      faccia: g, titolo: 'Vuoi uscire?', si: 'Cambia avatar', no: 'Resto', legata: true,
      extra: mio ? h('a', { class: 'tasto largo', href: `avatar/?festa=${encodeURIComponent(CODICE_FESTA)}` }, icona('foto'), h('span', {}, 'Cambia foto')) : null,
    });
    if (s) ctx.esci();
  });
  return b;
}

// ---------------------------------------------------------------- lobby
export function vistaLobby(ctx) {
  const p = posto('solo'), n = h('b', {}), facce = h('div', { class: 'facce' });
  const el = h('section', { class: 'lobby' },
    h('header', {}, h('div', { class: 'pillola quanti' }, icona('persone'), n), bottoneCambia(ctx)),
    h('div', { class: 'scena' }, h('div', { class: 'terrazza' }), p.el),
    h('footer', {}, facce, h('p', { class: 'attesa' }, 'Si comincia tra poco', h('i'), h('i'), h('i'))));
  let prima = true;
  p.el.addEventListener('click', () => { p.o?.anima('esulta'); vibra(15); });
  return {
    el,
    aggiorna(v) {
      const io = giocatoreIo(v);
      p.metti(io, { cuori: io.cuori, contaShot: true, umore: io.cuori === 1 ? 'triste' : 'normale', nome: true });
      if (prima) {
        prima = false;
        p.o.posa('fermo');
        if (ctx.app.appenaBevuto) { ctx.app.appenaBevuto = false; p.o.anima('beve-shot'); ctx.toast('Di nuovo in gioco!'); }
        else p.o.anima('entra');
      }
      testo(n, v.giocatori.length);
      const altri = v.giocatori.filter(g => g.id !== v.io).slice(-7);
      lista(facce, altri, g => g.id, g => faccia(g), (f, g) => { f.metti(g); f.classList.toggle('assente', !g.online); });
    },
    smonta() { p.via(); },
  };
}

// ---------------------------------------------------------------- shot
export function vistaShot(ctx) {
  const p = posto('solo');
  const b = h('button', { class: 'tasto largo oro tieni' }, icona('shot'), h('span', {}, 'Bevuto!'), h('small', {}, 'tieni premuto'));
  const el = h('section', { class: 'shot' },
    h('header', {}, h('span'), bottoneCambia(ctx)),
    h('h1', { class: 'titolo' }, 'Shot!'),
    h('div', { class: 'scena' }, h('div', { class: 'terrazza' }), p.el, h('div', { class: 'bicchierone' }, icona('shot'))),
    h('footer', {}, b));
  const bevi = unaVolta(async () => {
    vibra([40, 60, 120]);
    b.disabled = true;
    const r = await ctx.azione('bevuto', { p_token: ctx.app.token });
    b.disabled = false;
    if (r?.ok) ctx.subito();
  });
  tieni(b, 1000, bevi);
  return {
    el,
    aggiorna(v) { p.metti(giocatoreIo(v), { umore: 'triste', cuori: 0, contaShot: true }).posa('triste'); },
    smonta() { ctx.app.appenaBevuto = !!giocatoreIo(ctx.app.vista) && !giocatoreIo(ctx.app.vista).deve_bere; p.via(); },
  };
}

// ---------------------------------------------------------------- 007
const POSA = a => !a?.azione ? 'fermo' : a.azione === 'spara' ? `spara-${a.lato || 'dx'}` : a.azione;

function tamburo() {
  const el = h('div', { class: 'tamburo' });
  const fori = [0, 1, 2, 3, 4, 5].map(i => {
    const a = (i * 60 - 90) * Math.PI / 180;
    return `<circle class="foro" cx="${50 + 26 * Math.cos(a)}" cy="${50 + 26 * Math.sin(a)}" r="10.5"/>`;
  }).join('');
  el.innerHTML = `<svg viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="45" class="corpo"/>${fori}<circle cx="50" cy="50" r="6" class="perno"/></svg>`;
  const f = [...el.querySelectorAll('.foro')];
  el.metti = n => { f.forEach((x, i) => x.classList.toggle('pieno', i < n)); el.setAttribute('aria-label', `${n} colpi`); el.classList.toggle('vuoto', !n); };
  return el;
}

export function vistaGioco(ctx) {
  const sx = posto('sx'), io = posto('io'), dx = posto('dx');
  const conto = anello(), colpi = tamburo(), avviso = h('div', { class: 'avviso' });
  const grande = h('b', { class: 'scritta' }), piccola = h('span', { class: 'sottoscritta' });
  const fascia = h('div', { class: 'fascia' }, grande, piccola);
  const inquadra = h('div', { class: 'inquadra' }, h('div', { class: 'pavimento' }), sx.el, dx.el, io.el);
  const scena = h('div', { class: 'scena' }, inquadra, avviso);
  const B = {
    'spara-sx': h('button', { class: 'mossa spara sx', 'aria-label': 'Spara a sinistra' }, icona('pistola'), h('b', { class: 'nome' })),
    scudo: h('button', { class: 'mossa scudo', 'aria-label': 'Scudo' }, h('span', { class: 'cambio' }), h('b', { class: 'nome' }, 'Scudo')),
    ricarica: h('button', { class: 'mossa ricarica', 'aria-label': 'Ricarica' }, icona('proiettile'), h('b', { class: 'nome' }, 'Ricarica')),
    'spara-dx': h('button', { class: 'mossa spara dx', 'aria-label': 'Spara a destra' }, icona('pistola'), h('b', { class: 'nome' })),
  };
  const mosse = h('div', { class: 'mosse' }, B['spara-sx'], B.scudo, B.ricarica, B['spara-dx']);
  const el = h('section', { class: 'gioco' }, h('header', {}, colpi, conto, h('span', { class: 'postocorona' })), scena, mosse, fascia);
  fascia.hidden = avviso.hidden = true;

  const passi = scaletta(oraServer);
  let v = null, chiaveFase = '', aperto = false, avvisato = false;
  // scelta locale: `voluta` si vede subito, `daMandare` insiste finche' il server risponde
  let voluta = null, toccata = 0, daMandare = null, spedendo = false;
  const chiave = () => `${v.partita.n}.${v.partita.turno}`;

  async function spedisci() {
    if (spedendo) return;
    spedendo = true;
    try {
      while (daMandare) {
        const c = daMandare;
        if (oraServer() > c.limite) { daMandare = null; break; }
        let r;
        try { r = await chiama('scegli', { p_token: ctx.app.token, p_turno: c.turno, p_azione: c.azione, p_lato: c.lato }, { attesa: 2000 }); }
        catch { await dorme(200); continue; }
        if (daMandare === c) daMandare = null;
        if (r.ok) continue;
        if (r.errore === 'token') { daMandare = null; ctx.tokenPerso(); break; }
        if (voluta === c) { voluta = null; if (r.errore !== 'fase') ctx.toast(r.messaggio || 'Riprova'); mostraScelta(); }
      }
    } finally { spedendo = false; ctx.subito(); }
  }
  const attuale = () => {
    if (voluta && voluta.k === chiave() && (daMandare || spedendo || performance.now() - toccata < 2000)) return voluta;
    return v?.partita?.mia_scelta || null;
  };
  function mostraScelta() {
    if (!v || v.fase !== 'scelta') return;
    const s = attuale(), p = s ? POSA(s) : null;
    for (const [k, b] of Object.entries(B)) { b.classList.toggle('scelta', k === p); b.setAttribute('aria-pressed', k === p); }
    mosse.classList.toggle('deciso', !!s);
    io.o?.posa(POSA(s));
    io.o?.aggiorna({ scudo: s?.azione === 'scudo' });
  }
  function tocca(nome) {
    const b = B[nome];
    if (!aperto || !v || v.fase !== 'scelta') return;
    if (b.classList.contains('spento')) {
      vibra([15, 30, 15]);
      b.classList.remove('nega'); void b.offsetWidth; b.classList.add('nega');
      return;
    }
    const [azione, lato = null] = nome.split('-');
    voluta = daMandare = { k: chiave(), turno: v.partita.turno, azione, lato, limite: (v.fase_fine || oraServer() + 5000) + 700 };
    toccata = performance.now();
    vibra(25);
    mostraScelta();
    spedisci();
  }
  for (const [k, b] of Object.entries(B)) subitoAlTocco(b, () => tocca(k));

  function dici(t, sotto = '', classe = '') {
    fascia.hidden = !t;
    fascia.className = `fascia ${classe}`;
    testo(grande, t); testo(piccola, sotto);
  }
  function vicini(cerchio, mio) {
    const i = cerchio.indexOf(mio), n = cerchio.length;
    if (i < 0 || n < 2) return [null, null];
    const s = cerchio[(i - 1 + n) % n], d = cerchio[(i + 1) % n];
    return [s === d ? null : s, d];
  }
  function mettiVicini(cerchio) {
    const [s, d] = vicini(cerchio, v.io), st = v.partita.stato || {};
    for (const [p, id] of [[sx, s], [dx, d]]) {
      const g = id && trova(v, id), q = st[id] || {};
      p.metti(g, { colpi: q.colpi ?? 0, kill: q.kill ?? 0, cuori: null, contaShot: false, umore: 'normale', scudo: false, online: g?.online !== false,
        scelto: v.fase === 'scelta' && !!q.scelto });
    }
    testo(B['spara-sx'].lastChild, s ? nomeDi(v, s) : d ? nomeDi(v, d) : ''); testo(B['spara-dx'].lastChild, d ? nomeDi(v, d) : '');
  }
  function zoom(durata) {
    inquadra.style.animation = 'none';
    void inquadra.offsetWidth;
    // chi scopre il turno con un attimo di ritardo vede lo stesso la vista che si allarga; chi ricarica a meta' no
    const eta = Math.max(0, oraServer() - v.fase_inizio);
    inquadra.style.animation = `allarga ${durata}ms ${eta < 1200 ? -Math.min(eta, 120) : -eta}ms cubic-bezier(.45,.1,.3,1.15) both`;
  }

  function esito() {
    const p = v.partita, e = p.esito || {}, az = e.azioni || {}, morti = e.morti || [], cerchio = e.cerchio_prima || p.cerchio || [];
    mettiVicini(cerchio);
    const [idS, idD] = vicini(cerchio, v.io), n = cerchio.length;
    const chi = [[sx, idS], [io, v.io], [dx, idD]].filter(([q, id]) => id && q.o);
    const morto = id => morti.find(m => m.id === id);
    const lato = (da, a) => cerchio[(cerchio.indexOf(da) + 1) % n] === a ? 'dx' : 'sx';
    const mio = morto(v.io), mia = az[v.io], presi = morti.filter(m => m.uccisori?.includes(v.io));
    const mira = Object.entries(az).filter(([, a]) => a?.azione === 'spara' && a.bersaglio === v.io).map(([id]) => id);
    const t0 = v.fase_inizio;
    // 1) si scoprono le mosse
    passi.a(t0 + 250, () => chi.forEach(([q, id]) => {
      const a = az[id];
      q.o.posa(morto(id)?.causa === 'sonno' ? 'dorme' : POSA(a && { azione: a.azione, lato: a.lato || (a.bersaglio && (id === v.io && v.partita.mia_scelta?.lato || lato(id, a.bersaglio))) }));
      q.o.aggiorna({ scudo: a?.azione === 'scudo' && !p.scudi_rotti });
    }));
    // 2) partono i colpi
    passi.a(t0 + 1000, tardi => {
      if (tardi) return;
      chi.forEach(([q, id]) => { if (az[id]?.azione === 'spara') q.o.anima(`sparo-${az[id].lato || lato(id, az[id].bersaglio)}`); });
      if (mira.length || presi.length) { scena.classList.add('lampo'); vibra(mio ? [120, 60, 250] : [60, 40, 60]); }
    });
    // 3) chi cade e cosa e' successo a me
    passi.a(t0 + 1350, tardi => {
      chi.forEach(([q, id]) => {
        if (morto(id)) { q.o.aggiorna({ umore: 'triste', scudo: false }); if (tardi) q.o.posa('morto'); else q.o.anima('muori').then(() => q.o?.posa('morto')); }
        else if (id === v.io && presi.length) q.o.aggiorna({ umore: 'felice' });
      });
      const nomi = ids => (ids || []).map(id => nomeDi(v, id)).join(' e ');
      if (e.nullo) dici('Tutti salvi!', 'Colpi azzerati', 'oro');
      else if (mio?.causa === 'sonno') dici('Addormentato!', 'Sei fuori', 'male');
      else if (mio) dici('Sei fuori!', mio.uccisori?.length ? `Ti ha preso ${nomi(mio.uccisori)}` : '', 'male');
      else if (presi.length) dici('Preso!', nomi(presi.map(m => m.id)), 'bene');
      else if (mira.length && mia?.azione === 'scudo') dici('Parato!', nomi(mira), 'bene');
      else if (mia?.azione === 'spara' && az[mia.bersaglio]?.azione === 'spara') dici('Scontro!', 'Colpi annullati', 'oro');
      else if (mia?.azione === 'spara') dici('Niente!', `${nomeDi(v, mia.bersaglio)} ha parato`, '');
      else if (mia?.azione === 'ricarica') dici('+1 colpo', '', 'oro');
      else if (mia?.azione === 'scudo') dici('Al sicuro', '', 'bene');
      else dici('Troppo lento!', '', 'male');
    });
  }

  return {
    el,
    aggiorna(nuova) {
      v = nuova;
      const p = v.partita, me = giocatoreIo(v), st = p.stato?.[v.io] || {};
      const k = `${v.fase}.${p.turno}.${v.fase_inizio}`, cambiata = k !== chiaveFase;
      el.dataset.fase = v.fase;
      const inizio = v.fase === 'raduno';
      io.metti(me, { colpi: inizio ? null : st.colpi ?? 0, kill: inizio ? null : st.kill ?? 0, cuori: null, contaShot: false });
      colpi.metti(st.colpi ?? 0);
      const rotti = !!p.scudi_rotti;
      if (B.scudo._r !== rotti) { B.scudo._r = rotti; B.scudo.firstChild.replaceChildren(icona(rotti ? 'scudorotto' : 'scudo')); }
      if (v.fase !== 'esito') {      // nell'esito restano com'erano quando ho scelto
        B['spara-sx'].classList.toggle('spento', !st.colpi); B['spara-dx'].classList.toggle('spento', !st.colpi);
        B.ricarica.classList.toggle('spento', (st.colpi ?? 0) >= 6);
        const troppi = v.fase === 'scelta' && (st.scudi ?? 0) >= 2;      // mai tre scudi di fila
        B.scudo.classList.toggle('spento', rotti || troppi); testo(B.scudo.lastChild, troppi && !rotti ? 'Max 2' : 'Scudo');
      }
      avviso.hidden = !(rotti && v.fase === 'scelta');
      if (!avviso.firstChild) avviso.append(icona('scudorotto'), 'Scudi rotti!');
      if (cambiata) {
        chiaveFase = k; passi.via(); scena.classList.remove('lampo');
        if (v.fase !== 'esito') dici('');
      }
      if (v.fase === 'esito') { if (cambiata) esito(); return; }
      mettiVicini(p.cerchio || []);
      if (v.fase === 'raduno') {
        if (cambiata) { zoom(3600); io.o.posa('fermo').aggiorna({ umore: 'felice', scudo: false }); dici('007', 'Ricarica, para o spara', 'oro'); }
        return;
      }
      if (cambiata) {
        avvisato = false;
        io.o.aggiorna({ umore: 'normale' });
        for (const q of [sx, dx]) q.o?.posa('fermo');
        zoom(900);
        if (oraServer() - v.fase_inizio < 1500) vibra(50);
      }
      // il server non ha la mia ultima mossa: si rimanda (una risposta persa, o arrivata in ritardo)
      const m = p.mia_scelta;
      if (voluta && voluta.k === chiave() && !spedendo && performance.now() - toccata < 2000 && POSA(m) !== POSA(voluta)) { daMandare = voluta; spedisci(); }
      mostraScelta();
    },
    battito(ora) {
      if (!v) return;
      const manca = v.fase === 'scelta' && !v.pausa && v.fase_fine ? v.fase_fine - ora : null;
      conto.metti(manca, v.fase_fine - v.fase_inizio);
      aperto = manca != null && manca > -400;
      mosse.classList.toggle('chiuse', !aperto);
      if (aperto && !avvisato && manca < 1600 && !attuale()) { avvisato = true; vibra([40, 60, 40, 60, 40]); }
    },
    smonta() { passi.via(); daMandare = null; sx.via(); io.via(); dx.via(); },
  };
}

// ---------------------------------------------------------------- spettatore
export function vistaSpettatore(ctx) {
  const p = posto('solo'), vivi = h('div', { class: 'facce vivi' }), titolo = h('h1', { class: 'titolo' });
  const el = h('section', { class: 'spettatore' }, h('header', {}, h('span'), bottoneCambia(ctx)), titolo,
    h('div', { class: 'scena' }, h('div', { class: 'terrazza' }), p.el), h('footer', {}, vivi, guardaTv()));
  return {
    el,
    aggiorna(v) {
      const g = giocatoreIo(v), fuori = v.partita?.stato?.[v.io]?.vivo === false;
      testo(titolo, fuori ? 'Sei fuori!' : 'Entri alla prossima');
      p.metti(g, { cuori: g.cuori, contaShot: true, umore: fuori ? 'triste' : 'normale' }).posa(fuori ? 'triste' : 'fermo');
      lista(vivi, (v.partita?.cerchio || []).map(id => trova(v, id)).filter(Boolean).slice(0, 8), x => x.id, x => faccia(x), (f, x) => f.metti(x));
    },
    smonta() { p.via(); },
  };
}

// ---------------------------------------------------------------- duello
let sparo = null;      // { n, t }: resta anche se la schermata si ricostruisce
export function vistaDuello(ctx) {
  const io = posto('io'), lui = posto('lui');
  const b = h('button', { class: 'grilletto', 'aria-label': 'Spara' }, h('span', { class: 'cupola' }, icona('pistola'), h('b', {}, 'SPARA')));
  const guarda = guardaTv(), regola = h('p', { class: 'regola' }, icona('piede'), 'Prima del segnale: nel piede!');
  const titolo = h('b', { class: 'scritta' }), sotto = h('span', { class: 'sottoscritta' }), fascia = h('div', { class: 'fascia' }, titolo, sotto);
  const el = h('section', { class: 'duello' }, h('header', {}, guarda), h('div', { class: 'scena' }, h('div', { class: 'terrazza' }), lui.el, io.el, h('i', { class: 'vs' }, 'VS'), fascia),
    h('div', { class: 'sottocanna' }, b, regola));
  const passi = scaletta(oraServer);
  let v = null, k = '';
  const mira = () => v && (v.fase === 'duello_passi' || v.fase === 'duello_attesa');
  const gia = () => !!sparo && sparo.n === v.partita.n || v.partita.duello?.spari?.[v.io] != null;

  async function manda(s) {
    while (sparo === s && mira()) {
      let r;
      try { r = await chiama('spara_duello', { p_token: ctx.app.token, p_t: s.t }, { attesa: 2500 }); }
      catch { await dorme(150); continue; }
      if (!r.ok) {
        if (r.errore === 'token') ctx.tokenPerso();
        else if (sparo === s) { sparo = null; disegna(); }   // fuori tempo per il server: il tasto torna buono
      }
      break;
    }
    ctx.subito();
  }
  b.addEventListener('pointerdown', () => {
    const t = oraServer();                   // prima di tutto: e' questo l'istante che conta
    if (!mira() || v.pausa || gia()) return;
    sparo = { n: v.partita.n, t };
    manda(sparo);
    vibra(80);
    disegna();
  });
  function disegna() {
    const fatto = gia();
    b.classList.toggle('premuto', fatto);
    testo(b.querySelector('b'), fatto ? 'BANG!' : 'SPARA');
    el.classList.toggle('sparato', fatto);
  }
  return {
    el,
    aggiorna(nuova) {
      v = nuova;
      const d = v.partita.duello || {}, altro = d.a === v.io ? d.b : d.a;
      // si ricomincia (nessuno ha sparato, oppure pausa): il colpo vecchio non vale piu'
      if (sparo && v.fase === 'duello_passi' && v.fase_inizio > sparo.t) sparo = null;
      const deciso = v.fase === 'duello_esito', nk = `${deciso}.${v.partita.n}.${deciso ? v.fase_inizio : d.giro}`;
      el.classList.toggle('deciso', deciso);
      const opz = { cuori: null, contaShot: false, colpi: null, kill: null, scudo: false, nome: true };
      io.metti(giocatoreIo(v), opz); lui.metti(trova(v, altro), { ...opz, specchio: true });
      if (nk !== k) {
        k = nk; passi.via(); fascia.hidden = true;
        if (!deciso) {
          for (const o of [io.o, lui.o]) o?.posa('fondina').aggiorna({ umore: 'normale' });
          if (d.giro > 1) ctx.toast('Di nuovo!');
          if (oraServer() - v.fase_inizio < 2000) vibra([60, 80, 60]);
        } else {
          const vinto = d.vincitore === v.io, piede = d.anticipo;
          passi.a(v.fase_inizio + 200, tardi => {
            const chi = d.vincitore === v.io ? io.o : lui.o, perso = chi === io.o ? lui.o : io.o;
            if (!tardi) (piede ? perso : chi)?.anima(piede ? 'piede' : 'sparo-dx');
          });
          passi.a(v.fase_inizio + 1100, tardi => {
            const vince = vinto ? io.o : lui.o, perde = vinto ? lui.o : io.o;
            vince?.aggiorna({ umore: 'felice' }).posa('esulta');
            perde?.aggiorna({ umore: 'triste' });
            if (piede) perde?.posa('piede'); else if (tardi) perde?.posa('morto'); else perde?.anima('muori').then(() => perde.posa('morto'));
            const mio = d.spari?.[v.io], t = !piede && mio && d.segnale_at ? `${((mio - d.segnale_at) / 1000).toFixed(2).replace('.', ',')} secondi` : '';
            fascia.hidden = false;
            fascia.className = `fascia ${vinto ? 'bene' : 'male'}`;
            testo(titolo, vinto ? 'Hai vinto!' : piede ? 'Nel piede!' : 'Hai perso!');
            testo(sotto, d.per_caso ? 'Ha deciso la sorte' : vinto && piede ? `${nomeDi(v, altro)} si è sparato nel piede` : t);
            vibra(vinto ? [60, 40, 60, 40, 200] : [300]);
          });
        }
      }
      disegna();
    },
    smonta() { passi.via(); io.via(); lui.via(); },
  };
}

// chi guarda il duello
export function vistaTifo() {
  const a = posto('io'), b = posto('lui'), titolo = h('h1', { class: 'titolo' }, 'Duello!');
  const el = h('section', { class: 'duello tifo' }, h('header', {}, h('span')), titolo,
    h('div', { class: 'scena' }, h('div', { class: 'terrazza' }), b.el, a.el, h('i', { class: 'vs' }, 'VS')),
    h('footer', {}, guardaTv('Fai il tifo!')));
  for (const p of [a, b]) p.el.addEventListener('click', () => { p.o?.anima('esulta'); vibra(20); });
  return {
    el,
    aggiorna(v) {
      const d = v.partita.duello || {}, fatto = v.fase === 'duello_esito';
      testo(titolo, fatto && d.vincitore ? `Vince ${nomeDi(v, d.vincitore)}!` : 'Duello!');
      for (const [p, id, sp] of [[a, d.a, false], [b, d.b, true]]) {
        const o = p.metti(trova(v, id), { cuori: null, contaShot: false, nome: true, specchio: sp, umore: !fatto ? 'normale' : id === d.vincitore ? 'felice' : 'triste' });
        o?.posa(!fatto ? 'fondina' : id === d.vincitore ? 'esulta' : d.anticipo ? 'piede' : 'morto');
      }
    },
    smonta() { a.via(); b.via(); },
  };
}

// ---------------------------------------------------------------- fine partita (vincitore, attesa del premio, scena del premio)
export function vistaFinale() {
  const p = posto('solo'), titolo = h('h1', { class: 'titolo' }), sotto = h('p', { class: 'sotto' }), segno = h('div', { class: 'segno' });
  const tv = guardaTv();
  const el = h('section', { class: 'finale' }, h('header', {}, h('span')), titolo, sotto, h('div', { class: 'scena' }, h('div', { class: 'raggi' }), h('div', { class: 'terrazza' }), p.el, segno), h('footer', {}, tv));
  const passi = scaletta(oraServer);
  let k = '';
  return {
    el,
    aggiorna(v) {
      const q = v.partita, me = giocatoreIo(v), vinto = q.vincitore === v.io, perso = (q.perdenti || []).includes(v.io);
      const nk = `${v.fase}.${q.n}`, cambiata = nk !== k;
      k = nk;
      const pr = v.fase === 'premio_scena' ? q.premio || {} : null;
      const vittima = pr?.tipo === 'ruba' ? pr.bersaglio : null;
      // sul mio telefono ci sono io, se la cosa mi riguarda; altrimenti il protagonista
      const lato = q.gioco === 'fune' ? q.fune?.vince : null, squadra = !!lato && !!q.squadre?.[lato]?.includes(v.io);
      const id = vinto || (v.fase === 'vincitore' && (perso || squadra)) || vittima === v.io ? v.io : q.vincitore;
      const g = trova(v, id) || me;
      const festa = id === q.vincitore || (v.fase === 'vincitore' && squadra);
      el.classList.toggle('festa', festa);
      if (cambiata) passi.via();
      const o = p.metti(g, { cuori: g.cuori, contaShot: true, nome: true, umore: festa ? 'felice' : 'triste' });
      if (!cambiata) return;
      segno.replaceChildren();
      testo(sotto, '');
      if (v.fase === 'vincitore') {
        testo(titolo, lato ? (squadra ? 'Avete vinto!' : `Vince il ${lato === 'a' ? 'Pandoro' : 'Panettone'}!`) : vinto ? 'Hai vinto!' : `Vince ${nomeDi(v, q.vincitore)}!`);
        if (lato && squadra) testo(sotto, vinto ? 'Sei il più preciso: scegli tu' : `Il più preciso: ${nomeDi(v, q.vincitore)}`);
        o.posa(vinto || !perso ? 'esulta' : 'triste');
        if (perso) {
          testo(sotto, me.cuori === 0 ? 'Finiti i cuori: shot!' : 'Perdi un cuore');
          passi.a(v.fase_inizio + 700, tardi => { if (!tardi) { o.anima('perde-cuore'); vibra([80, 60, 160]); } });
        } else if (vinto) vibra([60, 40, 60, 40, 200]);
      } else if (v.fase === 'premio') {
        testo(titolo, `Sceglie ${nomeDi(v, q.vincitore)}`); testo(sotto, 'Acqua o ciabatta?'); o.posa('esulta');
        segno.append(icona('acqua'), icona('ciabatta'));
      } else if (pr.tipo === 'acqua') {
        testo(titolo, 'Un bicchiere d’acqua'); testo(sotto, vinto ? 'Riprendi un cuore' : '');
        o.posa('beve-acqua'); segno.append(icona('acqua'));
        passi.a(v.fase_inizio + 1500, tardi => { if (!tardi) o.anima('prende-cuore'); });
      } else if (pr.tipo === 'ruba') {
        const mia = vittima === v.io;
        testo(titolo, mia ? 'Ciabatta!' : `Ciabatta a ${nomeDi(v, vittima)}!`);
        testo(sotto, mia ? (me.cuori === 0 ? 'Finiti i cuori: shot!' : 'Perdi un cuore') : '');
        o.posa(mia ? 'triste' : 'fermo');
        segno.append(icona('ciabatta', 'vola'));
        passi.a(v.fase_inizio + (mia ? 2600 : 900), tardi => {
          if (tardi) return;
          if (mia) { vibra([250]); o.anima('colpito').then(() => o.anima('perde-cuore')); } else o.anima('lancia');
        });
      } else { testo(titolo, 'Nessun premio'); o.posa('fermo'); }
      testo(tv.lastChild, 'Guarda la TV');
    },
    smonta() { passi.via(); p.via(); },
  };
}

// ---------------------------------------------------------------- premio (solo il vincitore)
export function vistaPremio(ctx) {
  const conto = anello(), corpo = h('div', { class: 'corpo' }), titolo = h('h1', { class: 'titolo' }, 'Scegli il premio');
  const indietro = h('button', { class: 'tondo indietro', 'aria-label': 'Indietro' }, icona('freccia'));
  const el = h('section', { class: 'premio' }, h('header', {}, indietro, conto, h('span', { class: 'postocorona' })), titolo, corpo);
  let v = null, fatto = false;
  const manda = unaVolta(async (tipo, id = null) => {
    el.classList.add('occupata'); vibra(40);
    let r = null;
    while (v?.fase === 'premio' && el.isConnected) {      // insiste se la rete cade
      try { r = await chiama('premio', { p_token: ctx.app.token, p_tipo: tipo, p_bersaglio: id }, { attesa: 3000 }); break; } catch { await dorme(300); }
    }
    el.classList.remove('occupata');
    if (r?.ok) fatto = true;
    else if (r?.errore === 'token') ctx.tokenPerso();
    else if (r && r.errore !== 'fase') ctx.toast(r.messaggio || 'Riprova');
    ctx.subito();
  });
  const acqua = h('button', { class: 'dono acqua', onclick: () => manda('acqua') }, icona('acqua'), h('b', {}, 'Acqua'), h('span', {}, '+1', icona('cuore')));
  const ruba = h('button', { class: 'dono ruba', onclick: () => vai(true) }, icona('ciabatta'), h('b', {}, 'Ciabatta'), h('span', {}, '−1', icona('cuore')));
  const doni = h('div', { class: 'doni' }, acqua, ruba);
  const vittime = h('div', { class: 'griglia scorri' });
  function vai(scelta) {
    indietro.hidden = !scelta;
    testo(titolo, scelta ? 'A chi?' : 'Scegli il premio');
    corpo.replaceChildren(scelta ? vittime : doni);
  }
  indietro.addEventListener('click', () => vai(false));
  vai(false);
  async function colpisci(g) {
    if (!g.cuori) return vibra([15, 30, 15]);
    const si = await ctx.conferma({ faccia: g, umore: 'triste', titolo: `Ciabatta a ${g.nick}?`, si: 'Lancia!', no: 'No', nomeIcona: 'ciabatta', legata: true });
    if (si && v?.fase === 'premio') manda('ruba', g.id);
  }
  return {
    el,
    aggiorna(nuova) {
      v = nuova;
      const me = giocatoreIo(v);
      acqua.disabled = me.cuori >= 3;
      const altri = v.giocatori.filter(g => g.id !== v.io && !g.uscito && (v.partita?.gioco !== 'fune' || v.partita.perdenti?.includes(g.id)));
      ruba.disabled = !altri.some(g => g.cuori > 0);
      lista(vittime, altri, g => g.id, g => {
        const b = h('button', { class: 'carta-avatar' }, faccia(g), h('b', { class: 'nome' }), cuori(g.cuori));
        b.addEventListener('click', () => colpisci(b._g));
        return b;
      }, (n, g) => {
        n._g = g; n.firstChild.metti(g); testo(n.children[1], g.nick); n.lastChild.metti(g.cuori);
        n.classList.toggle('preso', !g.cuori);
      });
    },
    battito(ora) { if (v) conto.metti(v.pausa || fatto || !v.fase_fine ? null : v.fase_fine - ora, v.fase_fine - v.fase_inizio); },
  };
}
