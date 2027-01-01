// Regole del gioco e casi difficili, contro un Postgres vero. Il tempo si fa passare spostando indietro gli orari nel database.
import { test, before, after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { avvia, FESTA, CHIAVE } from './server.mjs';

const FOTO = 'data:image/jpeg;base64,/9j/4AAQSkZJRg==';
let srv;
before(async () => { srv = await avvia({ porta: 0 }); });
after(async () => { await srv.chiudi(); });
beforeEach(async () => {
  await host('nuova_serata'); await dette();
  await host('impostazioni', { perde: 'tutti', secondi_turno: 5 });
  await srv.sql('delete from capodanno.avatar');
});

// cuori e shot gia' spiegati: i giochi partono dalla loro prima fase
const dette = () => srv.sql('update capodanno.config set regole_dette = true');

async function rpc(nome, dati = {}) {
  const [http, r] = await srv.grezza(nome, JSON.stringify(dati));
  assert.equal(http, 200, `${nome} ${JSON.stringify(dati).slice(0, 200)} -> ${http} ${JSON.stringify(r)}`);
  assert.equal(typeof r.ok, 'boolean');
  if (!r.ok) { assert.ok(r.errore && r.messaggio, JSON.stringify(r)); assert.notEqual(r.messaggio, 'Qualcosa è andato storto, riprova', nome); }
  return r;
}
const host = (p_azione, p_dati = {}) => rpc('host', { p_chiave: CHIAVE, p_azione, p_dati });
const crea = (p_nick, extra = {}) => rpc('crea_avatar', { p_festa: FESTA, p_nick, p_sesso: 'm', p_normale: FOTO, p_triste: FOTO, p_felice: FOTO, p_id: null, p_segreto: null, ...extra });
const stato = (g = null, p_ver = null) => rpc('stato', { p_festa: FESTA, p_token: g?.token ?? null, p_ver });
const no = (r, codice) => assert.deepEqual([r.ok, r.errore], [false, codice], JSON.stringify(r));
const si = (r) => { assert.equal(r.ok, true, JSON.stringify(r)); return r; };
async function entra(g) { const r = si(await rpc('entra', { p_festa: FESTA, p_id: g.id, p_segreto: g.segreto })); g.token = r.token; return g; }
async function gente(n) {
  const l = [];
  for (let i = 0; i < n; i++) { const r = si(await crea('G' + i)); l.push(await entra({ id: r.id, segreto: r.segreto, nick: 'G' + i })); }
  return l;
}
// Fa passare ms; di norma i telefoni collegati restano vivi.
async function passa(ms, { muti = [], tutti_muti = false } = {}) {
  await srv.sql(`update capodanno.tavolo set fase_inizio = fase_inizio - $1::bigint, fase_fine = fase_fine - $1::bigint, scadenza = scadenza - $1::bigint, pausa_da = pausa_da - $1::bigint,
    partita = case when partita is null or partita #>> '{_,inizio}' is null then partita else partita || jsonb_build_object('_', (partita->'_') || jsonb_build_object(
      'inizio', (partita #>> '{_,inizio}')::bigint - $1::bigint, 'segnale', (partita #>> '{_,segnale}')::bigint - $1::bigint,
      'spari', coalesce((select jsonb_object_agg(key, value::bigint - $1::bigint) from jsonb_each_text(partita #> '{_,spari}')), '{}'))) end`, [ms]);
  await srv.sql(`update capodanno.giocatore set entrato = entrato - $1, visto = case when $3 or id = any($2::uuid[]) then visto - $1 else visto end`, [ms, muti.map((g) => g.id), tutti_muti]);
}
const ora = async () => Number((await srv.sql('select capodanno.adesso() a'))[0].a);
const scegli = (g, v, p_azione, p_lato = null) => rpc('scegli', { p_token: g.token, p_turno: v.partita.turno, p_azione, p_lato });
const cuori = (v, g) => v.giocatori.find((x) => x.id === g.id)?.cuori;
const trova = (l, id) => l.find((g) => g.id === id);
// avvia e salta il raduno; restituisce i giocatori nell'ordine del cerchio
async function inizia(l, dati = { gioco: '007' }) {
  si(await host('avvia', dati)); let v = await stato();
  assert.equal(v.fase, 'raduno');
  si(await host('salta')); v = await stato();
  return { v, c: v.partita.cerchio.map((id) => trova(l, id)) };
}
// mosse: array in ordine di cerchio, es ['r','s','dx','sx',null]
async function turno(c, mosse) {
  let v = await stato(); assert.equal(v.fase, 'scelta');
  for (let i = 0; i < c.length; i++) {
    const m = mosse[i]; if (!m) continue;
    si(await scegli(c[i], v, { r: 'ricarica', s: 'scudo' }[m] || 'spara', ['dx', 'sx'].includes(m) ? m : null));
  }
  v = await stato();
  if (v.fase === 'scelta') { await passa(5000 + 701); v = await stato(); }
  return v;
}
const avanti = async () => { si(await host('salta')); return stato(); };
const colpi = (id, n) => srv.sql(`update capodanno.tavolo set partita = jsonb_set(partita, array['stato', $1::text, 'colpi'], to_jsonb($2::int))`, [id, n]);
async function duelloFinoAlSegnale() { // da duello_passi a segnale appena scattato
  await passa(8000); let v = await stato(); assert.equal(v.fase, 'duello_attesa');
  await passa(v.partita.duello.segnale_at - v.ora + 300); return stato();
}

test('avatar: creazione, modifica, nomi e foto ostili', async () => {
  no(await crea('Ciro', { p_festa: 'SBAGLIATA' }), 'festa'); no(await crea('Ciro', { p_festa: null }), 'festa');
  const a = si(await crea('  Ciro   Esposito '));
  no(await crea('ciro esposito'), 'nick'); no(await crea('CIRO ESPOSITO'), 'nick');
  for (const n of [null, '', '   ', '\t\n', 'x'.repeat(17), 'x'.repeat(1e6), '\u200b\u200b', '\u200d', '\u3164', '\u00a0', 12345678901234567890]) {
    const r = await crea(n); if (r.ok) assert.fail('accettato ' + JSON.stringify(n).slice(0, 50)); no(r, 'nick');
  }
  for (const n of ['🔥🔥🔥', '<img src=x>', "'; drop--", 'x'.repeat(16), '👨‍👩‍👧', 'Totò', '\u202Egniro', '%s\\', 'null']) si(await crea(n));
  no(await crea('TOTÒ'), 'nick');
  for (const s of [null, '', 'M', 'altro', 7]) no(await crea('Zed', { p_sesso: s }), 'dati');
  for (const f of [null, '', 'ciao', 'data:image/png;base64,AAAA', 'data:image/jpeg;base64,', 'data:image/jpeg;base64,<svg>', 'data:image/jpeg;base64,AA AA', 'data:image/jpeg;base64,AAAA"onerror', 'data:image/jpeg;base64,' + 'A'.repeat(200000)]) {
    no(await crea('Zed', { p_triste: f }), 'foto');
  }
  si(await crea('Grande', { p_normale: 'data:image/jpeg;base64,' + 'A'.repeat(199976) }));
  const lista = si(await rpc('lista_avatar', { p_festa: FESTA })).avatar;
  const c = lista.find((x) => x.id === a.id);
  assert.deepEqual(c, { id: a.id, nick: 'Ciro Esposito', sesso: 'm', foto_ver: 1, occupato: false });
  assert.ok(!lista.some((x) => x.nick.includes('\u202E')));
  // modifica: solo col segreto, foto null resta com'era
  const f2 = 'data:image/jpeg;base64,/9j/BBBB';
  no(await crea('Altro', { p_id: a.id, p_segreto: null }), 'dati');
  no(await crea('Altro', { p_id: a.id, p_segreto: a.id }), 'dati');
  no(await crea('Altro', { p_id: 'xx', p_segreto: 'yy' }), 'dati');
  no(await crea('Totò', { p_id: a.id, p_segreto: a.segreto }), 'nick');
  si(await crea('CIRO ESPOSITO', { p_id: a.id, p_segreto: a.segreto, p_normale: null, p_triste: null, p_felice: f2, p_sesso: 'f' }));
  const f = si(await rpc('foto', { p_festa: FESTA, p_id: a.id }));
  assert.deepEqual([f.foto_ver, f.normale, f.felice], [2, FOTO, f2]);
  no(await rpc('foto', { p_festa: FESTA, p_id: 'boh' }), 'dati'); no(await rpc('foto', { p_festa: 'no', p_id: a.id }), 'festa');
});

test('avatar: creazione ripetuta con lo stesso segreto = un solo avatar', async () => {
  const chiave = '3b1f0c52-7a56-4a0e-9d55-0a1b2c3d4e5f';
  const a = await crea('Ripetuto', { p_segreto: chiave }), b = await crea('Ripetuto', { p_segreto: chiave });
  assert.ok(a.ok && b.ok); assert.equal(a.id, b.id); assert.equal(b.segreto, chiave);
  await rpc('host', { p_chiave: 'host-di-prova', p_azione: 'cancella', p_dati: { id: a.id } });
});

test('avatar: al massimo 60', async () => {
  await srv.sql(`with a as (insert into capodanno.avatar (nick, sesso, normale, triste, felice) select 'n' || i, 'm', 'x', 'x', 'x' from generate_series(1, 60) i returning id) insert into capodanno.giocatore (id) select id from a`);
  no(await crea('Troppo'), 'dati');
});

test('valori ostili ovunque: mai un errore SQL', async () => {
  const [g] = await gente(1);
  const brutti = [null, '', 'x', '0', '-1', 1.5, 1e300, true, [], {}, '00000000-0000-0000-0000-000000000000', '{00000000-0000-0000-0000-000000000000}', "' or 1=1", 'x'.repeat(100000), '🔥', 'NaN', 'Infinity', '99999999999999999999999'];
  for (const b of brutti) {
    await rpc('stato', { p_festa: FESTA, p_token: g.token, p_ver: b }); await rpc('stato', { p_festa: b, p_token: b, p_ver: b });
    if (b !== null) no(await rpc('stato', { p_festa: FESTA, p_token: b, p_ver: null }), 'token');
    no(await rpc('entra', { p_festa: FESTA, p_id: b, p_segreto: b }), 'dati'); await rpc('esci', { p_token: b });
    no(await rpc('scegli', { p_token: b, p_turno: b, p_azione: b, p_lato: b }), 'token'); await rpc('scegli', { p_token: g.token, p_turno: b, p_azione: b, p_lato: b });
    no(await rpc('scegli', { p_token: g.token, p_turno: b, p_azione: 'scudo', p_lato: b }), 'fase');
    no(await rpc('spara_duello', { p_token: g.token, p_t: b }), 'fase'); no(await rpc('spara_duello', { p_token: b, p_t: b }), 'token');
    no(await rpc('premio', { p_token: g.token, p_tipo: b, p_bersaglio: b }), 'dati'); no(await rpc('premio', { p_token: g.token, p_tipo: 'ruba', p_bersaglio: b }), 'fase');
    no(await rpc('bevuto', { p_token: b }), 'token'); no(await rpc('bevuto', { p_token: g.token }), 'cuori');
    no(await rpc('host', { p_chiave: b, p_azione: 'avvia', p_dati: {} }), 'host'); no(await rpc('host', { p_chiave: CHIAVE, p_azione: b, p_dati: b }), 'dati');
    for (const az of ['elimina', 'caccia', 'libera', 'nascondi', 'cancella', 'cuori', 'shot', 'bevuto', 'blocca', 'impostazioni', 'avvia', 'pausa', 'riprendi', 'salta', 'annulla', 'bevuto_tutti']) {
      await host(az, b); await host(az, { id: b, valore: b, perde: b, secondi_turno: b, gioco: b, forza: b });
      if (['nascondi', 'cuori', 'shot'].includes(az)) await host(az, { id: g.id, valore: b });
    }
  }
  for (const n of ['lista_avatar', 'foto', 'entra', 'stato', 'crea_avatar', 'host', 'esci', 'scegli', 'spara_duello', 'premio', 'bevuto', 'tira', 'corri', 'disegna', 'disegno']) await rpc(n, {});
  assert.equal((await srv.sql('select count(*)::int n from capodanno.errori'))[0].n, 0);
});

test('permessi: anon vede solo le RPC del contratto', async () => {
  const r = await srv.sql(`select p.proname n from pg_proc p where has_function_privilege('anon', p.oid, 'execute') and p.pronamespace = 'capodanno'::regnamespace`);
  assert.deepEqual(r, []);
  assert.deepEqual(await srv.sql(`select relname from pg_class where relnamespace = 'capodanno'::regnamespace and relkind = 'r' and (not relrowsecurity
    or has_table_privilege('anon', oid, 'select,insert,update,delete') or has_table_privilege('authenticated', oid, 'select,insert,update,delete'))`), []);
  assert.equal((await srv.sql(`select has_schema_privilege('anon', 'capodanno', 'usage') u`))[0].u, false);
  const f = await srv.sql(`select proname n, prosecdef d, proconfig c from pg_proc where pronamespace = 'public'::regnamespace order by 1`);
  assert.deepEqual(f.map((x) => x.n), ['bevuto', 'corri', 'crea_avatar', 'disegna', 'disegno', 'entra', 'esci', 'foto', 'host', 'lista_avatar', 'premio', 'scegli', 'sfida', 'spara_duello', 'stato', 'tira']);
  for (const x of f) { assert.ok(x.d); assert.deepEqual(x.c, ['search_path=""']); }
});

test('lobby: ingresso, avatar occupato, ripresa, uscita, blocco, cuori conservati', async () => {
  const [a, b] = await gente(2);
  let v = await stato(a);
  assert.equal(v.io, a.id); assert.deepEqual(v.giocatori.map((g) => g.id), [a.id, b.id]); assert.equal(v.partita, null); assert.equal(v.fase, 'lobby');
  no(await rpc('entra', { p_festa: FESTA, p_id: a.id, p_segreto: null }), 'occupato');
  no(await rpc('entra', { p_festa: FESTA, p_id: a.id, p_segreto: b.segreto }), 'occupato');
  const vecchio = { ...a }; await entra(a);
  no(await stato(vecchio), 'token'); si(await stato(a));
  no(await rpc('scegli', { p_token: vecchio.token, p_turno: 1, p_azione: 'scudo' }), 'token');
  // risposta di `entra` persa: il token mai usato non blocca l'avatar per piu' di 3 s
  await rpc('entra', { p_festa: FESTA, p_id: b.id, p_segreto: b.segreto });
  no(await rpc('entra', { p_festa: FESTA, p_id: b.id }), 'occupato');
  await passa(3100); b.token = si(await rpc('entra', { p_festa: FESTA, p_id: b.id })).token; await stato(b);
  // telefono spento da 16 s: chiunque puo' prenderlo
  await passa(16000, { muti: [a] });
  assert.deepEqual((await rpc('lista_avatar', { p_festa: FESTA })).avatar.map((x) => x.occupato), [false, true]);
  a.token = si(await rpc('entra', { p_festa: FESTA, p_id: a.id })).token;
  assert.deepEqual((await stato()).giocatori.map((g) => g.id), [a.id, b.id], 'ordine stabile');
  // blocco
  si(await host('blocca', { valore: true })); assert.equal((await stato()).bloccata, true);
  const c = si(await crea('Tardi')); no(await rpc('entra', { p_festa: FESTA, p_id: c.id, p_segreto: c.segreto }), 'chiusa');
  await entra(a); si(await host('blocca', { valore: false }));
  // esci e rientra: niente cuori gratis
  si(await host('cuori', { id: a.id, valore: 1 })); si(await host('shot', { id: a.id, valore: 4 }));
  si(await rpc('esci', { p_token: a.token })); si(await rpc('esci', { p_token: a.token })); no(await stato(a), 'token');
  assert.equal((await stato()).giocatori.length, 1);
  await entra(a); v = await stato(); assert.deepEqual([cuori(v, a), v.giocatori.at(-1).shot], [1, 4]);
  // libera, caccia, nascondi, cancella
  si(await host('libera', { id: a.id })); no(await stato(a), 'token'); v = await stato(); assert.equal(trova(v.giocatori, a.id), undefined);
  a.token = si(await rpc('entra', { p_festa: FESTA, p_id: a.id })).token;
  si(await host('caccia', { id: a.id })); no(await stato(a), 'token'); assert.equal((await stato()).giocatori.length, 1);
  si(await host('nascondi', { id: a.id, valore: true }));
  assert.ok(!(await rpc('lista_avatar', { p_festa: FESTA })).avatar.some((x) => x.id === a.id)); assert.ok((await host('elenco')).avatar.find((x) => x.id === a.id).nascosto);
  no(await rpc('entra', { p_festa: FESTA, p_id: a.id, p_segreto: a.segreto }), 'dati');
  si(await host('cancella', { id: b.id })); no(await stato(b), 'token'); no(await rpc('foto', { p_festa: FESTA, p_id: b.id }), 'dati');
  si(await crea('G1')); // il nome torna libero
});

test('presenza: dopo 10 s di silenzio si sparisce dalla lobby (e si torna da soli), senza che nessuno comandi; le letture a vuoto non scrivono', async () => {
  const [a, b] = await gente(2);
  let v = await stato(a); await stato(b);
  assert.deepEqual(Object.keys(await stato(a, v.ver)).sort(), ['ok', 'ora', 'uguale', 'ver']);
  const prima = (await srv.sql('select xmin::text x, (select string_agg(xmin::text, \',\') from capodanno.giocatore) g from capodanno.tavolo'))[0];
  for (let i = 0; i < 20; i++) { await stato(a, v.ver); await stato(null); }
  assert.deepEqual((await srv.sql('select xmin::text x, (select string_agg(xmin::text, \',\') from capodanno.giocatore) g from capodanno.tavolo'))[0], prima);
  await passa(9500, { muti: [b] }); await stato(a); assert.equal((await stato()).giocatori.length, 2);
  await passa(700, { muti: [b] }); await stato(a);
  const w = await stato(null, v.ver); assert.ok(w.ver > v.ver); assert.deepEqual(w.giocatori.map((g) => g.id), [a.id]);
  const z = await stato(b); assert.ok(z.ver > w.ver); assert.equal(trova(z.giocatori, b.id).online, true); assert.equal((await stato()).giocatori.length, 2);
  // chi deve bere e sparisce non blocca gli altri, ma al ritorno deve ancora bere
  const d = await entra(si(await crea('Dora'))); si(await host('cuori', { id: b.id, valore: 0 })); no(await host('avvia'), 'shot'); await passa(10100, { muti: [b] }); await stato(a); await stato(d);
  si(await host('avvia')); assert.equal((await stato()).partita.cerchio.length, 2); si(await host('annulla')); assert.equal(trova((await stato(b)).giocatori, b.id).deve_bere, true);
});

test('le letture non aspettano chi tiene il lock', async () => {
  const [a] = await gente(1); await stato(a);
  const p = srv.sql(`begin; select 1 from capodanno.tavolo for update; select pg_sleep(0.6); commit`).catch(() => {});
  await new Promise((s) => setTimeout(s, 100));
  const t = Date.now(); await stato(a); await stato(null); assert.ok(Date.now() - t < 200); await p;
});

test('host: avvia, poca gente, chi deve bere, forza, doppio tocco', async () => {
  const [a, b, c] = await gente(3);
  no(await rpc('host', { p_chiave: 'x', p_azione: 'verifica', p_dati: {} }), 'host'); si(await host('verifica')); no(await host('boh'), 'dati');
  for (const x of ['pausa', 'riprendi', 'salta']) no(await host(x), 'fase');
  no(await host('elimina', { id: a.id }), 'fase'); si(await host('annulla'));
  no(await host('avvia', { gioco: 'altro' }), 'dati');
  si(await host('cuori', { id: a.id, valore: 0 }));
  let v = await stato(); assert.equal(trova(v.giocatori, a.id).deve_bere, true);
  no(await host('avvia', { gioco: '007' }), 'shot');
  si(await host('cuori', { id: b.id, valore: 0 })); no(await host('avvia', { gioco: '007', forza: true }), 'pochi');
  si(await rpc('bevuto', { p_token: b.token })); no(await rpc('bevuto', { p_token: b.token }), 'cuori');
  si(await host('avvia', { gioco: '007', forza: true })); no(await host('avvia', { gioco: '007', forza: true }), 'fase');
  v = await stato();
  assert.deepEqual([...v.partita.cerchio].sort(), [b.id, c.id].sort()); assert.equal(trova(v.giocatori, a.id).in_gioco, false);
  assert.deepEqual([cuori(v, b), trova(v.giocatori, b.id).shot], [3, 1]);
  assert.equal(v.fase_fine - v.fase_inizio, 13500); assert.equal(v.partita.n >= 1, true);
  const n = v.partita.n; si(await host('annulla')); si(await host('annulla')); v = await stato(); assert.equal(v.fase, 'lobby'); assert.equal(cuori(v, b), 3);
  si(await host('bevuto', { id: a.id })); no(await host('bevuto', { id: a.id }), 'cuori'); si(await host('cuori', { id: a.id, valore: 0 })); si(await host('bevuto_tutti')); si(await host('bevuto_tutti'));
  v = await stato(); assert.deepEqual([cuori(v, a), trova(v.giocatori, a.id).shot], [3, 2]);
  // chi ha il telefono spento non gioca
  await passa(20000, { muti: [c] }); await stato(a); await stato(b); si(await host('avvia')); v = await stato(); assert.equal(v.partita.cerchio.length, 2); assert.equal(v.partita.n, n + 1);
});

test('turno: ricarica, scudo, spari, morti, kill, cerchio, scelte nascoste', async () => {
  const l = await gente(5); let { v, c } = await inizia(l);
  assert.equal(v.fase, 'scelta'); assert.equal(v.partita.turno, 1); assert.equal(v.fase_fine - v.fase_inizio, 5000);
  no(await scegli(c[0], v, 'spara', 'dx'), 'colpi'); no(await scegli(c[0], v, 'spara', 'su'), 'dati'); no(await scegli(c[0], v, 'balla'), 'dati');
  no(await rpc('scegli', { p_token: c[0].token, p_turno: 2, p_azione: 'scudo' }), 'fase');
  // si cambia idea; gli altri vedono solo `scelto`
  const v0 = (await stato()).ver; si(await scegli(c[0], v, 'scudo')); si(await scegli(c[0], v, 'ricarica'));
  let w = await stato(c[0]); assert.ok(w.ver > v0); assert.equal(w.partita.mia_scelta.azione, 'ricarica');
  w = await stato(c[1]); assert.equal(w.partita.mia_scelta, null); assert.equal(w.partita.stato[c[0].id].scelto, true); assert.equal(w.partita.stato[c[1].id].scelto, false);
  assert.ok(!JSON.stringify(w).includes('ricarica')); assert.ok(!('_' in w.partita));
  v = await turno(c, ['r', 'r', 'r', 's', 'r']);
  assert.equal(v.fase, 'esito'); assert.equal(v.fase_fine - v.fase_inizio, 3500); assert.equal(v.partita.stato[c[0].id].colpi, 1); assert.equal(v.partita.stato[c[3].id].colpi, 0);
  no(await scegli(c[0], v, 'scudo'), 'fase'); si(await scegli(c[0], v, 'ricarica')); // doppio tocco
  v = await avanti(); assert.equal(v.partita.turno, 2); assert.equal(v.partita.esito, null);
  // c0 -> c1 (sta sparando a c2: muoiono entrambi), c2 ricarica, c3 scudo, c4 -> c3 (parato)
  v = await turno(c, ['dx', 'dx', 'r', 's', 'sx']);
  const e = v.partita.esito;
  assert.deepEqual(e.morti, [{ id: c[1].id, uccisori: [c[0].id], causa: 'sparo' }, { id: c[2].id, uccisori: [c[1].id], causa: 'sparo' }]);
  assert.deepEqual(e.azioni[c[4].id], { azione: 'spara', bersaglio: c[3].id });
  assert.deepEqual(e.cerchio_prima, c.map((g) => g.id)); assert.deepEqual(v.partita.cerchio, [c[0].id, c[3].id, c[4].id]);
  assert.equal(v.fase_fine - v.fase_inizio, 5000); assert.equal(e.nullo, false);
  assert.deepEqual([0, 1, 2, 3, 4].map((i) => v.partita.stato[c[i].id].kill), [1, 1, 0, 0, 0]);
  assert.deepEqual([0, 1, 2, 3, 4].map((i) => v.partita.stato[c[i].id].vivo), [true, false, false, true, true]);
  assert.deepEqual([0, 1, 4].map((i) => v.partita.stato[c[i].id].colpi), [0, 0, 0]);
  v = await avanti(); assert.equal(v.fase, 'scelta'); no(await scegli(c[1], v, 'scudo'), 'fase');
});

test('due sparano allo stesso: due kill; sei colpi al massimo; giro circolare', async () => {
  const l = await gente(4); let { v, c } = await inizia(l);
  await colpi(c[0].id, 1); await colpi(c[2].id, 1); await colpi(c[3].id, 6); v = await stato();
  no(await scegli(c[3], v, 'ricarica'), 'colpi');
  v = await turno(c, ['sx', 'r', 'dx', null]); // c0 a sinistra = c3, c2 a destra = c3
  assert.deepEqual(v.partita.esito.morti, [{ id: c[3].id, uccisori: [c[0].id, c[2].id], causa: 'sparo' }]);
  assert.equal(v.partita.stato[c[0].id].kill + v.partita.stato[c[2].id].kill, 2); assert.deepEqual(v.partita.esito.azioni[c[3].id], { azione: null, bersaglio: null });
});

test('due che si sparano a vicenda: i proiettili si annullano, un terzo colpisce lo stesso', async () => {
  const l = await gente(4); let { v, c } = await inizia(l); for (const g of c) await colpi(g.id, 2);
  v = await turno(c, ['dx', 'sx', 'r', 's']);
  assert.deepEqual(v.partita.esito.morti, []); assert.equal(v.partita.esito.nullo, false); assert.equal(v.fase_fine - v.fase_inizio, 3500);
  assert.deepEqual(c.map((g) => v.partita.stato[g.id].colpi), [1, 1, 3, 2]); assert.deepEqual(c.map((g) => v.partita.stato[g.id].kill), [0, 0, 0, 0]);
  v = await avanti(); v = await turno(c, ['dx', 'sx', 'sx', 'r']); // c2 spara a c1, che si sta scontrando con c0
  assert.deepEqual(v.partita.esito.morti, [{ id: c[1].id, uccisori: [c[2].id], causa: 'sparo' }]); assert.equal(v.partita.stato[c[0].id].kill, 0);
});

test('scudo: mai tre volte di fila', async () => {
  const l = await gente(3); let { v, c } = await inizia(l);
  await turno(c, ['s', 'r', 's']); await avanti(); await turno(c, ['s', 'r', 'r']); v = await avanti();
  assert.deepEqual(c.map((g) => v.partita.stato[g.id].scudi), [2, 0, 0]);
  si(await scegli(c[0], v, 'ricarica')); no(await scegli(c[0], v, 'scudo'), 'scudi'); assert.equal((await stato(c[0])).partita.mia_scelta.azione, 'ricarica');
  await turno(c, ['r', 's', 's']); v = await avanti(); si(await scegli(c[0], v, 'scudo'));
  // una partita cominciata prima di questa regola non ha il conto: si gioca lo stesso
  await srv.sql(`update capodanno.tavolo set partita = partita #- array['stato', $1::text, 'scudi']`, [c[1].id]); si(await scegli(c[1], v, 'scudo'));
});

test('tutti morti nello stesso turno: turno nullo', async () => {
  const l = await gente(3); let { v, c } = await inizia(l);
  for (const g of c) await colpi(g.id, 3);
  v = await turno(c, ['dx', 'dx', 'dx']);
  assert.equal(v.partita.esito.nullo, true); assert.deepEqual(v.partita.esito.morti, []); assert.equal(v.partita.cerchio.length, 3);
  assert.deepEqual(c.map((g) => v.partita.stato[g.id].colpi), [0, 0, 0]); assert.deepEqual(c.map((g) => v.partita.stato[g.id].kill), [0, 0, 0]);
  v = await avanti(); assert.equal(v.fase, 'scelta'); assert.equal(v.partita.turno, 2);
});

test('3 vivi con 2 morti: vince il terzo, cuori scalati una volta sola, premio acqua', async () => {
  const l = await gente(4); let { v, c } = await inizia(l);
  si(await host('cuori', { id: c[1].id, valore: 0 })); si(await host('cuori', { id: c[0].id, valore: 1 }));
  await colpi(c[0].id, 2); await colpi(c[2].id, 1); v = await turno(c, ['dx', null, 'dx', 'r']); // muoiono c1 e c3
  assert.equal(v.partita.cerchio.length, 2); v = await avanti(); assert.equal(v.fase, 'duello_passi'); si(await host('annulla'));
  const g = l.slice(0, 3); si(await rpc('esci', { p_token: l[3].token })); await host('cuori', { id: g[0].id, valore: 2 }); await host('cuori', { id: g[1].id, valore: 2 }); await host('cuori', { id: g[2].id, valore: 2 });
  ({ v, c } = await inizia(g)); await colpi(c[0].id, 1); await colpi(c[1].id, 1);
  v = await turno(c, ['dx', 'dx', 'r']); assert.equal(v.partita.esito.morti.length, 2); assert.deepEqual(v.partita.cerchio, [c[0].id]);
  v = await avanti(); assert.equal(v.fase, 'vincitore'); assert.equal(v.partita.vincitore, c[0].id); assert.deepEqual(v.partita.perdenti, [c[1].id, c[2].id]);
  assert.deepEqual(c.map((x) => cuori(v, x)), [2, 1, 1]); assert.equal(v.fase_fine - v.fase_inizio, 6000);
  no(await rpc('premio', { p_token: c[0].token, p_tipo: 'acqua' }), 'fase');
  v = await avanti(); assert.equal(v.fase, 'premio'); assert.equal(v.fase_fine - v.fase_inizio, 20000);
  no(await rpc('premio', { p_token: c[1].token, p_tipo: 'acqua' }), 'fase');
  si(await rpc('premio', { p_token: c[0].token, p_tipo: 'acqua' })); si(await rpc('premio', { p_token: c[0].token, p_tipo: 'acqua' }));
  v = await stato(); assert.equal(v.fase, 'premio_scena'); assert.equal(cuori(v, c[0]), 3); assert.deepEqual(v.partita.premio, { tipo: 'acqua', bersaglio: null }); assert.equal(v.fase_fine - v.fase_inizio, 6500);
  v = await avanti(); assert.equal(v.fase, 'lobby'); assert.equal(v.partita, null); assert.equal(v.fase_fine, null);
});

test('premio ruba: bersagli validi, doppio tocco, vittima a zero; tempo scaduto', async () => {
  const l = await gente(3); const vince = async () => { const r = await inizia(l); await colpi(r.c[0].id, 1); await colpi(r.c[1].id, 1); await turno(r.c, ['dx', 'dx', 'r']); await avanti(); r.v = await avanti(); return r; };
  let { v, c } = await vince(); assert.equal(v.fase, 'premio');
  no(await rpc('premio', { p_token: c[0].token, p_tipo: 'acqua' }), 'cuori'); no(await rpc('premio', { p_token: c[0].token, p_tipo: 'ruba', p_bersaglio: c[0].id }), 'bersaglio');
  no(await rpc('premio', { p_token: c[0].token, p_tipo: 'ruba', p_bersaglio: null }), 'bersaglio');
  await host('cuori', { id: c[2].id, valore: 0 }); no(await rpc('premio', { p_token: c[0].token, p_tipo: 'ruba', p_bersaglio: c[2].id }), 'bersaglio');
  await host('cuori', { id: c[1].id, valore: 1 });
  const d = await Promise.all([0, 1, 2].map(() => rpc('premio', { p_token: c[0].token, p_tipo: 'ruba', p_bersaglio: c[1].id }))); d.forEach(si);
  v = await stato(); assert.deepEqual(v.partita.premio, { tipo: 'ruba', bersaglio: c[1].id }); assert.equal(cuori(v, c[1]), 0); assert.equal(trova(v.giocatori, c[1].id).deve_bere, true);
  await avanti(); no(await host('avvia'), 'shot'); si(await host('bevuto_tutti'));
  // scaduto con 3 cuori -> nessuno (3 s)
  ({ v, c } = await vince()); await host('cuori', { id: c[0].id, valore: 3 }); await passa(20000); v = await stato();
  assert.deepEqual([v.fase, v.partita.premio.tipo, v.fase_fine - v.fase_inizio], ['premio_scena', 'nessuno', 3000]); await avanti();
  // scaduto con meno di 3 -> acqua
  await host('bevuto_tutti'); ({ v, c } = await vince()); await host('cuori', { id: c[0].id, valore: 1 }); await passa(20000); v = await stato();
  assert.equal(v.partita.premio.tipo, 'acqua'); assert.equal(cuori(v, c[0]), 2); await avanti();
  // niente da scegliere (vincitore a 3, gli altri a 0): si salta il premio
  await host('bevuto_tutti'); let r = await inizia(l); c = r.c; await colpi(c[0].id, 1); await colpi(c[1].id, 1); await turno(c, ['dx', 'dx', 'r']); await avanti();
  for (const [i, n] of [[0, 3], [1, 0], [2, 0]]) await host('cuori', { id: c[i].id, valore: n });
  v = await avanti(); assert.deepEqual([v.fase, v.partita.premio.tipo], ['premio_scena', 'nessuno']);
});

test('perde: primo', async () => {
  const l = await gente(4); si(await host('impostazioni', { perde: 'primo' })); no(await host('impostazioni', { secondi_turno: 2 }), 'dati'); no(await host('impostazioni', { perde: 'x' }), 'dati');
  si(await host('impostazioni', { secondi_turno: 8 }));
  let { v, c } = await inizia(l); assert.equal(v.fase_fine - v.fase_inizio, 8000); assert.deepEqual(v.impostazioni, { perde: 'primo', secondi_turno: 8 });
  await colpi(c[0].id, 1); await turno(c, ['dx', 'r', 'r', 'r']); await avanti(); const d = [c[0], c[2], c[3]];
  v = await turno(d, ['r', 'dx', 'dx']); // c2 -> c3, c3 -> c0
  assert.deepEqual(v.partita.cerchio, [c[2].id]); v = await avanti();
  assert.deepEqual(v.partita.perdenti, [c[1].id]); assert.deepEqual(c.map((g) => cuori(v, g)), [3, 2, 3, 3]);
});

test('scudi rotti dopo 5 turni senza morti', async () => {
  const l = await gente(3); let { v, c } = await inizia(l);
  for (let i = 1; i <= 5; i++) { assert.equal(v.partita.scudi_rotti, false, 'turno ' + i); await turno(c, [['r', 's', 's'], ['s', 'r', 'r'], ['s', 's', 's'], ['r', 's', 's'], ['s', 'r', 'r']][i - 1]); v = await avanti(); }
  assert.equal(v.partita.turno, 6); assert.equal(v.partita.scudi_rotti, true);
  v = await turno(c, ['dx', 's', 's']); assert.deepEqual(v.partita.esito.morti.map((m) => m.id), [c[1].id]); assert.equal(v.partita.scudi_rotti, true);
  assert.equal(v.partita.esito.azioni[c[1].id].azione, 'scudo');
});

test('sonno: tre turni senza scegliere; se dormono tutti la partita e\' annullata', async () => {
  const l = await gente(4); let { v, c } = await inizia(l);
  await turno(c, ['s', 's', 's', null]); await avanti(); await turno(c, ['s', 's', 's', null]); await avanti(); await turno(c, ['r', 'r', null, 's']); await avanti();
  await turno(c, ['s', 's', 's', null]); await avanti(); await turno(c, ['s', 's', 's', null]); await avanti(); v = await turno(c, ['r', 'r', 'r', null]);
  assert.deepEqual(v.partita.esito.morti, [{ id: c[3].id, uccisori: [], causa: 'sonno' }]);
  await avanti(); const d = c.slice(0, 3);
  await turno(d, []); await avanti(); await turno(d, []); await avanti(); v = await turno(d, []);
  assert.equal(v.fase, 'lobby'); assert.deepEqual(v.giocatori.map((g) => g.cuori), [3, 3, 3, 3]);
});

test('chiusura del turno: subito se chi manca e\' offline, altrimenti tolleranza 700 ms', async () => {
  const l = await gente(4); let { v, c } = await inizia(l);
  await scegli(c[0], v, 'scudo'); await scegli(c[1], v, 'scudo'); await scegli(c[2], v, 'scudo');
  v = await stato(); assert.equal(v.fase, 'scelta');
  await passa(v.fase_fine - v.ora + 300); v = await stato(); assert.equal(v.fase, 'scelta', 'aspetta la tolleranza');
  si(await scegli(c[3], v, 'ricarica')); v = await stato(); assert.equal(v.fase, 'esito'); assert.equal(v.partita.stato[c[3].id].colpi, 1);
  v = await avanti(); await scegli(c[0], v, 'scudo'); await scegli(c[1], v, 'scudo'); await scegli(c[2], v, 'scudo');
  await srv.sql('update capodanno.giocatore set visto = visto - 10100 where id = $1', [c[3].id]);
  v = await stato(); assert.equal(v.fase, 'esito', 'chi cade non fa aspettare');
  // tutti offline ma TV accesa: niente raffica di turni
  v = await avanti(); await srv.sql('update capodanno.giocatore set visto = visto - 10100'); v = await stato(); assert.equal(v.fase, 'scelta'); assert.ok(v.giocatori.every((g) => !g.online));
  await passa(5050); v = await stato(); assert.equal(v.fase, 'esito');
  no(await scegli(c[0], v, 'scudo'), 'fase');
});

test('buco lungo: niente turni fantasma, la fase nuova parte da adesso', async () => {
  const l = await gente(4); let { v, c } = await inizia(l); const t = v.partita.turno;
  await passa(120000, { tutti_muti: true });
  v = await stato(c[0]); assert.equal(v.fase, 'esito'); assert.equal(v.partita.turno, t); assert.ok(v.ora - v.fase_inizio < 200, 'riparte da adesso');
  assert.ok(v.giocatori.every((g) => g.online), 'dopo un blackout tutti hanno qualche secondo per tornare');
  await passa(60000, { tutti_muti: true }); v = await stato(); assert.equal(v.fase, 'scelta'); assert.equal(v.partita.turno, t + 1); assert.ok(v.fase_fine - v.ora > 4800);
  // ritardi piccoli: si recuperano piu' scadenze in una chiamata senza spostare l'orologio
  await srv.sql(`update capodanno.config set durate = durate || '{"raduno":100,"passi":100}'`); si(await host('annulla'));
  for (const g of l.slice(2)) await rpc('esci', { p_token: g.token });
  si(await host('avvia')); const a = await stato(); await passa(250); v = await stato();
  assert.equal(v.fase, 'duello_attesa'); assert.ok(Math.abs(v.fase_inizio - (a.fase_inizio - 250 + 200)) <= 1);
  await srv.sql(`update capodanno.config set durate = durate || '{"raduno":5000,"passi":8000}'`);
});

test('sedici client nello stesso istante: un solo avanzamento', async () => {
  const l = await gente(16); let { v, c } = await inizia(l);
  for (let k = 0; k < 6; k++) {
    const t = v.partita.turno, f = v.fase; if (f === 'scelta') await scegli(c[k], v, 'ricarica'); await passa(6000);
    const r = await Promise.all([...c, null, ...c].map((g) => stato(g)));
    for (const x of r) { assert.notEqual(x.fase, f); assert.equal(x.partita.turno, f === 'scelta' ? t : t + 1); assert.equal(x.fase_inizio, r[0].fase_inizio); }
    v = await stato();
  }
});

test('duello: vince il tempo minore, non la rete', async () => {
  const l = await gente(2); let { v, c } = await inizia(l);
  assert.equal(v.fase, 'duello_passi'); assert.equal(v.partita.duello.giro, 1); assert.deepEqual([v.partita.duello.a, v.partita.duello.b], c.map((g) => g.id));
  v = await duelloFinoAlSegnale(); const s = v.partita.duello.segnale_at; assert.ok(s > v.fase_inizio + 1999 && s <= v.fase_inizio + 7000);
  const w = await stato(c[0]); assert.equal(w.partita.duello.segnale_at, null, 'i telefoni non sanno il segnale'); assert.equal(w.fase_fine, w.fase_inizio + 15000); assert.ok(!JSON.stringify(w).includes(String(s)));
  si(await rpc('spara_duello', { p_token: c[0].token, p_t: s + 250.75 }));
  v = await stato(c[1]); assert.equal(v.fase, 'duello_attesa'); assert.deepEqual(v.partita.duello.spari, {});
  si(await rpc('spara_duello', { p_token: c[1].token, p_t: s + 200.25 })); si(await rpc('spara_duello', { p_token: c[1].token, p_t: s }));
  v = await stato(c[0]); const d = v.partita.duello;
  assert.equal(v.fase, 'duello_esito'); assert.equal(d.vincitore, c[1].id); assert.equal(d.perdente, c[0].id); assert.equal(d.anticipo, null); assert.equal(d.per_caso, false);
  assert.deepEqual(d.spari, { [c[0].id]: s + 250, [c[1].id]: s + 200 }); assert.equal(d.segnale_at, s);
  assert.deepEqual(v.partita.cerchio, [c[1].id]); assert.equal(v.partita.stato[c[1].id].kill, 1);
  v = await avanti(); assert.equal(v.fase, 'vincitore'); assert.deepEqual(c.map((g) => cuori(v, g)), [2, 3]);
});

test('duello: uno solo spara, si aspettano 1200 ms', async () => {
  const l = await gente(2); let { v, c } = await inizia(l); v = await duelloFinoAlSegnale();
  si(await rpc('spara_duello', { p_token: c[1].token, p_t: v.ora })); v = await stato(); assert.equal(v.fase, 'duello_attesa'); assert.ok(v.fase_fine - v.ora <= 1200);
  await passa(1201); v = await stato(); assert.equal(v.fase, 'duello_esito'); assert.equal(v.partita.duello.vincitore, c[1].id);
});

test('duello: anticipo nei passi, prima del segnale, e di tutti e due', async () => {
  const l = await gente(2); let { v, c } = await inizia(l); await passa(4000);
  si(await rpc('spara_duello', { p_token: c[0].token, p_t: await ora() })); await passa(1250); v = await stato();
  assert.equal(v.fase, 'duello_esito'); assert.equal(v.partita.duello.anticipo, c[0].id); assert.equal(v.partita.duello.vincitore, c[1].id); assert.equal(v.partita.duello.segnale_at, null); assert.equal(v.partita.stato[c[1].id].kill, 0);
  await host('annulla');
  // colpo alla fine dei passi: la decisione arriva dopo la fine della fase, senza passare ad `attesa`
  ({ v, c } = await inizia(l)); await passa(7900); si(await rpc('spara_duello', { p_token: c[1].token, p_t: await ora() })); await passa(600); v = await stato(); assert.equal(v.fase, 'duello_passi'); await passa(700); v = await stato(); assert.equal(v.partita.duello.anticipo, c[1].id);
  await host('annulla');
  ({ v, c } = await inizia(l)); await passa(8000); v = await stato(); await passa(v.partita.duello.segnale_at - v.ora - 700); const t = await ora();
  si(await rpc('spara_duello', { p_token: c[0].token, p_t: t - 100 })); si(await rpc('spara_duello', { p_token: c[1].token, p_t: t - 300 })); v = await stato();
  assert.equal(v.partita.duello.anticipo, c[1].id, 'perde chi ha anticipato per primo'); assert.equal(v.partita.duello.vincitore, c[0].id);
});

test('duello: tempi bugiardi limitati, colpo del giro prima non e\' anticipo, estraneo respinto', async () => {
  const l = await gente(3); si(await rpc('esci', { p_token: l[2].token })); let { v, c } = await inizia(l.slice(0, 2)); await entra(l[2]);
  no(await rpc('spara_duello', { p_token: l[2].token, p_t: 0 }), 'fase');
  v = await duelloFinoAlSegnale(); await passa(2000); v = await stato(); const s = v.partita.duello.segnale_at;
  si(await rpc('spara_duello', { p_token: c[0].token, p_t: 0 })); si(await rpc('spara_duello', { p_token: c[1].token, p_t: 9e14 })); v = await stato();
  const d = v.partita.duello; assert.ok(d.spari[c[0].id] >= s + 700 && d.spari[c[0].id] <= s + 1100, 'al massimo 1500 ms indietro'); assert.ok(d.spari[c[1].id] <= v.ora); assert.equal(d.vincitore, c[0].id);
  await host('annulla'); ({ v, c } = await inizia(l.slice(0, 2).concat(l[2]))); // ora in tre
  await host('elimina', { id: c[2].id }); v = await turno(c.slice(0, 2), ['s', 's']); v = await avanti(); assert.equal(v.fase, 'duello_passi');
  v = await duelloFinoAlSegnale(); await passa(8000); v = await stato(); assert.deepEqual([v.fase, v.partita.duello.giro], ['duello_passi', 2]);
  no(await rpc('spara_duello', { p_token: c[0].token, p_t: v.fase_inizio - 200 }), 'fase');
  si(await rpc('spara_duello', { p_token: c[0].token, p_t: v.fase_inizio + 5 }));
});

test('duello: nessuno spara per tre volte, decide il caso', async () => {
  const l = await gente(2); let { v, c } = await inizia(l);
  for (const giro of [1, 2, 3]) { assert.equal(v.partita.duello.giro, giro); v = await duelloFinoAlSegnale(); await passa(8000); v = await stato(); }
  assert.equal(v.fase, 'duello_esito'); assert.equal(v.partita.duello.per_caso, true); assert.ok(c.some((g) => g.id === v.partita.duello.vincitore)); assert.deepEqual(v.partita.duello.spari, {});
});

test('chi esce a meta\' turno: resta nel cerchio fino all\'esito, perde il cuore, i vicini non cambiano', async () => {
  const l = await gente(4); let { v, c } = await inizia(l); await colpi(c[0].id, 1);
  si(await rpc('esci', { p_token: c[1].token })); v = await stato();
  assert.equal(v.partita.cerchio.length, 4); assert.equal(trova(v.giocatori, c[1].id).uscito, true); assert.equal(trova(v.giocatori, c[1].id).nick, c[1].nick);
  await entra(c[1]); no(await scegli(c[1], v, 'scudo'), 'fase');
  si(await scegli(c[0], v, 'scudo')); si(await scegli(c[2], v, 'scudo')); si(await scegli(c[3], v, 'scudo')); v = await stato();
  assert.equal(v.fase, 'esito'); assert.deepEqual(v.partita.esito.morti, [{ id: c[1].id, uccisori: [], causa: 'host' }]);
  // in esito esce un altro: restano in due, duello
  si(await host('elimina', { id: c[2].id })); no(await host('elimina', { id: c[1].id }), 'bersaglio'); v = await avanti(); assert.equal(v.fase, 'duello_passi');
  // esce uno dei due duellanti: l'altro vince subito
  si(await rpc('esci', { p_token: c[0].token })); v = await stato(); assert.equal(v.fase, 'vincitore'); assert.equal(v.partita.vincitore, c[3].id); assert.deepEqual(v.partita.perdenti, [c[1].id, c[2].id, c[0].id]);
  assert.equal(v.partita.duello.perdente, c[0].id); assert.deepEqual(c.map((g) => cuori(v, g)), [2, 2, 2, 3]);
  // il vincitore sparisce durante la proclamazione: niente attesa del premio
  si(await host('caccia', { id: c[3].id })); v = await avanti(); assert.deepEqual([v.fase, v.partita.premio.tipo], ['premio_scena', 'nessuno']); v = await avanti(); assert.equal(v.giocatori.length, 2);
});

test('escono tutti tranne uno: vince; escono tutti: annullata', async () => {
  const l = await gente(4); let { v, c } = await inizia(l);
  for (const g of c.slice(1)) si(await rpc('esci', { p_token: g.token })); v = await stato(); assert.equal(v.fase, 'esito'); assert.deepEqual(v.partita.cerchio, [c[0].id]); v = await avanti(); assert.equal(v.partita.vincitore, c[0].id);
  si(await host('annulla')); for (const g of c.slice(1)) await entra(g); ({ v, c } = await inizia(l));
  for (const g of c) si(await rpc('esci', { p_token: g.token })); v = await stato(); assert.equal(v.fase, 'esito'); v = await avanti(); assert.equal(v.fase, 'lobby'); assert.equal(v.giocatori.length, 0);
  for (const g of c) await entra(g); si(await host('avvia')); for (const g of c) si(await rpc('esci', { p_token: g.token })); v = await stato(); assert.equal(v.fase, 'raduno'); v = await avanti(); assert.equal(v.fase, 'lobby');
});

test('due soli giocatori, uno esce nel raduno: vince l\'altro', async () => {
  const l = await gente(2); si(await host('avvia')); si(await rpc('esci', { p_token: l[0].token })); const v = await avanti(); assert.equal(v.fase, 'vincitore'); assert.equal(v.partita.vincitore, l[1].id); assert.deepEqual(v.partita.perdenti, [l[0].id]);
});

test('cancella e caccia in ogni fase: partita coerente, avatar sparito al ritorno in lobby', async () => {
  const l = await gente(4); let { v, c } = await inizia(l);
  si(await host('cancella', { id: c[1].id })); no(await stato(c[1]), 'token'); v = await stato(); assert.ok(trova(v.giocatori, c[1].id), 'si disegna ancora'); si(await rpc('foto', { p_festa: FESTA, p_id: c[1].id }));
  assert.ok(!(await rpc('lista_avatar', { p_festa: FESTA })).avatar.some((x) => x.id === c[1].id)); no(await rpc('entra', { p_festa: FESTA, p_id: c[1].id, p_segreto: c[1].segreto }), 'dati');
  const nuovo = si(await crea(c[1].nick)); await colpi(c[0].id, 1); v = await stato();
  si(await scegli(c[0], v, 'spara', 'sx')); si(await scegli(c[2], v, 'ricarica')); si(await scegli(c[3], v, 'ricarica')); // c0 -> c3
  v = await stato(); assert.deepEqual(v.partita.esito.morti.map((m) => m.causa), ['host', 'sparo']); v = await avanti(); assert.equal(v.fase, 'duello_passi');
  si(await host('cancella', { id: c[2].id })); v = await stato(); assert.equal(v.partita.vincitore, c[0].id);
  v = await avanti(); assert.equal(v.fase, 'premio'); await host('cuori', { id: c[0].id, valore: 2 });
  si(await host('cancella', { id: c[0].id })); v = await stato(); assert.deepEqual([v.fase, v.partita.premio.tipo], ['premio_scena', 'nessuno']);
  v = await avanti(); assert.deepEqual(v.giocatori.map((g) => g.id), [c[3].id]);
  assert.deepEqual((await srv.sql('select id from capodanno.avatar order by nick')).map((x) => x.id).sort(), [c[3].id, nuovo.id].sort());
});

test('la vittima della ciabatta sparisce: prima non vale, dopo la scena resta', async () => {
  const l = await gente(4); si(await rpc('esci', { p_token: l[3].token })); let { v, c } = await inizia(l.slice(0, 3)); await entra(l[3]); // l3 spettatore
  await colpi(c[0].id, 1); await colpi(c[1].id, 1); await turno(c, ['dx', 'dx', 'r']); await avanti(); await avanti();
  si(await host('caccia', { id: c[1].id })); no(await rpc('premio', { p_token: c[0].token, p_tipo: 'ruba', p_bersaglio: c[1].id }), 'bersaglio');
  si(await rpc('premio', { p_token: c[0].token, p_tipo: 'ruba', p_bersaglio: l[3].id })); si(await host('caccia', { id: l[3].id }));
  v = await stato(); assert.ok(trova(v.giocatori, l[3].id)); assert.equal(cuori(v, l[3]), 2); v = await avanti(); assert.equal(v.giocatori.length, 2);
});

test('altro telefono riprende l\'avatar a partita in corso', async () => {
  const l = await gente(3); let { v, c } = await inizia(l); await scegli(c[0], v, 'ricarica'); const vecchio = { ...c[0] }; await entra(c[0]);
  no(await scegli(vecchio, v, 'scudo'), 'token'); v = await stato(c[0]); assert.equal(v.partita.mia_scelta.azione, 'ricarica'); assert.equal(trova(v.giocatori, c[0].id).in_gioco, true);
  si(await host('libera', { id: c[1].id })); no(await stato(c[1]), 'token'); si(await scegli(c[2], v, 'scudo')); v = await stato(); assert.equal(v.fase, 'esito', 'chi e\' staccato non fa aspettare'); assert.equal(v.partita.cerchio.length, 3);
});

test('pausa in ogni fase: il tempo si ferma e riparte da li\'', async () => {
  const l = await gente(3); si(await host('avvia')); let v = await stato();
  const prova = async (fase) => {
    v = await stato(); assert.equal(v.fase, fase); const manca = v.fase_fine - v.ora;
    si(await host('pausa')); si(await host('pausa')); await passa(60000); v = await stato(); assert.equal(v.fase, fase); assert.equal(v.pausa, true);
    if (fase === 'scelta') no(await scegli(c[0], v, 'scudo'), 'fase'); if (fase === 'premio') no(await rpc('premio', { p_token: l[0].token, p_tipo: 'acqua' }), 'fase');
    si(await host('riprendi')); si(await host('riprendi')); v = await stato(); assert.equal(v.pausa, false); assert.equal(v.fase, fase);
    if (fase.startsWith('duello_') && fase !== 'duello_esito') return; assert.ok(Math.abs(v.fase_fine - v.ora - manca) < 400, `${fase}: ${v.fase_fine - v.ora} invece di ${manca}`);
  };
  let c = v.partita.cerchio.map((id) => trova(l, id));
  await prova('raduno'); await avanti(); await scegli(c[0], v = await stato(), 'ricarica'); await prova('scelta'); assert.equal((await stato(c[0])).partita.mia_scelta.azione, 'ricarica');
  await turno(c, ['r', 'r', 'r']); await prova('esito'); await avanti(); await turno(c, ['dx', 'r', 's']); await avanti(); await prova('duello_passi');
  const d = [c[0], c[2]]; await duelloFinoAlSegnale(); si(await rpc('spara_duello', { p_token: d[0].token, p_t: await ora() })); si(await host('pausa')); no(await rpc('spara_duello', { p_token: d[1].token, p_t: 1 }), 'fase'); si(await host('riprendi'));
  v = await stato(); assert.equal(v.fase, 'duello_passi', 'riparte dai passi'); assert.equal(v.partita.duello.giro, 1); assert.ok(v.fase_fine - v.ora > 7800);
  v = await duelloFinoAlSegnale(); si(await rpc('spara_duello', { p_token: d[1].token, p_t: v.ora })); await passa(1201); await prova('duello_esito'); assert.equal(v.partita.duello.vincitore, d[1].id);
  await avanti(); await prova('vincitore'); await avanti(); await host('cuori', { id: d[1].id, valore: 2 }); await prova('premio'); si(await rpc('premio', { p_token: d[1].token, p_tipo: 'acqua' })); await prova('premio_scena'); await avanti(); no(await host('pausa'), 'fase');
});

test('in pausa: salta, elimina, uscite', async () => {
  const l = await gente(4); let { v, c } = await inizia(l); si(await host('pausa')); await passa(9000); v = await avanti(); assert.equal(v.fase, 'esito'); assert.equal(v.pausa, true);
  await passa(9000); si(await host('elimina', { id: c[0].id })); si(await rpc('esci', { p_token: c[1].token })); si(await host('riprendi')); v = await stato(); assert.equal(v.fase, 'esito'); assert.ok(v.fase_fine - v.ora > 3000);
  v = await avanti(); assert.equal(v.fase, 'duello_passi'); si(await host('pausa')); si(await host('caccia', { id: c[2].id })); v = await stato(); assert.deepEqual([v.fase, v.pausa], ['vincitore', true]); await passa(30000); assert.equal((await stato()).fase, 'vincitore');
  si(await host('riprendi')); v = await stato(); assert.equal(v.fase, 'vincitore'); assert.ok(v.fase_fine - v.ora > 5500); si(await host('pausa')); si(await host('annulla')); v = await stato(); assert.deepEqual([v.fase, v.pausa], ['lobby', false]);
});

test('annulla in ogni fase: si torna in lobby e nessuno perde cuori', async () => {
  const l = await gente(3);
  for (const fase of ['raduno', 'scelta', 'esito', 'duello_passi', 'duello_attesa', 'duello_esito', 'vincitore', 'premio']) {
    si(await host('avvia')); let v = await stato(); const c = v.partita.cerchio.map((id) => trova(l, id));
    if (v.fase !== fase) v = await avanti(); // scelta
    if (v.fase !== fase) { await colpi(c[0].id, 1); v = await turno(c, ['dx', 'r', 'r']); } // esito
    for (let i = 0; v.fase !== fase && i < 20; i++) { if (v.fase === 'duello_attesa') { await rpc('spara_duello', { p_token: c[0].token, p_t: null }); await passa(1201); v = await stato(); } else v = await avanti(); }
    assert.equal(v.fase, fase); if (fase === 'premio') assert.ok(v.giocatori.some((g) => g.cuori < 3));
    si(await host('annulla')); v = await stato(); assert.equal(v.fase, 'lobby'); assert.deepEqual(v.giocatori.map((g) => g.cuori), [3, 3, 3], fase);
  }
});

test('cuori mai sotto zero, vincitore senza telefono, spettatore', async () => {
  const l = await gente(3); let { v, c } = await inizia(l); const [, s] = [0, si(await crea('Spett'))]; const sp = await entra({ id: s.id, segreto: s.segreto });
  v = await stato(sp); assert.equal(trova(v.giocatori, sp.id).in_gioco, false); no(await scegli(sp, v, 'scudo'), 'fase');
  for (const g of c) await host('cuori', { id: g.id, valore: 0 }); await colpi(c[0].id, 1); await colpi(c[1].id, 1); await turno(c, ['dx', 'dx', 'r']); v = await avanti(); assert.deepEqual(c.map((g) => cuori(v, g)), [0, 0, 0]); assert.equal(cuori(v, sp), 3);
  v = await avanti(); await passa(20000, { muti: [c[0]] }); v = await stato(); assert.equal(v.partita.premio.tipo, 'acqua'); assert.equal(cuori(v, c[0]), 1);
  si(await host('annulla')); v = await stato(); assert.equal(cuori(v, c[0]), 1);
});

test('nuova serata: lobby vuota, avatar conservati', async () => {
  const l = await gente(3); await inizia(l); await host('shot', { id: l[0].id, valore: 5 }); const prima = (await stato()).ver; si(await host('nuova_serata')); const v = await stato();
  assert.ok(v.ver > prima); assert.deepEqual([v.fase, v.giocatori.length, v.partita], ['lobby', 0, null]); no(await stato(l[0]), 'token');
  assert.deepEqual((await host('elenco')).avatar.map((a) => [a.cuori, a.shot, a.in_lobby]), [[3, 0, false], [3, 0, false], [3, 0, false]]);
});

// ---------------------------------------------------------------- tiro alla fune
const chiave = (v) => `${v.partita.n}.${v.partita.fune.manche}.${v.partita.fune.seme}`;
const tira = (g, v, p, t = 20, s = 0) => rpc('tira', { p_token: g.token, p_manche: chiave(v), p_punti: p, p_tocchi: t, p_scivoli: s });
async function fune(l) { // fino alla prima manche; a e b = giocatori delle due squadre
  si(await host('avvia', { gioco: 'fune' })); let v = await stato(); assert.equal(v.fase, 'squadre');
  const a = v.partita.squadre.a.map((id) => trova(l, id)), b = v.partita.squadre.b.map((id) => trova(l, id));
  await avanti(); v = await avanti(); assert.equal(v.fase, 'fune'); return { v, a, b };
}
async function manche(a, b, vince = 'a') { // la squadra `vince` tira meglio
  let v = await stato(); while (v.fase !== 'fune') v = await avanti();
  await passa(20000); v = await stato();
  for (const g of a) await tira(g, v, vince === 'a' ? 20 : 1); for (const g of b) await tira(g, v, vince === 'b' ? 20 : 1);
  return stato();
}

test('fune: squadre a caso e pari, melodie tutte diverse per dieci manche, seme nuovo', async () => {
  const l = await gente(7), viste = new Set(), brani = [], semi = new Set();
  await srv.sql("update capodanno.config set brani = '{}'");
  for (let k = 0; k < 10; k++) {
    si(await host('avvia', { gioco: 'fune' })); let v = await stato(); const { a, b } = v.partita.squadre;
    assert.equal(Math.abs(a.length - b.length), 1); assert.equal(new Set([...a, ...b]).size, 7); viste.add([...a].sort().join());
    assert.deepEqual([...v.partita.cerchio].sort(), [...a, ...b].sort()); assert.equal('_' in v.partita, false);
    v = await avanti(); assert.equal(v.fase, 'fune_via'); brani.push(v.partita.fune.brano); semi.add(v.partita.fune.seme); si(await host('annulla'));
  }
  assert.ok(viste.size > 5); assert.equal(new Set(brani).size, 10); assert.equal(semi.size, 10);
  si(await host('avvia', { gioco: 'fune' })); const v = await avanti(); assert.notEqual(v.partita.fune.brano, brani.at(-1));
});
test('fune: al meglio di tre, cuori ai perdenti, premio al piu\' preciso, ruba solo agli avversari', async () => {
  const l = await gente(5); const { a, b } = await fune(l);
  let v = await manche(a, b, 'a'); assert.equal(v.fase, 'fune_esito'); assert.equal(v.partita.fune.vince, 'a'); assert.deepEqual(v.partita.fune.vinte, { a: 1, b: 0 });
  v = await manche(a, b, 'b'); assert.deepEqual(v.partita.fune.vinte, { a: 1, b: 1 }); assert.equal(v.partita.fune.vince, 'b');
  v = await avanti(); assert.equal(v.partita.fune.manche, 3); assert.equal(v.partita.fune.pos, 0); v = await avanti();
  await passa(20000); v = await stato(); await tira(a[1], v, 15); await tira(a[0], v, 30); v = await stato();
  assert.equal(v.fase, 'fune_esito'); v = await avanti(); assert.equal(v.fase, 'vincitore');
  assert.ok(a.some((g) => g.id === v.partita.vincitore)); assert.deepEqual([...v.partita.perdenti].sort(), b.map((g) => g.id).sort());
  for (const g of a) assert.equal(cuori(v, g), 3); for (const g of b) assert.equal(cuori(v, g), 2);
  const re = trova(l, v.partita.vincitore), amico = a.find((g) => g !== re); v = await avanti(); assert.equal(v.fase, 'premio');
  no(await rpc('premio', { p_token: re.token, p_tipo: 'ruba', p_bersaglio: amico.id }), 'bersaglio');
  si(await rpc('premio', { p_token: re.token, p_tipo: 'ruba', p_bersaglio: b[0].id })); v = await stato(); assert.equal(cuori(v, b[0]), 1);
  v = await avanti(); assert.equal(v.fase, 'lobby');
});
test('fune: il premio va a chi ha fatto piu\' punti in tutta la partita', async () => {
  const l = await gente(4); const { a, b } = await fune(l);
  for (let k = 0; k < 2; k++) { let v = await stato(); while (v.fase !== 'fune') v = await avanti(); await passa(9000); v = await stato(); await tira(b[0], v, 1); await tira(a[0], v, 4); await tira(a[1], v, 9); await passa(3000); await tira(a[1], v, 9, 41); v = await stato(); assert.equal(v.fase, 'fune_esito'); }
  assert.equal((await avanti()).partita.vincitore, a[1].id);
});
test('fune: messaggi vecchi, di un\'altra manche, assurdi, da estranei', async () => {
  const l = await gente(4); const { v, a, b } = await fune(l); await passa(5000);
  si(await tira(a[0], v, 3, 10)); si(await tira(a[0], v, 1, 4)); await passa(1000); si(await tira(b[0], v, 1, 1));
  assert.equal((await stato(a[0])).partita.mio_tiro.p, 3); assert.equal('mio_tiro' in (await stato()).partita && (await stato()).partita.mio_tiro, null);
  no(await rpc('tira', { p_token: a[0].token, p_manche: '1.9.9', p_punti: 5, p_tocchi: 50, p_scivoli: 0 }), 'fase');
  for (const x of ['1e9', 'NaN', null, '', {}, '9'.repeat(400)]) no(await rpc('tira', { p_token: a[0].token, p_manche: chiave(v), p_punti: x, p_tocchi: 50, p_scivoli: 0 }), 'dati');
  si(await tira(a[1], v, 99999, 60)); assert.ok((await stato(a[1])).partita.mio_tiro.p < 40);
  const nuovo = await entra({ ...si(await crea('Tardi')) }); no(await tira(nuovo, v, 5), 'fase'); no(await tira({ token: 'x' }, v, 5), 'token');
  assert.equal((await stato()).fase, 'fune');   // prima dei 10 s non si vince
});
test('fune: la media conta, non il numero; scollegati e fermi non pesano', async () => {
  const l = await gente(5); const { a, b } = await fune(l), [pochi, tanti] = a.length < b.length ? [a, b] : [b, a];
  await passa(6000); let v = await stato();
  for (const g of l) si(await tira(g, v, 6)); await new Promise((r) => setTimeout(r, 400)); si(await tira(l[0], v, 6, 21)); assert.equal((await stato()).partita.fune.pos, 0);
  assert.equal(pochi.length, 2); assert.equal(tanti.length, 3);
});
test('fune: a tempo scaduto vince chi sta avanti; se nessuno tira si annulla', async () => {
  const l = await gente(4); const { a, b } = await fune(l); await passa(10000); let v = await stato();
  si(await tira(a[0], v, 2)); si(await tira(b[0], v, 2.4)); await passa(111000); v = await stato(); assert.equal(v.fase, 'fune_esito'); assert.equal(v.partita.fune.vince, 'b');
  await avanti(); v = await avanti(); assert.equal(v.fase, 'fune'); await passa(121000); assert.equal((await stato()).fase, 'lobby');
});
test('fune: pausa rifa\' la manche, uscite, squadra vuota, annulla e cancella in ogni fase', async () => {
  const l = await gente(4); let { v, a, b } = await fune(l); await passa(3000); si(await tira(a[0], v, 3));
  si(await host('pausa')); no(await tira(a[0], v, 4), 'fase'); si(await host('riprendi')); v = await stato(); assert.equal(v.fase, 'fune_via'); assert.equal(v.partita.fune.manche, 1); assert.deepEqual(v.partita.fune.vinte, { a: 0, b: 0 });
  await avanti(); si(await rpc('esci', { p_token: a[0].token })); v = await stato(); assert.equal(v.fase, 'fune'); assert.equal(v.partita.squadre.a.length, 1);
  si(await host('elimina', { id: a[1].id })); v = await stato(); assert.equal(v.fase, 'vincitore'); assert.ok(b.some((g) => g.id === v.partita.vincitore)); assert.equal(v.partita.perdenti.length, 2);
  si(await host('annulla'));
  for (const f of ['squadre', 'fune_via', 'fune', 'fune_esito', 'vincitore']) {
    await host('nuova_serata'); await dette(); await srv.sql('delete from capodanno.avatar'); const m = await gente(4); si(await host('avvia', { gioco: 'fune' }));
    for (let i = 0; i < 20; i++) { v = await stato(); if (v.fase === f) break; if (v.fase === 'fune') await manche(v.partita.squadre.a.map((id) => trova(m, id)), []); else await avanti(); }
    assert.equal(v.fase, f); si(await host('cancella', { id: v.partita.vincitore || v.partita.cerchio[0] })); si(await host('salta')); si(await host('annulla')); v = await stato(); assert.equal(v.fase, 'lobby'); assert.equal(v.giocatori.length, 3);
    for (const g of v.giocatori) assert.equal(g.cuori >= 2, true);
  }
});
test('fune e 007 si alternano senza lasciare tracce', async () => {
  const l = await gente(3); await fune(l); si(await host('annulla')); const { v } = await inizia(l); assert.equal(v.fase, 'scelta'); assert.equal(v.partita.squadre, undefined); assert.equal(v.partita.fune, undefined);
});

// ---------------------------------------------------------------- sfide: bandiere, frecce, mestolo, ritmo
const mossa = (g, v, valore, t = null) => rpc('sfida', { p_token: g.token, p_giro: `${v.partita.n}.${v.partita.sfida.giro}`, p_valore: valore, p_t: t });
async function sfida(l, gioco) { si(await host('avvia', { gioco })); let v = await stato(); assert.equal(v.fase, 'sfida_via'); v = await avanti(); if (gioco === 'quiz' || gioco === 'disegno') v = await avanti(); assert.equal(v.fase, 'sfida'); return v; }
// tempo fino a `ms` dall'inizio della fase
async function finoA(ms) { const v = await stato(); await passa(ms - (v.ora - v.fase_inizio)); return stato(); }
const segreto = (v) => v.partita.segreto;

test('bandiere: esce chi sbaglia, chi anticipa e chi non risponde; telefoni senza segreti', async () => {
  const l = await gente(5); let v = await sfida(l, 'bandiere'); const x = segreto(v), g = x.giusto; assert.equal(v.partita.sfida.dati.colori, 2); assert.equal(x.mosse.length, 1); assert.equal(x.mosse[0].f, g);
  const t = await stato(l[0]); assert.equal(t.partita.segreto, undefined); assert.equal(t.partita.scelte, undefined); assert.ok(!('_' in t.partita));
  await finoA(1000); si(await mossa(l[0], v, g)); await finoA(x.at + 600); si(await mossa(l[1], v, 1 - g)); si(await mossa(l[2], v, g)); si(await mossa(l[3], v, g)); si(await mossa(l[1], v, g));
  assert.equal((await stato()).fase, 'sfida'); no(await mossa(l[4], v, 2), 'dati'); no(await mossa(l[4], v, null), 'dati'); await finoA(x.at + 3400); v = await stato(); assert.equal(v.fase, 'sfida_esito');
  const e = v.partita.sfida.esito; assert.deepEqual(e.motivi, { [l[0].id]: 'presto', [l[1].id]: 'sbaglio', [l[4].id]: 'niente' }); assert.equal(e.fuori.length, 3); assert.equal(v.partita.cerchio.length, 2);
  no(await mossa(l[2], v, g), 'fase'); await avanti(); v = await avanti(); no(await mossa(l[0], v, 0), 'fase'); await finoA(segreto(v).at + 200); si(await mossa(l[2], v, segreto(v).giusto)); await passa(100); si(await mossa(l[3], v, segreto(v).giusto)); v = await stato(); assert.equal(v.fase, 'sfida_esito');
  assert.deepEqual(v.partita.sfida.esito.motivi, { [l[3].id]: 'lento' }); v = await avanti(); assert.equal(v.fase, 'vincitore'); assert.equal(v.partita.vincitore, l[2].id); assert.equal(v.partita.perdenti.length, 4); assert.deepEqual(l.map((g) => cuori(v, g)), [2, 2, 3, 2, 2]);
  v = await avanti(); assert.equal(v.fase, 'premio'); si(await rpc('premio', { p_token: l[2].token, p_tipo: 'ruba', p_bersaglio: l[0].id })); v = await avanti(); assert.equal(v.fase, 'lobby'); assert.equal(cuori(v, l[0]), 1);
});
test('bandiere e frecce: domande sempre buone, tempo che scende, tutti sbagliati = tutti salvi', async () => {
  const l = await gente(2); let v = await sfida(l, 'bandiere'); let finte = 0;
  for (let k = 1; k <= 25; k++) {
    const x = segreto(v), m = x.mosse, c = v.partita.sfida.dati.colori; assert.equal(c, Math.min(4, 2 + Math.floor((k - 1) / 2))); assert.ok(m.at(-1).piena && m.at(-1).f === x.giusto && m.at(-1).t === x.at); finte += m.length - 1;
    for (let i = 0; i < m.length; i++) { assert.ok(m[i].f >= 0 && m[i].f < c); if (i < m.length - 1) assert.ok(!m[i].piena && m[i].f !== x.giusto && m[i + 1].t - m[i].t >= 690); } assert.ok(x.at >= 1600 && x.at < 7500);
    await finoA(x.at + 300); for (const g of l) si(await mossa(g, v, (x.giusto + 1) % c)); v = await stato(); assert.equal(v.fase, 'sfida_esito'); assert.equal(v.partita.sfida.esito.fuori.length, 0); assert.equal(v.partita.cerchio.length, 2); await avanti(); v = await avanti();
  }
  assert.ok(finte > 10); si(await host('annulla')); v = await sfida(l, 'frecce'); let prima = 1e9;
  for (let k = 1; k <= 12; k++) {
    const g = segreto(v).giusto, f = v.partita.sfida.dati.frecce; assert.deepEqual([...new Set(f)].sort(), [0, 1, 2, 3].filter((x) => x !== g)); assert.equal(f.length, 3 + Math.min(11, 2 * k - 2)); assert.ok(v.fase_fine - v.fase_inizio <= prima); prima = v.fase_fine - v.fase_inizio;
    await passa(1000); for (const p of l) si(await mossa(p, v, (g + 1) % 4)); await avanti(); v = await avanti();
  }
  assert.ok(prima > 2500 && prima < 3500);
});
test('mestolo: colpito chi resta fuori, esce il primo che si nasconde, l\'unico scampato vince', async () => {
  const l = await gente(5); let v = await sfida(l, 'mestolo'), at = segreto(v).at; assert.ok(at >= 4200 && at <= 10500); assert.equal((await stato(l[0])).partita.segreto, undefined); assert.ok(v.fase_fine - v.fase_inizio > 10500);
  for (const g of l.slice(0, 4)) si(await mossa(g, v, 1)); await finoA(2000); si(await mossa(l[0], v, 0)); si(await mossa(l[0], v, 1)); await finoA(3000); si(await mossa(l[1], v, 0)); si(await mossa(l[2], v, 0));
  v = await finoA(at + 800); assert.equal(v.fase, 'sfida_esito'); assert.deepEqual(v.partita.sfida.esito.motivi, { [l[0].id]: 'primo', [l[3].id]: 'colpito', [l[4].id]: 'niente' });
  await avanti(); v = await avanti(); at = segreto(v).at; si(await mossa(l[1], v, 1)); si(await mossa(l[2], v, 1)); await finoA(at - 500); si(await mossa(l[1], v, 0)); await finoA(at + 750); v = await stato(); assert.deepEqual(v.partita.sfida.esito.motivi, { [l[2].id]: 'colpito' }); v = await avanti(); assert.equal(v.partita.vincitore, l[1].id);
  si(await host('annulla')); v = await sfida(l, 'mestolo'); for (const g of l) si(await mossa(g, v, 1)); await finoA(1500); for (const g of l) { si(await mossa(g, v, 0)); await passa(30); } v = await stato(); assert.equal(v.fase, 'sfida_esito', 'tutti nascosti: si chiude subito'); assert.deepEqual(v.partita.sfida.esito.motivi, { [l[0].id]: 'primo' });
});
test('ritmo: cresce, il migliore aggiunge un colpo, vince la media pesata', async () => {
  const l = await gente(4); let v = await sfida(l, 'ritmo'), note = [];
  for (let k = 1; k <= 5; k++) {
    const d = v.partita.sfida.dati; assert.equal(d.note.length, 2 + 2 * k); assert.deepEqual(d.note.slice(0, note.length), note); note = d.note; assert.equal(d.finale, k === 5); for (let i = 1; i < note.length; i++) { const q = note[i][0] - note[i - 1][0]; assert.ok(q === 1 || q === 2); } assert.ok(note.every((n) => n[1] === 0 || n[1] === 1));
    await finoA(d.ripeti + 3000); si(await mossa(l[0], v, 5000, 4)); si(await mossa(l[1], v, 8000, 4)); si(await mossa(l[2], v, k === 5 ? 9900 : 100, 9)); no(await mossa(l[3], v, 10001), 'dati'); if (k !== 3) si(await mossa(l[3], v, 0, 0)); else v = await finoA(v.fase_fine - v.fase_inizio + 1300);
    v = await stato(); assert.equal(v.fase, 'sfida_esito'); assert.equal(v.partita.sfida.esito.migliore, l[1].id); assert.equal(v.partita.cerchio.length, 4);
    if (k === 5) break; no(await mossa(l[0], v, 1), 'fase'); si(await mossa(l[1], v, k % 2)); await avanti(); v = await avanti(); assert.equal(v.partita.sfida.dati.note[2 + 2 * k][1], k % 2);
  }
  // il finale l'ha vinto l[2], ma la media migliore e' di l[1]
  assert.deepEqual(v.partita.sfida.esito.medie, { [l[0].id]: 5000, [l[1].id]: 8000, [l[2].id]: 3367, [l[3].id]: 0 });
  v = await avanti(); assert.equal(v.fase, 'vincitore'); assert.equal(v.partita.vincitore, l[1].id); assert.deepEqual(l.map((g) => cuori(v, g)), [2, 3, 2, 2]);
});
test('ritmo: gli ultimi giri pesano di piu\', un giro saltato vale zero, nessun punteggio dalla partita prima', async () => {
  const l = await gente(3); const gioca = async (voti) => {
    let v = await sfida(l, 'ritmo');
    for (let k = 0; k < 5; k++) {
      for (let i = 0; i < 3; i++) if (voti[i][k] != null) si(await mossa(l[i], v, voti[i][k], 4));
      v = await stato(); if (v.fase === 'sfida') { await passa(v.fase_fine - v.ora + 1500); v = await stato(); } assert.equal(v.fase, 'sfida_esito');
      if (k < 4) { await avanti(); v = await avanti(); }
    }
    return v;
  };
  // stessa somma, ma l[1] va meglio alla fine; l[2] e' il migliore del finale ma ha saltato tutto il resto
  let v = await gioca([[9000, 8000, 7000, 6000, 5000], [5000, 6000, 7000, 8000, 9000], [null, null, null, null, 10000]]);
  assert.deepEqual(v.partita.sfida.esito.medie, { [l[0].id]: 6333, [l[1].id]: 7667, [l[2].id]: 3333 }); assert.equal(v.partita.sfida.esito.migliore, l[1].id);
  v = await avanti(); assert.equal(v.partita.vincitore, l[1].id); si(await host('annulla'));
  // chi e' in testa salta il finale e vince lo stesso
  v = await gioca([[9000, 9000, 9000, 9000, null], [1000, 1000, 1000, 1000, 9000], [0, 0, 0, 0, 0]]);
  assert.deepEqual(v.partita.sfida.esito.medie, { [l[0].id]: 6000, [l[1].id]: 3667, [l[2].id]: 0 }); v = await avanti(); assert.equal(v.partita.vincitore, l[0].id); si(await host('annulla'));
});
// ---------------------------------------------------------------- corsa dei cavalli
const corri = (g, v, p_gara, p_giro = `${v.partita.n}.${v.partita.sfida.dati.seme}`) => rpc('corri', { p_token: g.token, p_giro, p_gara });
test('corsa: tempi, ordine d\'arrivo, limiti di velocita\', chiusura quando sono arrivati tutti', async () => {
  const l = await gente(4); let v = await sfida(l, 'corsa'); const d = v.partita.sfida.dati, L = d.lunga; assert.equal(L, 560); assert.equal(v.fase_fine - v.fase_inizio, d.da + 90000);
  for (const x of [null, [], [1, 2, 3], ['1', 2, 3, 4, 5, 6, null], [1, 2, 3, 4, 5, 6, 'x'], [null, 1, 1, 1, 1, 1, 1], {}, [1, 2, 3, 4, 5, { a: 1 }, null]]) no(await corri(l[0], v, x), 'dati');
  no(await corri(l[0], v, [0, 0, 0, 0, 0, 0, null], '0.1'), 'fase'); no(await rpc('corri', { p_token: 'boh', p_giro: '1', p_gara: [] }), 'token');
  si(await corri(l[0], v, [-4000, 0, 0, -99, -99, 0, null])); si(await corri(l[0], v, [500, 560, 16, -99, -99, 0, 500])); let t = await stato(); assert.ok(t.partita.corsa.gare[l[0].id][1] <= 1, 'prima del via non si parte'); assert.deepEqual(t.partita.corsa.tempi, {});
  await passa(d.da + 40000); v = await stato(); assert.equal(v.fase, 'sfida');
  si(await corri(l[0], v, [39000, L, 12, 300, -99, 1, 38500])); v = await stato(); assert.equal(v.partita.corsa.tempi[l[0].id], 38500); assert.ok(v.fase_fine - v.ora <= 18000 && v.fase_fine - v.ora > 17000, 'restano diciotto secondi');
  si(await corri(l[0], v, [39500, L, 12, 300, -99, 1, 30000])); si(await corri(l[1], v, [39000, L, 12, 300, -99, 1, 1000])); si(await corri(l[2], v, [39000, 400, 12, 300, -99, 1, 39000])); v = await stato();
  assert.equal(v.partita.corsa.tempi[l[0].id], 38500, 'vale il primo arrivo'); assert.ok(v.partita.corsa.tempi[l[1].id] >= 33900, 'un tempo impossibile non passa'); assert.ok(!(l[2].id in v.partita.corsa.tempi), 'non e\' al traguardo');
  await passa(2000); si(await corri(l[2], v, [41500, L, 12, 300, -99, 0, 41300])); v = await stato(); assert.ok(v.fase_fine - v.ora > 3000); si(await corri(l[3], v, [41600, L, 12, 300, -99, 0, 41500])); v = await stato(); assert.ok(v.fase_fine - v.ora <= 2600, 'arrivati tutti: si chiude');
  v = await avanti(); assert.equal(v.fase, 'sfida_podio'); assert.deepEqual(v.partita.corsa.ordine, [l[1].id, l[0].id, l[2].id, l[3].id]); v = await avanti(); assert.equal(v.fase, 'vincitore'); assert.equal(v.partita.vincitore, l[1].id);
  assert.deepEqual(l.map((g) => cuori(v, g)), [2, 3, 2, 2]); for (let k = 0; k < 4 && v.fase !== 'lobby'; k++) v = await avanti(); assert.equal(v.fase, 'lobby');
});
test('corsa: chi non arriva vale per la distanza, scollegati, uscite, pausa, nessuno corre', async () => {
  const l = await gente(4); let v = await sfida(l, 'corsa'); const d = v.partita.sfida.dati; await passa(d.da + 30000); v = await stato();
  si(await corri(l[1], v, [29000, 420.5, 14, 400, -99, 0, null])); si(await corri(l[2], v, [29000, 300, 14, 280, -99, 2, null])); si(await corri(l[1], v, [20000, 100, 14, 400, -99, 0, null])); v = await stato(); assert.equal((await srv.sql(`select (partita #>> array['_','gare',$1,'1'])::numeric x from capodanno.tavolo`, [l[1].id]))[0].x * 1, 420.5, 'un messaggio vecchio non riporta indietro');
  si(await corri(l[0], v, [29900, 560, 14, 400, -99, 0, 29500])); await passa(18100, { muti: [l[3]] }); v = await stato(); assert.equal(v.fase, 'sfida_podio'); assert.deepEqual(v.partita.corsa.ordine, [l[0].id, l[1].id, l[2].id, l[3].id]);
  si(await host('elimina', { id: l[0].id })); v = await avanti(); assert.equal(v.partita.vincitore, l[1].id); si(await host('annulla')); await rpc('stato', { p_festa: FESTA, p_token: l[3].token, p_ver: null });
  v = await sfida(l, 'corsa'); const seme = v.partita.sfida.dati.seme; si(await host('pausa')); no(await corri(l[0], v, [0, 0, 0, 0, 0, 0, null]), 'fase'); si(await host('riprendi')); v = await stato(); assert.equal(v.fase, 'sfida'); assert.notEqual(v.partita.sfida.dati.seme, seme); assert.ok(v.ora - v.fase_inizio < 500, 'si riparte dal via');
  const prima = v.giocatori.map((g) => g.cuori); await passa(d.da + 91500); v = await stato(); assert.equal(v.fase, 'lobby', 'non ha corso nessuno'); assert.deepEqual(v.giocatori.map((g) => g.cuori), prima);
  v = await sfida(l.slice(0, 4), 'corsa'); for (const g of l.slice(1)) si(await rpc('esci', { p_token: g.token })); v = await stato(); assert.ok(['vincitore', 'sfida'].includes(v.fase)); assert.equal((await srv.sql('select count(*)::int n from capodanno.errori'))[0].n, 0);
});
// ---------------------------------------------------------------- quizzone
async function quiz(l) { si(await host('avvia', { gioco: 'quiz' })); let v = await stato(); assert.equal(v.fase, 'sfida_via'); v = await avanti(); assert.equal(v.fase, 'sfida_voto'); return v; }
test('quiz: voto di tutta la lobby, punti secondo il tempo, passo, sei domande, due argomenti, classifica', async () => {
  const l = await gente(5); si(await host('cuori', { id: l[4].id, valore: 0 })); si(await host('avvia', { gioco: 'quiz', forza: true })); let v = await avanti(); assert.equal(v.fase, 'sfida_voto'); assert.equal(v.fase_fine - v.fase_inizio, 12000);
  const [a, b] = v.partita.quiz.topics; assert.notEqual(a, b); no(await mossa(l[0], v, 2), 'dati'); const t = await stato(l[0]); assert.ok(!('scelte' in t.partita));
  // l[4] guarda soltanto, ma vota: 2 a 2 diventa 3 a 2
  si(await mossa(l[4], v, 1)); si(await mossa(l[0], v, 1)); si(await mossa(l[0], v, 0)); si(await mossa(l[1], v, 1)); si(await mossa(l[2], v, 0)); assert.equal((await stato()).fase, 'sfida_voto'); assert.equal((await stato(l[0])).partita.mia_scelta.v, 1);
  si(await mossa(l[3], v, 0)); v = await stato(); assert.equal(v.fase, 'sfida', 'hanno votato tutti: si parte'); assert.equal(v.partita.quiz.topic, b);
  const viste = new Set(); let tot = [0, 0, 0, 0];
  for (let k = 1; k <= 6; k++) {
    if (k === 4) { assert.equal(v.fase, 'sfida_voto'); assert.ok(!v.partita.quiz.topics.includes(b)); v = await avanti(); assert.ok(v.partita.quiz.topics.includes(v.partita.quiz.topic)); }
    const d = v.partita.sfida.dati, g = segreto(v).giusto; assert.equal(v.fase, 'sfida'); assert.equal(v.partita.sfida.giro, k); assert.equal(d.risposte.length, 4); assert.equal(d.topic, v.partita.quiz.topic); assert.ok(!viste.has(d.topic + d.domanda)); viste.add(d.topic + d.domanda);
    assert.equal(d.da, k % 3 === 1 ? 5700 : 3500); assert.equal(v.fase_fine - v.fase_inizio, d.da + 15000); assert.match(d.risposte[g], /^Giusta/); const y = await stato(l[0]); assert.equal(y.partita.segreto, undefined); assert.ok(!('_' in y.partita)); no(await mossa(l[4], v, g), 'fase'); no(await mossa(l[0], v, 5), 'dati');
    await finoA(d.da + 1500); si(await mossa(l[0], v, g, d.da + 1500)); si(await mossa(l[1], v, (g + 1) % 4, d.da + 1500)); si(await mossa(l[0], v, (g + 1) % 4, 1)); await finoA(d.da + 7500); si(await mossa(l[2], v, g, d.da + 7500));
    if (k % 2) si(await mossa(l[3], v, 4)); else await finoA(d.da + 15000 + 750);
    v = await stato(); assert.equal(v.fase, 'sfida_esito', 'giro ' + k); const e = v.partita.sfida.esito, D = [90, -25, 50, 0]; tot = tot.map((x, i) => x + D[i]);
    assert.deepEqual(l.slice(0, 4).map((q) => e.delta[q.id]), D); assert.deepEqual(l.slice(0, 4).map((q) => v.partita.quiz.punti[q.id]), tot); assert.equal(v.partita.cerchio.length, 4); assert.equal(e.segreto.giusto, g); v = await avanti();
  }
  assert.equal(v.fase, 'sfida_podio'); assert.deepEqual(v.partita.quiz.ordine, [l[0].id, l[2].id, l[3].id, l[1].id]); assert.equal(v.partita.quiz.fatti.length, 2); assert.equal(v.partita.quiz.giuste[l[0].id], 6);
  v = await avanti(); assert.equal(v.fase, 'vincitore'); assert.equal(v.partita.vincitore, l[0].id); assert.deepEqual(l.map((g) => cuori(v, g)), [3, 2, 2, 2, 0]);
});
test('quiz: domande mai ripetute finche\' ce n\'e\', uscite e pausa, banca vuota, nessuno risponde', async () => {
  const l = await gente(3); await srv.sql('update capodanno.quiz set usata = 0'); let v = await quiz(l);
  // chi e' in testa se ne va durante la classifica: vince il secondo
  v = await avanti(); for (let k = 1; k <= 6; k++) { if (v.fase === 'sfida_voto') v = await avanti(); await finoA(v.partita.sfida.dati.da + 100); const g = segreto(v).giusto; si(await mossa(l[0], v, g, v.partita.sfida.dati.da)); si(await mossa(l[1], v, g, v.partita.sfida.dati.da + 100)); si(await mossa(l[2], v, 4)); v = await avanti(); }
  assert.equal(v.fase, 'sfida_podio'); assert.equal(v.partita.quiz.ordine[0], l[0].id); si(await host('elimina', { id: l[0].id })); v = await avanti(); assert.equal(v.fase, 'vincitore'); assert.equal(v.partita.vincitore, l[1].id); si(await host('annulla'));
  // pausa in mezzo a una domanda: ne arriva un'altra dello stesso argomento, e i punti restano
  v = await quiz(l); v = await avanti(); const q1 = v.partita.sfida.dati; si(await host('pausa')); si(await host('riprendi')); v = await stato(); assert.equal(v.fase, 'sfida'); assert.equal(v.partita.sfida.dati.topic, q1.topic); assert.notEqual(v.partita.sfida.dati.domanda, q1.domanda);
  // resta uno solo: ha vinto
  si(await host('elimina', { id: l[0].id })); si(await host('elimina', { id: l[2].id })); await passa(100); v = await stato(); for (let k = 0; k < 3 && v.fase !== 'vincitore'; k++) v = await avanti(); assert.equal(v.partita.vincitore, l[1].id); si(await host('annulla'));
  // tre domande senza che nessuno tocchi niente: annullata, nessuno perde cuori
  const prima = (await stato()).giocatori.map((g) => g.cuori); v = await quiz(l); for (let k = 0; k < 30 && v.fase !== 'lobby'; k++) { await passa(v.fase_fine - v.ora + 1500); v = await stato(); } assert.equal(v.fase, 'lobby'); assert.deepEqual(v.giocatori.map((g) => g.cuori), prima);
  const u = await srv.sql('select max(usata)::int m, sum(usata)::int s from capodanno.quiz'); assert.equal(u[0].m, 1); assert.ok(u[0].s >= 11);
  // finite le domande nuove si ricomincia da quelle uscite meno; senza domande il gioco non parte
  await srv.sql('update capodanno.quiz set usata = 3'); v = await quiz(l); v = await avanti(); assert.equal(v.fase, 'sfida'); si(await host('annulla'));
  await srv.sql('create table capodanno.copia as select * from capodanno.quiz'); await srv.sql('delete from capodanno.quiz'); no(await host('avvia', { gioco: 'quiz' }), 'dati'); assert.equal((await stato()).fase, 'lobby');
  await srv.sql('insert into capodanno.quiz (topic, domanda, giusta, sbagliate) select topic, domanda, giusta, sbagliate from capodanno.copia'); await srv.sql('drop table capodanno.copia');
});
// ---------------------------------------------------------------- il capolavoro
const DIS = (k) => `data:image/png;base64,iVBORw0KGgo${'A'.repeat(k)}=`;
const disegna = (g, v, cosa, dato = null) => rpc('disegna', { p_token: g.token, p_giro: `${v.partita.n}.${v.partita.sfida.giro}`, p_cosa: cosa, p_dato: dato });
const quadro = (v, k, giro = v.partita.sfida.giro) => rpc('disegno', { p_festa: FESTA, p_giro: `${v.partita.n}.${giro}`, p_numero: k });
test('disegno: uno sceglie, tutti disegnano, galleria anonima, niente voto al proprio, due giri, vince la somma', async () => {
  assert.equal((await srv.sql('select count(*)::int n, count(distinct gruppo)::int g from capodanno.idee'))[0].n, 200);
  const l = await gente(5); si(await host('avvia', { gioco: 'disegno' })); let v = await stato(); assert.equal(v.fase, 'sfida_via'); assert.equal(v.fase_fine - v.fase_inizio, 18000);
  const punti = Object.fromEntries(l.map((g) => [g.id, 0])), scelti = [];
  for (const giro of [1, 2]) {
    v = await avanti(); assert.equal(v.fase, 'sfida_tema'); assert.equal(v.partita.sfida.giro, giro); const chi = l.find((g) => g.id === v.partita.disegno.sceglie), altro = l.find((g) => g !== chi); scelti.push(chi.id); assert.equal(v.partita.idee, undefined);
    assert.equal((await stato(chi)).partita.idee.length, 3); assert.equal((await stato(altro)).partita.idee, undefined); no(await disegna(altro, v, 'tema', 'x'), 'fase'); no(await disegna(chi, v, 'disegno', DIS(4)), 'fase'); no(await disegna(chi, v, 'boh'), 'dati');
    const proposta = (await stato(chi)).partita.idee[0].t;
    if (giro === 1) { si(await disegna(chi, v, 'tema', '  Un  gatto\n avvocato ' + 'a'.repeat(80))); v = await stato(); assert.equal(v.partita.disegno.tema, ('Un gatto avvocato ' + 'a'.repeat(80)).slice(0, 60)); }
    else { si(await disegna(chi, v, 'tema', ' \u200b ')); v = await stato(); assert.equal(v.partita.disegno.tema, proposta); }
    assert.equal(v.fase, 'sfida'); assert.equal(v.fase_fine - v.fase_inizio, 90000); no(await disegna(l[0], v, 'disegno', 'data:image/svg+xml;base64,AAAA'), 'dati'); no(await disegna(l[0], v, 'disegno', DIS(700000)), 'dati'); no(await disegna(l[0], v, 'disegno', null), 'dati');
    for (let i = 0; i < 4; i++) { si(await disegna(l[i], v, 'disegno', DIS(4))); si(await disegna(l[i], v, 'disegno', DIS(8 + i))); } no(await quadro(v, 0), 'dati');
    for (let i = 0; i < 4; i++) si(await disegna(l[i], v, 'finito')); si(await disegna(l[0], v, 'riapri')); si(await disegna(l[4], v, 'finito')); assert.equal((await stato()).fase, 'sfida'); si(await disegna(l[0], v, 'finito'));
    v = await stato(); assert.equal(v.fase, 'sfida_voto'); assert.equal(v.partita.disegno.quanti, 4); no(await disegna(l[0], v, 'disegno', DIS(4)), 'fase');
    const num = {}; for (let k = 0; k < 4; k++) num[si(await quadro(v, k)).immagine.length] = k; const N = l.map((_, i) => num[DIS(8 + i).length]); no(await quadro(v, 4), 'dati'); no(await quadro(v, null), 'dati');
    for (let i = 0; i < 4; i++) assert.equal((await stato(l[i])).partita.mio_numero, N[i]); assert.equal((await stato(l[4])).partita.mio_numero, null); assert.ok(!JSON.stringify((await stato(l[4])).partita).includes('mostra'));
    no(await mossa(l[0], v, N[0]), 'dati'); no(await mossa(l[0], v, 4), 'dati'); const V = giro === 1 ? [1, 0, 0, 0, 0] : [1, 2, 1, 1, 1]; for (let i = 0; i < 5; i++) si(await mossa(l[i], v, N[V[i]]));
    v = await stato(); const e = v.partita.sfida.esito; assert.equal(v.fase, 'sfida_esito'); for (const i of V) punti[l[i].id]++; assert.deepEqual(v.partita.disegno.punti, punti); assert.equal(e.vince, l[giro === 1 ? 0 : 1].id); assert.equal(e.deriso, l[4].id, 'chi non consegna si deride per primo'); assert.equal(e.mostra[N[2]], l[2].id);
  }
  assert.notEqual(scelti[0], scelti[1]); v = await avanti(); assert.equal(v.fase, 'sfida_podio'); assert.equal(v.partita.disegno.ordine[0], l[1].id); si(await quadro(v, 0, 1)); v = await avanti(); assert.equal(v.fase, 'vincitore'); assert.equal(v.partita.vincitore, l[1].id); assert.equal(v.partita.perdenti.length, 4);
});
test('disegno: tempi, idea automatica, pausa che non cancella, nessuno disegna o vota, parita\', almeno tre', async () => {
  const l = await gente(3); si(await rpc('esci', { p_token: l[2].token })); no(await host('avvia', { gioco: 'disegno' }), 'pochi'); await entra(l[2]); si(await host('avvia', { gioco: 'disegno' })); let v = await avanti(); const chi = l.find((g) => g.id === v.partita.disegno.sceglie), idea = (await stato(chi)).partita.idee[0].t;
  await passa(20100); v = await stato(); assert.equal(v.fase, 'sfida_tema', 'c\'e\' la tolleranza di rete'); await passa(800); v = await stato(); assert.equal(v.fase, 'sfida'); assert.equal(v.partita.disegno.tema, idea);
  for (const g of l) si(await disegna(g, v, 'disegno', DIS(4))); await passa(30000); si(await host('pausa')); si(await disegna(l[0], v, 'disegno', DIS(8))); no(await disegna(l[0], v, 'finito'), 'fase'); await passa(40000); si(await host('riprendi')); v = await stato(); assert.equal(v.fase, 'sfida'); assert.ok(Math.abs(v.ora - v.fase_inizio - 30000) < 1500); assert.equal(v.partita.disegno.tema, idea);
  await passa(61500); v = await stato(); assert.equal(v.fase, 'sfida'); si(await disegna(l[1], v, 'disegno', DIS(4))); await passa(3000); v = await stato(); assert.equal(v.fase, 'sfida_voto'); assert.equal(v.partita.disegno.quanti, 3);
  const N = []; for (const g of l) N.push((await stato(g)).partita.mio_numero); si(await mossa(l[0], v, N[1])); si(await mossa(l[1], v, N[2])); si(await mossa(l[2], v, N[0])); v = await stato(); assert.equal(v.partita.sfida.esito.deriso, null, 'tutti pari: nessuno deriso'); assert.ok(v.partita.sfida.esito.vince);
  v = await avanti(); assert.equal(v.fase, 'sfida_tema'); si(await host('elimina', { id: v.partita.disegno.sceglie })); v = await avanti(); assert.equal(v.fase, 'sfida'); v = await avanti(); assert.equal(v.fase, 'lobby', 'foglio bianco per tutti: annullata');
  assert.ok((await stato()).giocatori.every((g) => g.cuori === 3)); si(await host('avvia', { gioco: 'disegno' })); assert.equal((await srv.sql('select count(*)::int n from capodanno.disegni'))[0].n, 0);
  for (let k = 0; k < 2; k++) { v = await avanti(); v = await avanti(); assert.equal(v.fase, 'sfida'); si(await disegna(l[0], v, 'disegno', DIS(4))); si(await disegna(l[1], v, 'disegno', DIS(4))); v = await avanti(); v = await avanti(); assert.equal(v.fase, 'sfida_esito'); assert.equal(v.partita.sfida.esito.vince, null); }
  v = await avanti(); assert.equal(v.fase, 'lobby', 'nessun voto: annullata');
});
test('sfide: nessuno gioca = annullata; pausa, uscite, elimina, cancella, in tutti e quattro i giochi', async () => {
  for (const gioco of ['bandiere', 'frecce', 'mestolo', 'ritmo', 'quiz', 'corsa', 'disegno']) {
    await host('nuova_serata'); await dette(); await srv.sql('delete from capodanno.avatar'); const l = await gente(5); let v = await sfida(l, gioco);
    for (let k = 0; k < 40 && v.fase !== 'lobby'; k++) { await passa(v.fase_fine - v.ora + (gioco === 'disegno' ? 4000 : 1500)); v = await stato(); } assert.equal(v.fase, 'lobby', gioco); assert.ok(v.giocatori.every((g) => g.cuori === 3));
    await host('impostazioni', { perde: 'primo' }); v = await sfida(l, gioco); si(await host('pausa')); no(await mossa(l[0], v, 0), 'fase'); await passa(20000); si(await host('riprendi')); v = await stato(); assert.equal(v.fase, 'sfida'); assert.ok(v.ora - v.fase_inizio < (gioco === 'disegno' ? 3000 : 1000));
    si(await host('elimina', { id: l[0].id })); si(await rpc('esci', { p_token: l[1].token })); no(await mossa(l[0], v, 0), 'fase'); si(await host('cancella', { id: l[2].id })); v = await stato(); assert.equal(v.fase, 'sfida');
    si(await host('elimina', { id: l[3].id })); v = await stato(); assert.equal(v.fase, 'vincitore', gioco); assert.equal(v.partita.vincitore, l[4].id); assert.equal(v.partita.perdenti.length, 4); assert.equal(cuori(v, l[0]), 2); si(await host('salta')); si(await host('salta')); si(await host('salta')); assert.equal((await stato()).fase, 'lobby');
    await host('impostazioni', { perde: 'tutti' });
  }
});

test('uno stato rovinato non blocca la serata', async () => {
  const l = await gente(3); await inizia(l); await srv.sql(`update capodanno.tavolo set partita = '{"cerchio":"boh","_":{}}', fase = 'esito', scadenza = 1`);
  const v = await stato(); assert.equal(v.fase, 'lobby'); assert.equal((await srv.sql('delete from capodanno.errori returning 1')).length, 1);
});

test('alla fine: nessun errore imprevisto', async () => {
  assert.deepEqual(await srv.sql('select dove, cosa from capodanno.errori'), []); assert.deepEqual(srv.statistiche.errori, []);
});

test('cuori e shot si spiegano al primo gioco della serata, una volta sola; si puo\' richiedere', async () => {
  const PRIMA = { '007': 'raduno', fune: 'squadre', bandiere: 'sfida_via', frecce: 'sfida_via', mestolo: 'sfida_via', ritmo: 'sfida_via', quiz: 'sfida_via', corsa: 'sfida_via', disegno: 'sfida_via' };
  const l = await gente(4);
  for (const [gioco, fase] of Object.entries(PRIMA)) {
    si(await host('rispiega')); si(await host('avvia', { gioco })); let v = await stato(l[0]);
    assert.equal(v.fase, 'benvenuto'); assert.equal(v.fase_fine - v.fase_inizio, 13000); assert.equal(v.partita.cerchio.length, 4); assert.equal('_' in v.partita, false);
    v = await avanti(); assert.equal(v.fase, fase); si(await host('annulla'));
    si(await host('avvia', { gioco })); assert.equal((await stato()).fase, fase); si(await host('annulla'));
    // salta, pausa, chi esce durante la spiegazione
    si(await host('rispiega')); si(await host('avvia', { gioco })); si(await host('pausa')); si(await host('riprendi')); assert.equal((await stato()).fase, 'benvenuto');
    si(await rpc('esci', { p_token: l[3].token })); si(await host('salta')); v = await stato(); assert.equal(v.fase, fase);
    if (fase !== 'raduno') assert.equal(v.partita.cerchio.length, 3); si(await host('annulla')); await entra(l[3]);
  }
  si(await host('rispiega')); si(await host('avvia', { gioco: 'fune' })); let v = await stato();
  for (const id of v.partita.squadre.a) si(await host('elimina', { id })); v = await stato(); assert.equal(v.fase, 'vincitore'); si(await host('annulla'));
  si(await host('nuova_serata')); for (const g of l) await entra(g); si(await host('avvia')); assert.equal((await stato()).fase, 'benvenuto');
});
