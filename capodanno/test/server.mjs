// Server di prova: Postgres temporaneo + finto PostgREST + file statici di capodanno/.
//   node server.mjs [porta=8787] [--veloce] [--ritardo=ms] [--perdite=percento] [--avatar=N] [--bot=N]
// Si puo' anche importare: const srv = await avvia({ porta: 0, avatar: 4 }); srv.url, srv.sql(q, p), srv.chiudi()
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync, execFileSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import pg from 'pg';

const QUI = path.dirname(fileURLToPath(import.meta.url));
const RADICE = path.dirname(QUI);
export const FESTA = 'TEST26';
export const CHIAVE = 'host-di-prova';
export const VELOCE = { benvenuto: 300, raduno: 400, secondo: 160, tolleranza: 120, esito: 300, esito_morti: 400, passi: 800, segnale_min: 200, segnale_max: 700,
  reazione: 900, attesa_altro: 250, duello_esito: 300, vincitore: 300, premio: 1500, scena: 300, scena_nessuno: 200,
  squadre: 400, fune_via: 300, fune_min: 1500, fune_giro: 5000, fune_max: 10000, fune_esito: 400,
  sfida_via: 300, sfida_ancora: 150, sfida_da: 150, sfida_esito: 300, ritmo_esito: 400,
  quiz_voto: 1200, quiz_topic: 100, quiz_da: 150, quiz_tempo: 2000, quiz_esito: 300, quiz_podio: 400,
  corsa_via: 300, corsa_lunga: 60, corsa_da: 200, corsa_max: 9000, corsa_coda: 1500, corsa_fine: 250, corsa_podio: 400,
  disegno_tema: 900, disegno_tempo: 2500, disegno_coda: 300, disegno_voto: 1500, disegno_esito: 400, disegno_nulla: 200 };
const NOMI = ['Ciro', 'Assunta', 'Gennaro', 'Carmela', 'Pasquale', 'Titina', 'Totò', 'Nunzia', 'Peppe 🔥', 'Concetta', 'Mimmo', 'Filumena', 'Lello',
  'Maria Addolorata', "O' Professore", 'Rosaria', 'Sasà', 'Immacolata', 'Tonino', 'Annarella', 'Vincenzo', 'Patrizia', '<b>Enzo</b>', 'Giusy'];

function trovaPg() {
  for (const v of ['17', '16', '15']) if (fs.existsSync(`/usr/lib/postgresql/${v}/bin/initdb`)) return `/usr/lib/postgresql/${v}/bin`;
  throw new Error('Postgres non trovato in /usr/lib/postgresql');
}

export function fotoFinte(n) {
  return JSON.parse(execFileSync('python3', ['-I', path.join(QUI, 'foto.py'), String(n)], { maxBuffer: 1 << 28 }));
}

export async function avvia({ porta = 8787, veloce = false, durate = {}, regole = false, ritardo = 0, perdite = 0, avatar = 0, pool = 15, zitto = true } = {}) {
  // prima la porta: se e' gia' occupata non si tocca niente
  let gestisci = (q, r) => { r.writeHead(503).end(); };
  const server = http.createServer((q, r) => gestisci(q, r));
  await new Promise((ok, no) => { server.once('error', no); server.listen(porta, () => { server.off('error', no); ok(); }); });
  porta = server.address().port;

  const bin = trovaPg();
  const dir = fs.mkdtempSync(`/tmp/capodanno-pg-${porta}-`);
  const root = process.getuid() === 0;
  const uid = root ? Number(execFileSync('id', ['-u', 'postgres'])) : undefined;
  const gid = root ? Number(execFileSync('id', ['-g', 'postgres'])) : undefined;
  if (root) fs.chownSync(dir, uid, gid);
  const esegui = (c, a) => {
    const r = spawnSync(`${bin}/${c}`, a, { uid, gid, cwd: dir, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], env: { PATH: process.env.PATH, HOME: dir, LC_ALL: 'C.UTF-8' } });
    if (r.status !== 0) throw new Error(`${c}: ${r.stderr || r.stdout || r.error}`);
  };
  let spento = false;
  const spegni = () => {
    if (spento) return; spento = true;
    try { esegui('pg_ctl', ['-D', `${dir}/dati`, '-m', 'immediate', '-w', 'stop']); } catch (e) { console.error('spegnimento:', e.message); }
    fs.rmSync(dir, { recursive: true, force: true });
  };
  process.on('exit', spegni);
  for (const s of ['SIGINT', 'SIGTERM', 'SIGHUP']) if (!process.listenerCount(s)) process.on(s, () => process.exit(143)); // anche importato da altri test: niente Postgres orfani
  esegui('initdb', ['-D', `${dir}/dati`, '-U', 'postgres', '-A', 'trust', '-E', 'UTF8', '--locale=C.UTF-8', '-N']);
  // solo socket locale nella cartella temporanea: piu' server insieme non si disturbano
  esegui('pg_ctl', ['-D', `${dir}/dati`, '-w', '-l', `${dir}/log`, '-o', `-c listen_addresses='' -k ${dir} -c fsync=off -c max_connections=40`, 'start']);

  const base = { host: dir, user: 'postgres', database: 'postgres' };
  const capo = new pg.Pool({ ...base, max: 3 });
  capo.on('error', () => {});
  const sql = async (q, p) => (await capo.query(q, p)).rows;
  // come in Supabase: ruoli gia' presenti e privilegi predefiniti larghi su public
  await capo.query(`create role anon nologin; create role authenticated nologin; create role service_role nologin bypassrls;
    create role authenticator login noinherit; grant anon, authenticated, service_role to authenticator;
    grant usage on schema public to anon, authenticated, service_role;
    alter default privileges in schema public grant all on functions to anon, authenticated, service_role;
    alter default privileges in schema public grant all on tables to anon, authenticated, service_role;`);
  const script = fs.readFileSync(path.join(RADICE, 'supabase/capodanno.sql'), 'utf8');
  await capo.query(script);
  await capo.query(script); // ripetibile
  await sql(`update capodanno.config set codice = $1, chiave_hash = encode(sha256(convert_to($2, 'UTF8')), 'hex'), durate = durate || $3::jsonb, regole_dette = $4`,
    [FESTA, CHIAVE, { ...(veloce ? VELOCE : {}), ...durate }, !regole]);

  // domande finte: quelle vere non stanno nel repo
  await sql(`insert into capodanno.quiz (topic, domanda, giusta, sbagliate) select 'Argomento ' || t, 'Domanda ' || q || ' sull''argomento ' || t || ', abbastanza lunga da andare a capo?', 'Giusta ' || q, array['Sbagliata A', 'Sbagliata un po'' lunga', 'No'] from generate_series(1, 25) t, generate_series(1, 12) q`);

  const anon = new pg.Pool({ ...base, user: 'authenticator', max: pool });
  anon.on('error', () => {});
  // elenco delle funzioni pubbliche con gli argomenti, come la cache dello schema di PostgREST
  const rpc = new Map((await sql(`select p.proname as nome, coalesce(p.proargnames, '{}') as args,
      array(select format_type(t, null) from unnest(p.proargtypes) with ordinality x(t, o) order by o) as tipi, p.pronargdefaults as facoltativi
    from pg_proc p where p.pronamespace = 'public'::regnamespace`)).map((f) => [f.nome, f]));
  const statistiche = { chiamate: 0, errori: [], perse: 0 };

  async function chiama(nome, corpo) {
    const f = rpc.get(nome);
    let dati;
    try { dati = corpo ? JSON.parse(corpo) : {}; } catch { return [400, { code: 'PGRST102', message: 'Empty or invalid json' }]; }
    if (!f || typeof dati !== 'object' || !dati || Object.keys(dati).some((k) => !f.args.includes(k))) {
      return [404, { code: 'PGRST202', message: `Could not find the function public.${nome}` }];
    }
    const dati_args = f.args.map((a, i) => [a, f.tipi[i]]).filter(([a]) => a in dati);
    const q = dati_args.length
      ? `select public."${nome}"(${dati_args.map(([a]) => `"${a}" := x."${a}"`).join(', ')}) as r from json_to_record($1::json) as x(${dati_args.map(([a, t]) => `"${a}" ${t}`).join(', ')})`
      : `select public."${nome}"() as r`;
    const c = await anon.connect();
    let rotta;
    try {
      await c.query('begin isolation level read committed read write');
      await c.query(`select set_config('role', 'anon', true), set_config('statement_timeout', '3000', true)`);
      const { rows } = await c.query({ name: `${nome}:${dati_args.map(([a]) => f.args.indexOf(a))}`, text: q, values: dati_args.length ? [corpo] : [] });
      await c.query('commit');
      return [200, rows[0].r];
    } catch (e) {
      statistiche.errori.push(`${nome}: ${e.code} ${e.message}`);
      if (!zitto) console.error('ERRORE SQL', nome, e.code, e.message);
      try { await c.query('rollback'); } catch (e2) { rotta = e2; }
      return [e.code === '42501' ? 401 : 400, { code: e.code, message: e.message }];
    } finally { c.release(rotta); }
  }

  const TIPI = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json',
    '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.woff2': 'font/woff2', '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg', '.wav': 'audio/wav' };
  const aspetta = (ms) => new Promise((s) => setTimeout(s, ms));
  gestisci = async (req, res) => {
    try {
      const url = new URL(req.url, 'http://x');
      const m = url.pathname.match(/^\/rest\/v1\/rpc\/(\w+)$/);
      const testa = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'cache-control': 'no-store' };
      if (req.method === 'OPTIONS') return res.writeHead(204, testa).end();
      if (m && req.method === 'POST') {
        const pezzi = []; for await (const p of req) pezzi.push(p);
        const persa = Math.random() * 100 < perdite;
        if (ritardo) await aspetta(Math.random() * ritardo);
        if (persa && Math.random() < 0.5) { statistiche.perse++; return req.socket.destroy(); } // persa all'andata
        statistiche.chiamate++;
        const [stato, r] = await chiama(m[1], Buffer.concat(pezzi).toString('utf8'));
        if (ritardo) await aspetta(Math.random() * ritardo);
        if (persa) { statistiche.perse++; return req.socket.destroy(); } // persa al ritorno: l'azione e' avvenuta
        return res.writeHead(stato, { ...testa, 'content-type': 'application/json; charset=utf-8' }).end(JSON.stringify(r));
      }
      let file = path.normalize(path.join(RADICE, decodeURIComponent(url.pathname)));
      if (file !== RADICE && !file.startsWith(RADICE + path.sep) && file !== RADICE + '/') return res.writeHead(403).end();
      if (fs.existsSync(file) && fs.statSync(file).isDirectory()) {
        if (!url.pathname.endsWith('/')) return res.writeHead(301, { location: url.pathname + '/' + url.search }).end();
        file = path.join(file, 'index.html');
      }
      if (!fs.existsSync(file)) return res.writeHead(404, { 'content-type': 'text/plain' }).end('404');
      res.writeHead(200, { ...testa, 'content-type': TIPI[path.extname(file)] || 'application/octet-stream' });
      fs.createReadStream(file).pipe(res);
    } catch (e) { if (!res.headersSent) res.writeHead(500); res.end(String(e)); }
  };

  const creati = [];
  if (avatar) {
    const foto = fotoFinte(avatar);
    for (let i = 0; i < avatar; i++) {
      const nick = NOMI[i] || `Ospite ${i + 1}`, f = foto[i];
      const [, r] = await chiama('crea_avatar', JSON.stringify({ p_festa: FESTA, p_nick: nick, p_sesso: f.sesso, p_normale: f.normale, p_triste: f.triste, p_felice: f.felice, p_id: null, p_segreto: null }));
      if (!r.ok) throw new Error(`avatar finto: ${JSON.stringify(r)}`);
      creati.push({ id: r.id, segreto: r.segreto, nick });
    }
  }
  return {
    porta, url: `http://localhost:${porta}`, sql, statistiche, avatar: creati,
    async rpc(nome, dati = {}) { return (await chiama(nome, JSON.stringify(dati)))[1]; }, // diretta, senza rete finta
    grezza: chiama,
    async chiudi() {
      server.closeAllConnections?.(); await new Promise((s) => server.close(s));
      await anon.end(); await capo.end(); spegni(); process.off('exit', spegni);
    },
  };
}

// (niente await al primo livello: bot.mjs importa questo file e si aspetterebbero a vicenda)
async function principale() {
  const opz = Object.fromEntries(process.argv.slice(2).filter((a) => a.startsWith('--')).map((a) => { const [k, v] = a.slice(2).split('='); return [k, v ?? true]; }));
  const porta = Number(process.argv.slice(2).find((a) => !a.startsWith('--')) || 8787);
  try {
    const srv = await avvia({ porta, veloce: !!opz.veloce, ritardo: Number(opz.ritardo || 0), perdite: Number(opz.perdite || 0),
      avatar: Math.max(Number(opz.avatar || 0), Number(opz.bot || 0)), zitto: false });
    console.log(`Pronto su ${srv.url}/  (festa ${FESTA}, chiave host ${CHIAVE})`);
    console.log(`  TV:       ${srv.url}/tv/?festa=${FESTA}\n  telefono: ${srv.url}/?festa=${FESTA}\n  avatar:   ${srv.url}/avatar/?festa=${FESTA}`);
    let visti = 0; // errori imprevisti annotati dal database: si mostrano subito
    setInterval(async () => {
      const r = await srv.sql('select id, dove, cosa from capodanno.errori where id > $1 order by id', [visti]).catch(() => []);
      for (const e of r) { visti = e.id; console.error('ERRORE NEL GIOCO', e.dove, e.cosa); }
    }, 1000).unref();
    if (opz.bot) {
      const { bot } = await import('./bot.mjs');
      for (const a of srv.avatar.slice(0, Number(opz.bot))) bot(srv.url, a);
      console.log(`  ${opz.bot} giocatori automatici in lobby (avvia la partita dall'host)`);
    }
  } catch (e) { console.error(e.message); process.exit(1); }
}
if (import.meta.url === pathToFileURL(process.argv[1] || '').href) principale();
