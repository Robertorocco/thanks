// Prova di carico: 16 telefoni + TV + host caotico, rete cattiva, cadute, ricariche, doppi tocchi. Controlla di continuo gli invarianti.
//   node carico.mjs [--minuti=3] [--giocatori=16] [--ritardo=150] [--perdite=5] [--lento] [--ordinato] [--martello]
//   --lento = durate vere (predefinito: corte)   --ordinato = host che non fa dispetti, rete buona
import { avvia, FESTA, CHIAVE } from './server.mjs';

const opz = Object.fromEntries(process.argv.slice(2).filter((a) => a.startsWith('--')).map((a) => { const [k, v] = a.slice(2).split('='); return [k, v ?? true]; }));
const MINUTI = Number(opz.minuti || 3), N = Number(opz.giocatori || 16), VELOCE = !opz.lento, ORDINATO = !!opz.ordinato;
const RITARDO = Number(opz.ritardo ?? (ORDINATO ? 40 : 150)), PERDITE = Number(opz.perdite ?? (ORDINATO ? 0 : 5));
const srv = await avvia({ porta: 0, veloce: VELOCE, avatar: N, ritardo: RITARDO, perdite: PERDITE });
const fine = Date.now() + MINUTI * 60000;
const T = VELOCE ? 0.16 : 1; // scala dei tempi umani
const MARTELLO = !!opz.martello; // tutti interrogano senza pause
const pausa = (ms) => new Promise((s) => setTimeout(s, ms));
const GIOCHI = opz.giochi ? opz.giochi.split(',') : ['007', 'fune', 'bandiere', 'frecce', 'mestolo', 'ritmo', 'quiz', 'corsa', 'disegno'], SFIDE = GIOCHI.slice(0).filter((g) => !['007', 'fune'].includes(g));
const caso = (p) => Math.random() < p, uno = (l) => l[Math.floor(Math.random() * l.length)];

const conta = { chiamate: 0, rete: 0, viste: 0, partite: 0, vinte: 0, annullate: 0, ricariche: 0, cadute: 0, host: {}, errori: {}, fasi: {} };
const guai = new Map();
const guaio = (t, extra) => { if (!guai.has(t)) { guai.set(t, 0); console.error('INVARIANTE VIOLATO:', t, extra ? JSON.stringify(extra).slice(0, 1500) : ''); } guai.set(t, guai.get(t) + 1); };
const tempi = [];     // latenza misurata nel database (giro completo RPC senza la rete finta)
const grezza = srv.grezza;

async function http(nome, dati, attesa = 6000) {
  conta.chiamate++;
  let r;
  try { r = await fetch(`${srv.url}/rest/v1/rpc/${nome}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(dati), signal: AbortSignal.timeout(attesa) }); }
  catch { conta.rete++; return null; }
  const j = await r.json();
  if (r.status !== 200) { guaio(`HTTP ${r.status} da ${nome}`, j); return null; }
  if (!j.ok) { conta.errori[j.errore] = (conta.errori[j.errore] || 0) + 1; if (j.messaggio?.startsWith('Qualcosa')) guaio(`errore interno in ${nome}`, j); }
  return j;
}

// ---- controlli su ogni vista
const perVer = new Map(); let nMax = 0;
const vinte = new Set();
function controlla(v, chi) {
  conta.viste++;
  if (v.uguale) return;
  conta.fasi[v.fase] = (conta.fasi[v.fase] || 0) + 1;
  // stessa ver = stessa vista per tutti, tranne io / mia_scelta / segnale_at
  const p = v.partita;
  const comune = JSON.stringify({ ...v, ora: 0, io: 0, partita: p && { ...p, mia_scelta: 0, mio_tiro: 0, mio_numero: undefined, idee: undefined, scelte: undefined, segreto: undefined, duello: p.duello && { ...p.duello, segnale_at: v.fase === 'duello_attesa' ? 0 : p.duello.segnale_at } } });
  if (!perVer.has(v.ver)) perVer.set(v.ver, comune); else if (perVer.get(v.ver) !== comune) guaio('viste diverse con la stessa ver', [perVer.get(v.ver), comune]);
  if (perVer.size > 4000) for (const k of perVer.keys()) { perVer.delete(k); if (perVer.size < 3000) break; }
  for (const g of v.giocatori) { if (!(g.cuori >= 0 && g.cuori <= 3)) guaio('cuori fuori da 0..3', g); if (g.deve_bere !== (g.cuori === 0)) guaio('deve_bere incoerente', g); }
  const ids = v.giocatori.map((g) => g.id); if (new Set(ids).size !== ids.length) guaio('giocatori doppi');
  if ((v.fase === 'lobby') !== (p === null)) guaio('partita e lobby incoerenti', v.fase);
  if (v.fase === 'lobby') { if (v.pausa || v.fase_fine !== null) guaio('lobby con pausa o scadenza'); return; }
  if (!(v.fase_fine >= v.fase_inizio)) guaio('fase_fine prima di fase_inizio', [v.fase, v.fase_inizio, v.fase_fine]);
  if (!v.pausa && v.ora > v.fase_fine + 3000) guaio('stallo oltre fase_fine + 3 s', [v.fase, v.ora - v.fase_fine]);
  const c = p.cerchio, st = p.stato;
  if (new Set(c).size !== c.length) guaio('cerchio con doppioni', c);
  if ('_' in p) guaio('campi privati visibili');
  const vivi = Object.keys(st).filter((id) => st[id].vivo); if (vivi.length !== c.length || !c.every((id) => st[id]?.vivo)) guaio('cerchio diverso dai vivi', [c, vivi, v.fase]);
  for (const id of Object.keys(st)) { if (!ids.includes(id)) guaio('chi e\' in partita manca fra i giocatori', id); if (st[id].colpi < 0 || st[id].colpi > 6) guaio('colpi fuori da 0..6', st[id]); }
  if ((v.fase === 'esito') !== !!p.esito) guaio('esito fuori fase', v.fase);
  if (v.fase === 'scelta' && c.length < 3) guaio('scelta con meno di 3 vivi');
  if (v.fase.startsWith('duello') && !p.duello) guaio('duello mancante');
  if (['duello_passi', 'duello_attesa'].includes(v.fase) && c.length !== 2) guaio('duello non in due', c);
  if (p.esito) { const e = p.esito; const m = e.morti.map((x) => x.id); if (e.nullo && m.length) guaio('nullo con morti'); if (e.cerchio_prima.filter((x) => !m.includes(x)).join() !== c.join()) guaio('cerchio dopo esito sbagliato', e); }
  if (['vincitore', 'premio', 'premio_scena'].includes(v.fase)) { if (p.gioco === 'fune' ? !c.includes(p.vincitore) || !p.fune.vince : c.length !== 1 || c[0] !== p.vincitore) guaio('vincitore non e\' l\'ultimo vivo', [c, p.vincitore]); if (p.perdenti.includes(p.vincitore)) guaio('vincitore fra i perdenti'); }
  if (v.fase === 'premio_scena' && !p.premio) guaio('scena senza premio');
  if (chi !== null && v.fase === 'duello_attesa' && p.duello.segnale_at) guaio('segnale visto da un telefono');
  if (v.fase.startsWith('sfida')) {
    if (!SFIDE.includes(p.gioco) || !p.sfida || !(p.sfida.giro >= 1)) guaio('sfida senza dati', p); if (chi !== null && ('segreto' in p || 'scelte' in p)) guaio('segreto visto da un telefono');
    if ((['sfida_via', 'sfida_tema'].includes(v.fase) || (v.fase === 'sfida_voto' && p.gioco !== 'disegno')) !== !p.sfida.dati || (v.fase === 'sfida_esito') !== !!p.sfida.esito) guaio('sfida fuori fase', [v.fase, p.sfida]); if (v.fase === 'sfida' && chi === null && p.gioco !== 'disegno' && !p.segreto) guaio('la TV non sa la risposta');
    if ('idee' in p && !(v.fase === 'sfida_tema' && chi === p.disegno.sceglie)) guaio('idee viste da chi non sceglie');
    if (v.fase === 'sfida_esito') { const e = p.sfida.esito; if (e.fuori.some((x) => c.includes(x)) || c.some((x) => !e.prima.includes(x)) || (e.fuori.length && e.fuori.length === e.prima.length)) guaio('esito della sfida sbagliato', [e, c]); }
    if (p.gioco === 'quiz') { const q = p.quiz; if (v.fase === 'sfida_voto' && (q.topics.length !== 2 || q.topics[0] === q.topics[1] || q.topics.some((x) => q.fatti.includes(x)))) guaio('voto del quiz sbagliato', q); if (p.sfida.giro > 6) guaio('quiz troppo lungo', p.sfida); if (v.fase === 'sfida' && (new Set(p.sfida.dati.risposte).size !== 4 || p.sfida.dati.topic !== q.topic)) guaio('domanda rotta', p.sfida); if (v.fase === 'sfida_esito' && Object.values(p.sfida.esito.delta).some((x) => x < -25 || x > 100 || (x < 0 && x !== -25))) guaio('punti del quiz sbagliati', p.sfida.esito); if (v.fase === 'sfida_podio' && q.ordine.some((x, i) => i && q.punti[x] > q.punti[q.ordine[i - 1]])) guaio('classifica sbagliata', q); conta.quiz ??= {}; conta.quiz[v.fase] = (conta.quiz[v.fase] || 0) + 1; }
    if (p.gioco === 'corsa' && v.fase === 'sfida') for (const [id, g] of Object.entries(p.corsa.gare)) if (g.length !== 6 || g[1] < 0 || g[1] > p.sfida.dati.lunga) guaio('gara rotta', [id, g]);
    if (p.gioco === 'corsa' && v.fase === 'sfida_podio') { const q = p.corsa, t = q.ordine.map((x) => q.tempi[x] ?? 1e9); if (t.some((x, i) => i && x < t[i - 1])) guaio('ordine d\'arrivo sbagliato', q); conta.corse = (conta.corse || 0) + 1; }
    if (v.fase === 'sfida_esito') conta.sfide = (conta.sfide || 0) + 1;
  }
  if (p.gioco === 'fune') {
    const { a, b } = p.squadre, tutti = [...a, ...b];
    if (new Set(tutti).size !== tutti.length) guaio('giocatore in due squadre', p.squadre);
    if (['squadre', 'fune_via', 'fune', 'fune_esito'].includes(v.fase) && (!a.length || !b.length || [...tutti].sort().join() !== [...c].sort().join())) guaio('squadre diverse dal cerchio', [p.squadre, c]);
    if (Math.abs(p.fune.pos) > 1 || p.fune.vinte.a > 2 || p.fune.vinte.b > 2) guaio('fune fuori scala', p.fune);
    if (v.fase === 'vincitore') conta.funi = (conta.funi || 0) + 1;
  } else if (p.squadre || p.fune) guaio('resti di fune nel 007');
  if (p.n > nMax) nMax = p.n;
  if (p.vincitore) vinte.add(p.n);
}
// ver monotona per ogni client: una risposta lenta puo' arrivare dopo, ma il client fa una lettura alla volta
class Client {
  constructor(a) { this.a = a; this.token = null; this.ver = null; this.maxVer = 0; this.v = null; this.fatto = ''; this.chi = a?.id ?? null; }
  async leggi() {
    const r = await http('stato', { p_festa: FESTA, p_token: this.token, p_ver: this.ver }, 5000);
    if (!r) return null;
    if (!r.ok) { this.ver = null; return r; }
    if (r.ver < this.maxVer) guaio('ver torna indietro', [this.maxVer, r.ver]); this.maxVer = r.ver;
    controlla(r, this.chi);
    if (!r.uguale) { this.v = r; this.ver = r.ver; if (this.token && r.io !== this.chi) guaio('io sbagliato', [r.io, this.chi]); }
    return r;
  }
}

async function telefono(a) {
  const c = new Client(a);
  while (Date.now() < fine && !a.basta) {
    if (!c.token) {
      const r = await http('entra', { p_festa: FESTA, p_id: a.id, p_segreto: caso(0.8) ? a.segreto : null });
      if (caso(0.1)) http('entra', { p_festa: FESTA, p_id: a.id, p_segreto: a.segreto }); // doppio tocco: il token appena preso puo' decadere
      if (!r?.ok) { await pausa(500 + Math.random() * 1000); continue; }
      c.token = r.token; c.ver = null;
    }
    const r = await c.leggi();
    if (r && !r.ok) { if (r.errore === 'token') c.token = null; await pausa(300); continue; }
    if (r && c.v) agisci(c);
    // telefono in tasca, pagina ricaricata, uscita volontaria
    if (!ORDINATO) {
      if (caso(0.004)) { conta.cadute++; await pausa(3000 + Math.random() * 12000); }
      if (caso(0.004)) { conta.ricariche++; c.ver = null; c.v = null; if (caso(0.3)) c.token = null; }
      if (caso(0.0015)) { await http('esci', { p_token: c.token }); await pausa(1000 + Math.random() * 4000); }
    }
    let fra = 700; const manca = c.v?.fase_fine ? c.v.fase_fine - Date.now() + 40 + Math.random() * 120 : 0;
    if (manca > 0 && manca < fra) fra = manca;
    await pausa(MARTELLO ? 0 : VELOCE ? Math.min(fra, 250) : fra);
  }
}
async function agisci(c) {
  const v = c.v, p = v.partita, io = p?.stato?.[c.chi], io2 = v.giocatori.find((g) => g.id === c.chi);
  const doppio = async (nome, dati) => { const r = http(nome, dati); if (caso(0.25)) { await pausa(Math.random() * 150); await http(nome, dati); } return r; };
  if (io2?.deve_bere && caso(VELOCE ? 0.3 : 0.1)) doppio('bevuto', { p_token: c.token });
  const chiave = `${p?.n}/${p?.turno}/${v.fase}/${p?.duello?.giro}`; if (!p || c.fatto === chiave || v.pausa) return;
  if (v.fase === 'fune' && io?.vivo) {
    c.fatto = chiave + p.fune.seme; if (c.fatto === c.tirando) return; c.tirando = c.fatto;
    let punti = p.mio_tiro?.p || 0, tocchi = p.mio_tiro?.t || 0; const bravo = Math.random(), m = `${p.n}.${p.fune.manche}.${p.fune.seme}`;
    while (Date.now() < fine && c.v?.fase === 'fune' && c.v.partita.fune.seme === p.fune.seme) {
      tocchi++; punti += caso(0.05) ? -1.5 : bravo * Math.random();
      const r = await http('tira', { p_token: c.token, p_manche: m, p_punti: punti.toFixed(2), p_tocchi: tocchi, p_scivoli: 0 }); if (r && !r.ok) break;
      await pausa(600 * (VELOCE ? 0.4 : 1));
    }
    return;
  }
  if (v.fase === 'sfida_voto' && caso(0.8)) { const giro = `${p.n}.voto.${p.sfida.giro}`; if (c.fatto === giro) return; c.fatto = giro; await pausa(Math.random() * 6000 * T); doppio('sfida', { p_token: c.token, p_giro: `${p.n}.${p.sfida.giro}`, p_valore: p.gioco === 'disegno' ? Math.floor(Math.random() * p.disegno.quanti) : uno([0, 1]), p_t: 5 }); return; }
  if (v.fase === 'sfida_tema' && p.disegno.sceglie === c.chi && caso(0.8)) { const giro = `${p.n}.${p.sfida.giro}`; if (c.fatto === 'tema' + giro) return; c.fatto = 'tema' + giro; await pausa(Math.random() * 700); doppio('disegna', { p_token: c.token, p_giro: giro, p_cosa: 'tema', p_dato: uno(['', 'Un gatto 🐱', 'x'.repeat(300)]) }); return; }
  if (v.fase === 'sfida' && p.gioco === 'disegno' && io?.vivo) {
    const giro = `${p.n}.${p.sfida.giro}`; if (c.fatto === giro) return; c.fatto = giro; const q = (p_cosa, p_dato = null) => doppio('disegna', { p_token: c.token, p_giro: giro, p_cosa, p_dato });
    for (let k = 0; k < 3; k++) { await pausa(Math.random() * 1200 * T); if (caso(0.9)) await q('disegno', 'data:image/png;base64,iVBORw0KGgo' + 'A'.repeat(4 * Math.floor(8000 + Math.random() * 8000)) + '='); }
    if (caso(0.7)) await q('finito'); if (caso(0.1)) await q('riapri'); return;
  }
  if (v.fase === 'sfida' && p.gioco === 'corsa' && io?.vivo) {
    const giro = `${p.n}.${p.sfida.dati.seme}`; if (c.fatto === giro) return; c.fatto = giro; const d = p.sfida.dati, passo = 9 + Math.random() * 7; let arrivo = null;
    while (Date.now() < fine && c.v?.fase === 'sfida' && c.v.partita.sfida.dati?.seme === d.seme) {
      const t = Date.now() - v.fase_inizio - d.da, x = Math.min(d.lunga, Math.max(0, t) / 1000 * passo); if (x >= d.lunga) arrivo ??= Math.round(d.lunga / passo * 1000);
      const r = await http('corri', { p_token: c.token, p_giro: giro, p_gara: [t, x, t > 0 ? passo : 0, -99, -99, 0, arrivo] }); if (r && !r.ok) break; if (r && arrivo != null) break; await pausa(200);
    }
    return;
  }
  if (v.fase === 'sfida' && p.gioco === 'quiz' && io?.vivo) { const giro = `${p.n}.${p.sfida.giro}`; if (c.fatto === giro) return; c.fatto = giro; if (caso(0.1)) return; const da = p.sfida.dati.da; await pausa(da + Math.random() * 9000 * T); doppio('sfida', { p_token: c.token, p_giro: giro, p_valore: uno([0, 1, 2, 3, 4]), p_t: Date.now() - v.fase_inizio }); return; }
  if (v.fase === 'sfida' && io?.vivo && caso(0.93)) {
    const giro = `${p.n}.${p.sfida.giro}`; if (c.fatto === giro) return; c.fatto = giro; const x = tv.v?.partita?.segreto || {}, d = p.sfida.dati, m = (valore, t) => doppio('sfida', { p_token: c.token, p_giro: giro, p_valore: valore, p_t: t });
    if (p.gioco === 'mestolo') { m(1, 10); await pausa((1500 + Math.random() * 7000) * T); m(0, Date.now() - v.fase_inizio); return; }
    if (p.gioco === 'ritmo') { await pausa(Math.max(0, v.fase_fine - Date.now() - 150)); m(Math.floor(Math.random() * 10000), 5); return; }
    await pausa(((x.at || 0) + (d.da || 0) / T) * (p.gioco === 'bandiere' ? 1 : T) + Math.random() * 1800 * T); m(caso(0.8) && x.giusto != null ? x.giusto : Math.floor(Math.random() * 5), Date.now() - v.fase_inizio); return;
  }
  if (v.fase === 'scelta' && io?.vivo && caso(0.93)) {
    c.fatto = chiave; await pausa(Math.random() * 5200 * T);
    const mossa = () => { const s = io.colpi > 0 && caso(0.6); return { p_token: c.token, p_turno: p.turno, p_azione: s ? 'spara' : caso(0.6) || io.scudi >= 2 ? 'ricarica' : 'scudo', p_lato: s ? uno(['sx', 'dx']) : null }; };
    doppio('scegli', mossa()); if (caso(0.15)) { await pausa(300 * T); http('scegli', mossa()); }
  } else if (v.fase === 'duello_passi' && io?.vivo && caso(0.05)) { c.fatto = chiave; await pausa(Math.random() * 6000 * T); doppio('spara_duello', { p_token: c.token, p_t: Date.now() + Math.random() }); }
  else if (v.fase === 'duello_attesa' && io?.vivo) {
    c.fatto = chiave; if (caso(0.15)) return;
    const visto = tv.v; const s = visto?.fase === 'duello_attesa' ? visto.partita.duello.segnale_at : Date.now() + 1000;
    await pausa(Math.max(0, s - Date.now()) + (150 + Math.random() * 500) * (VELOCE ? 0.5 : 1)); doppio('spara_duello', { p_token: c.token, p_t: Date.now() + Math.random() });
  } else if (v.fase === 'premio' && p.vincitore === c.chi && caso(0.9)) {
    c.fatto = chiave; await pausa(Math.random() * 4000 * T); const ruba = caso(0.6);
    doppio('premio', { p_token: c.token, p_tipo: ruba ? 'ruba' : 'acqua', p_bersaglio: ruba ? uno(v.giocatori).id : null });
  }
}

const tv = new Client(null);
async function televisione() {
  while (Date.now() < fine + 2000) {
    if (!ORDINATO && caso(0.002)) await pausa(5000); // TV ricaricata
    await tv.leggi();
    await pausa(VELOCE ? 150 : 400);
  }
}
const host = async (p_azione, p_dati = {}) => { conta.host[p_azione] = (conta.host[p_azione] || 0) + 1; return http('host', { p_chiave: CHIAVE, p_azione, p_dati }); };
async function ospite() {
  await pausa(3000);
  while (Date.now() < fine) {
    const v = tv.v;
    if (v?.fase === 'lobby') { host('avvia', { gioco: uno(GIOCHI), forza: caso(0.7) }); if (caso(0.3)) host('avvia', { gioco: uno(GIOCHI), forza: true }); }
    if (v?.pausa) await host('riprendi');
    if (!ORDINATO && v && caso(0.25)) {
      const a = uno(srv.avatar), id = a.id;
      const k = uno(['pausa', 'pausa', 'salta', 'salta', 'elimina', 'elimina', 'caccia', 'libera', 'cuori', 'shot', 'bevuto', 'bevuto_tutti', 'blocca', 'impostazioni', 'nascondi', 'annulla', 'elenco', 'cancella', 'nuova_serata']);
      if (k === 'annulla' && caso(0.6)) continue; if (k === 'nuova_serata' && caso(0.9)) continue;
      if (k === 'cancella') { // si cancella e si ricrea un avatar nuovo per quel telefono
        if (caso(0.5)) continue; await host(k, { id }); const F = 'data:image/jpeg;base64,/9j/4AAQ';
        let r = null; while (!r?.ok && Date.now() < fine) r = await http('crea_avatar', { p_festa: FESTA, p_nick: 'N' + Math.random().toString(36).slice(2, 10), p_sesso: 'f', p_normale: F, p_triste: F, p_felice: F, p_id: null, p_segreto: null });
        if (r?.ok) { a.id = r.id; a.segreto = r.segreto; a.nuovo?.(); }
      } else if (k === 'blocca' || k === 'nascondi') { await host(k, { id, valore: true }); await pausa(500); for (let r; !(r = await host(k, { id, valore: false })) && Date.now() < fine;) await pausa(100); }
      else await host(k, k === 'impostazioni' ? { perde: uno(['tutti', 'primo']), secondi_turno: uno([3, 5, 8]) } : k === 'cuori' ? { id, valore: Math.floor(Math.random() * 4) } : { id, valore: 3 });
      if (caso(0.2)) host(k === 'cancella' || k === 'nascondi' || k === 'blocca' ? 'elenco' : k, { id, valore: 2 });
    }
    await pausa(ORDINATO ? 1500 : 200 + Math.random() * 1200);
  }
}
// Sonda: latenza vera di `stato` (senza rete finta) e invarianti dal database
async function sonda() {
  let ultimaVer = 0;
  while (Date.now() < fine) {
    for (let i = 0; i < 4; i++) { const t = performance.now(); await grezza('stato', JSON.stringify({ p_festa: FESTA, p_token: null, p_ver: i % 2 ? ultimaVer : null })); tempi.push(performance.now() - t); await pausa(60); }
    const [r] = await srv.sql(`select ver::float8 ver, fase, pausa, (scadenza < capodanno.adesso() - 3000) stallo, (select count(*)::int from capodanno.tavolo) righe from capodanno.tavolo`);
    if (r.ver < ultimaVer) guaio('ver del database torna indietro'); ultimaVer = r.ver; if (r.righe !== 1) guaio('piu\' di una partita'); if (r.stallo && !r.pausa) guaio('scadenza ignorata per oltre 3 s', r);
    for (const e of await srv.sql('delete from capodanno.errori returning dove, cosa')) guaio(`errore annotato: ${e.dove}`, e);
  }
}
// un telefono per avatar; se l'host lo cancella il telefono passa all'avatar nuovo
const telefoni = srv.avatar.map(async (a) => { while (Date.now() < fine) { const q = { ...a }; let cambiato = false; a.nuovo = () => { cambiato = q.basta = true; }; await Promise.race([telefono(q), (async () => { while (!cambiato && Date.now() < fine) await pausa(200); })()]); } });
const inizio = Date.now();
await Promise.all([televisione(), ospite(), sonda(), ...telefoni]);

// ogni partita deve finire: niente azioni, solo la TV che guarda (e la pausa tolta)
await srv.rpc('host', { p_chiave: CHIAVE, p_azione: 'riprendi', p_dati: {} });
const t0 = Date.now(); let v;
do { v = await srv.rpc('stato', { p_festa: FESTA, p_token: null, p_ver: null }); await pausa(200); } while (v.fase !== 'lobby' && Date.now() - t0 < (VELOCE ? 30000 : 180000));
if (v.fase !== 'lobby') guaio('l\'ultima partita non finisce', v.fase);
for (const e of new Set(srv.statistiche.errori)) guaio('errore SQL al client', e);
tempi.sort((a, b) => a - b);
const q = (x) => tempi[Math.min(tempi.length - 1, Math.floor(tempi.length * x))]?.toFixed(1);
conta.partite = nMax; conta.vinte = vinte.size; conta.annullate = nMax - vinte.size;
console.log(JSON.stringify({ secondi: Math.round((Date.now() - inizio) / 1000), ...conta, chiamate_al_secondo: Math.round(srv.statistiche.chiamate / ((Date.now() - inizio) / 1000)),
  latenza_stato_ms: { n: tempi.length, media: (tempi.reduce((a, b) => a + b, 0) / tempi.length).toFixed(1), p50: q(0.5), p95: q(0.95), p99: q(0.99), max: q(1) },
  invarianti_violati: Object.fromEntries(guai) }, null, 1));
await srv.chiudi();
process.exit(guai.size ? 1 : 0);
