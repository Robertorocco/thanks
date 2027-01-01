// Giocatore automatico per provare TV e telefono da soli: entra, sceglie a caso, spara al duello, prende il premio, beve.
import { deflateSync } from 'node:zlib';
import { FESTA } from './server.mjs';
import { tamburo } from '../comune/melodie.js';
import { contapunti, impacca } from '../comune/contapunti.js';

// un PNG 32x32 a macchie, fatto a mano
const CRC = (b) => { let c = -1; for (const x of b) { c ^= x; for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (0xEDB88320 & -(c & 1)); } return (c ^ -1) >>> 0; };
function scarabocchio() {
  const pezzo = (t, d) => { const q = Buffer.concat([Buffer.from(t), d]), l = Buffer.alloc(4), c = Buffer.alloc(4); l.writeUInt32BE(d.length); c.writeUInt32BE(CRC(q)); return Buffer.concat([l, q, c]); };
  const h = Buffer.alloc(13); h.writeUInt32BE(32, 0); h.writeUInt32BE(32, 4); h[8] = 8; h[9] = 2; const col = [0, 1, 2].map(() => Math.random() * 255), r = 6 + Math.random() * 9, d = [];
  for (let y = 0; y < 32; y++) { d.push(0); for (let x = 0; x < 32; x++) d.push(...(Math.hypot(x - 16, y - 16) < r ? col : [255, 255, 255])); }
  return 'data:image/png;base64,' + Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), pezzo('IHDR', h), pezzo('IDAT', deflateSync(Buffer.from(d))), pezzo('IEND', Buffer.alloc(0))]).toString('base64');
}

const pausa = (ms) => new Promise((s) => setTimeout(s, ms));
export async function bot(url, { id, segreto }, { festa = FESTA, ogni = 700 } = {}) {
  const chiama = async (nome, dati) => {
    const r = await fetch(`${url}/rest/v1/rpc/${nome}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(dati) });
    return r.json();
  };
  let token = null, ver = null, v = null, fatto = '';
  for (;;) {
    try {
      if (!token) {
        const r = await chiama('entra', { p_festa: festa, p_id: id, p_segreto: segreto });
        if (!r.ok) { await pausa(3000); continue; }
        token = r.token; ver = null;
      }
      const r = await chiama('stato', { p_festa: festa, p_token: token, p_ver: ver });
      if (!r.ok) { if (r.errore === 'token') token = null; await pausa(5000); continue; }
      if (!r.uguale) { v = r; ver = r.ver; }
      const p = v.partita, io = p?.stato?.[id], chiave = `${p?.n}/${p?.turno}/${v.fase}/${p?.duello?.giro}/${p?.fune?.manche}/${p?.fune?.seme}/${p?.sfida?.giro}`;
      if (v.giocatori.find((g) => g.id === id)?.deve_bere) { await pausa(4000); await chiama('bevuto', { p_token: token }); }
      if (!v.pausa && fatto !== chiave) {
        if (v.fase === 'fune' && p.cerchio.includes(id)) {
          fatto = chiave; const f = p.fune, c = contapunti(f.brano, f.seme), sbaglio = 40 + Math.random() * 90, t0 = Date.now() - (v.ora - v.fase_inizio), { colpi } = tamburo(f.brano, f.seme);
          let j = 0;
          for (;;) {
            const t = Date.now() - t0; while (j < colpi.length && (colpi[j].fine || colpi[j].t) + 260 < t) { const k = colpi[j++], x = k.t + 90 + (Math.random() - .5) * 2 * sbaglio; if (Math.random() < .1) continue; c.avanza(x); c.tocca(x); if (k.fine) c.lascia(Math.random() < .85 ? k.fine + 100 : k.t + 350); }
            const r = await chiama('tira', { p_token: token, p_manche: `${p.n}.${f.manche}.${f.seme}`, p_punti: c.punti.toFixed(2), p_tocchi: c.tocchi, p_scivoli: impacca(c) });
            if (!r.ok || t > 122000) break; await pausa(600);
          }
        } else if (v.fase === 'sfida' && io?.vivo) {
          fatto = chiave; const d = p.sfida.dati, m = (valore) => chiama('sfida', { p_token: token, p_giro: `${p.n}.${p.sfida.giro}`, p_valore: valore, p_t: null });
          if (p.gioco === 'disegno') {
            await pausa(4000 + Math.random() * 15000); const q = (p_cosa, p_dato) => chiama('disegna', { p_token: token, p_giro: `${p.n}.${p.sfida.giro}`, p_cosa, p_dato }); await q('disegno', scarabocchio()); await q('finito', null);
          } else if (p.gioco === 'corsa') {
            const passo = 10 + Math.random() * 5, t0 = Date.now() - (v.ora - v.fase_inizio) + d.da; let arrivo = null;
            for (;;) { const t = Date.now() - t0, x = Math.min(d.lunga, Math.max(0, t) / 1000 * passo); if (x >= d.lunga) arrivo = Math.round(d.lunga / passo * 1000); const r = await chiama('corri', { p_token: token, p_giro: `${p.n}.${d.seme}`, p_gara: [t, x, t > 0 ? passo : 0, -99, -99, 0, arrivo] }); if (!r.ok || arrivo != null) break; await pausa(400); }
          } else if (p.gioco === 'quiz') { await pausa(d.da + Math.random() * 9000); await m(Math.floor(Math.random() * 5)); }
          else if (p.gioco === 'mestolo') { await m(1); await pausa(2000 + Math.random() * 6000); await m(0); }
          else if (p.gioco === 'ritmo') { await pausa(v.fase_fine - v.ora); await m(Math.floor(3000 + Math.random() * 7000)); }
          else { await pausa(p.gioco === 'frecce' ? 1800 + Math.random() * 1500 : 3200 + Math.random() * 1500); await m(p.gioco === 'frecce' && Math.random() < .85 ? [0, 1, 2, 3].find((x) => !d.frecce.includes(x)) : Math.floor(Math.random() * (d.colori || 4))); }
        } else if (v.fase === 'sfida_voto') {
          fatto = chiave; await pausa(500 + Math.random() * 5000); const altri = p.gioco === 'disegno' ? [...Array(p.disegno.quanti).keys()].filter((x) => x !== p.mio_numero) : [0, 1];
          await chiama('sfida', { p_token: token, p_giro: `${p.n}.${p.sfida.giro}`, p_valore: altri[Math.floor(Math.random() * altri.length)], p_t: null });
        } else if (v.fase === 'sfida_tema' && p.disegno.sceglie === id) {
          fatto = chiave; await pausa(3000); await chiama('disegna', { p_token: token, p_giro: `${p.n}.${p.sfida.giro}`, p_cosa: 'tema', p_dato: '' });
        } else if (v.fase === 'scelta' && io?.vivo) {
          fatto = chiave; await pausa(300 + Math.random() * 2500);
          const spara = io.colpi > 0 && Math.random() < 0.55;
          await chiama('scegli', { p_token: token, p_turno: p.turno, p_azione: spara ? 'spara' : Math.random() < 0.55 || io.scudi >= 2 ? 'ricarica' : 'scudo', p_lato: spara ? (Math.random() < 0.5 ? 'sx' : 'dx') : null });
        } else if (v.fase === 'duello_attesa' && io?.vivo) {
          fatto = chiave; await pausa(3000 + Math.random() * 6000);
          await chiama('spara_duello', { p_token: token, p_t: null });
        } else if (v.fase === 'premio' && p.vincitore === id) {
          fatto = chiave; await pausa(3000);
          const altri = v.giocatori.filter((g) => g.id !== id && g.cuori > 0);
          const ruba = altri.length && Math.random() < 0.6;
          const x = await chiama('premio', { p_token: token, p_tipo: ruba ? 'ruba' : 'acqua', p_bersaglio: ruba ? altri[Math.floor(Math.random() * altri.length)].id : null });
          if (!x.ok) fatto = '';
        }
      }
    } catch { /* rete */ }
    await pausa(ogni);
  }
}
