// Il capolavoro sulla TV: chi sceglie, tutti al lavoro, la galleria da votare, il piu' bello e quello da prendere in giro.
import { div } from './regia.js';
import { inLinea, cartello, giocatore } from './scene.js';
import { gente, tempo } from './sfide.js';
import { podio } from './quiz.js';
import { disegnoDi } from '../comune/disegni.js';

const D = v => v.partita?.disegno || {}, S = v => v.partita?.sfida || {}, chiave = v => `${v.partita.n}.${S(v).giro}`, voti = n => (n === 1 ? '1 voto' : `${n || 0} voti`);
const SFOTTO = ['Ma che roba è?', 'Mio cugino di tre anni…', 'L’ha fatto con i piedi?', 'Al rogo!', 'Chiamate un medico!', 'Il bidello lo fa meglio', 'Gli occhi! I miei occhi!', 'Ritirategli la matita'];

// un foglio appeso: l'immagine arriva quando arriva
function quadro(v, numero, lato, cls = '') {
  const e = div(`dis-quadro ${cls}`), i = document.createElement('img'); e.style.width = e.style.height = `${lato}px`; i.alt = ''; i.style.visibility = 'hidden'; e.append(i);
  if (numero != null && numero >= 0) disegnoDi(chiave(v), numero).then(u => { if (u) { i.src = u; i.style.visibility = ''; } }); else { i.remove(); e.append(div('vuoto', 'Foglio bianco')); }
  return e;
}
function galleria(r, c, v, n, alto = 156) {
  let col = 1, lato = 0; const sotto = 62; for (let k = 1; k <= n; k++) { const l = Math.min(1800 / k - 24, (1050 - alto) / Math.ceil(n / k) - sotto); if (l > lato) { lato = l; col = k; } } lato = Math.min(lato, 620);
  const e = c.metti(div('dis-galleria'), r.strati.hud); e.style.top = `${alto}px`; e.style.width = `${col * (lato + 24)}px`;
  return Array.from({ length: n }, (_, i) => { const b = div('dis-posto'), t = div('dis-sotto', String(i + 1)); b.style.width = `${lato + 24}px`; b.append(quadro(v, i, lato), t); e.append(b); return { b, t }; });
}
const tema = (r, c, v, cls = '') => c.metti(div(`dis-tema ${cls}`, D(v).tema || ''), r.strati.hud);

// ================================================================== qualcuno sceglie
export function disegnoTema(r, c, v) {
  const id = D(v).sceglie, g = giocatore(v, id); gente(r, c, v, v.partita.cerchio.filter(x => x !== id)); const P = r.persone.get(id);
  if (P) { P.azzera(); P.mostra({ nome: false, cuori: null, umore: 'felice', evidenzia: true }); if (!P.in) P.metti(960, 620, 400); P.vai(960, 600, 400, { dur: 500 }); c.allaFine(() => P.mostra({ evidenzia: false })); }
  cartello(c, `${g?.nick || ''} sceglie cosa disegnare`, 'giro dis-titolo', 0); c.alle(0, () => r.suoni.suona('ingresso')); tempo(r, c, v, 0);
  const f = c.metti(div('dis-fumetto', '?'), r.strati.hud); for (let k = 1; k < 20; k++) c.alle(k * 1000, () => { f.textContent = ['?', '…', '!?', '…'][k % 4]; });
  return {};
}

// ================================================================== si disegna
export function disegnoGara(r, c, v) {
  const ids = v.partita.cerchio; gente(r, c, v, ids); tema(r, c, v, 'grande'); c.alle(0, () => r.suoni.suona('segnale')); tempo(r, c, v, 0);
  const n = c.metti(div('dis-secondi'), r.strati.hud), dura = v.fase_fine - v.fase_inizio; let prima = null;
  c.ogniFrame(t => { const s = Math.max(0, Math.ceil((dura - t) / 1000)); if (s !== prima) { prima = s; n.textContent = s; n.classList.toggle('poco', s <= 10); } });
  for (let k = 5; k > 0; k--) c.alle(dura - k * 1000, () => r.suoni.suona('tic', k === 1)); c.alle(dura, () => r.suoni.suona('scudo'));
  const fatti = new Set();
  const segna = v => { for (const id of ids) { const P = r.persone.get(id), s = !!v.partita?.scelte?.[id]; if (!P) continue; P.mostra({ online: inLinea(v, id), scelto: s }); if (s !== fatti.has(id)) { if (s) { fatti.add(id); P.posa('esulta'); if (c.adesso() > 700) r.suoni.suona('scelto'); } else { fatti.delete(id); P.posa('fermo'); } } } };
  segna(v); return { aggiorna: segna };
}

// ================================================================== la galleria
export function disegnoVoto(r, c, v) {
  r.persone.solo([], 300); tema(r, c, v); galleria(r, c, v, D(v).quanti || 0); c.alle(0, () => r.suoni.suona('transizione')); tempo(r, c, v, 0);
  const e = c.metti(div('dis-conto'), r.strati.hud), dura = v.fase_fine - v.fase_inizio; let prima = 0; for (let k = 5; k > 0; k--) c.alle(dura - k * 1000, () => r.suoni.suona('tic', k === 1));
  const segna = v => { const n = Object.keys(v.partita?.scelte || {}).length; e.textContent = `Votate! ${n}`; if (n > prima) r.suoni.suona('scelto'); prima = n; };
  segna(v); return { aggiorna: segna };
}

// ================================================================== i voti, il piu' bello, il piu' deriso
export function disegnoEsito(r, c, v) {
  const e = S(v).esito || {}, m = e.mostra || [], prima = e.prima || [], V = id => e.voti?.[id] ?? 0;
  r.persone.solo([], 200); const t = tema(r, c, v), q = galleria(r, c, v, m.length);
  q.forEach((x, i) => { x.t.textContent = giocatore(v, m[i])?.nick || ''; x.b.classList.add('firmato'); });
  if (!e.vince) { cartello(c, 'Non ha votato nessuno!', 'giro', 400); c.alle(400, () => r.suoni.suona('perde')); return {}; }
  const fila = m.map((id, i) => [id, i]).sort((a, b) => V(a[0]) - V(b[0])), passo = Math.min(260, 1900 / Math.max(1, m.length));
  fila.forEach(([id, i], k) => c.alle(700 + k * passo, tardi => { const b = div(`dis-bollo ${id === e.vince ? 'oro' : ''}`, String(V(id))); q[i].b.append(b); if (!tardi) r.suoni.suona('pop'); }, { sempre: true }));
  // un disegno alla volta, con l'autore accanto e gli altri sotto
  const primo = 4600, secondo = 9000; let scena = [];
  const mostra = (id, tardi, { titolo, cls, umore, posa }) => {
    for (const x of scena) x.remove(); scena = []; q[0]?.b.parentNode?.remove(); t.remove(); const altri = prima.filter(x => x !== id); gente(r, c, v, altri);
    const f = c.metti(quadro(v, m.indexOf(id), 480, `solo ${cls}`), r.strati.hud), T = c.metti(div(`dis-sentenza ${cls}`, titolo), r.strati.hud), n = c.metti(div(`dis-firma ${cls}`, `${giocatore(v, id)?.nick || ''} · ${voti(V(id))}`), r.strati.hud); scena.push(f, T, n);
    const P = r.persone.get(id); if (P) { P.azzera(); P.mostra({ nome: false, umore, evidenzia: cls === 'bello' }); P.metti(1420, 640, 400); P.posa(posa); }
  };
  c.alle(primo, tardi => { mostra(e.vince, tardi, { titolo: 'Il più votato!', cls: 'bello', umore: 'felice', posa: 'esulta' }); for (const id of prima) if (id !== e.vince) r.persone.get(id)?.posa('esulta'); if (!tardi) { r.suoni.suona('vittoria'); r.particelle.coriandoli(110); } }, { sempre: true });
  if (e.deriso) {
    c.alle(secondo, tardi => {
      const vuoto = !m.includes(e.deriso); mostra(e.deriso, tardi, { titolo: vuoto ? 'Non ha disegnato niente!' : SFOTTO[(v.partita.n * 2 + S(v).giro) % SFOTTO.length], cls: 'brutto', umore: 'triste', posa: 'triste' });
      for (const id of prima) if (id !== e.deriso) { const P = r.persone.get(id); P?.mostra({ umore: 'felice' }); P?.posa('esulta'); } if (!tardi) { r.suoni.suona('risata'); r.scossa?.(); }
    }, { sempre: true });
    for (let k = 0; k < 7; k++) c.alle(secondo + 700 + k * 560, () => { const x = 760 + Math.sin(k * 2.4) * 170, y = 380 + Math.cos(k * 3.1) * 150, b = c.metti(div('dis-pomodoro'), r.strati.hud); b.style.left = `${x}px`; b.style.top = `${y}px`; scena.push(b); r.suoni.suona('splat'); r.particelle.gocce(x, y, 12, '#ef3e4a'); });
    for (let k = 0; k < 9; k++) c.alle(secondo + 500 + k * 430, () => { const b = c.metti(div('dis-ahah', 'AH AH!'), r.strati.hud); b.style.left = `${140 + (k * 617) % 1560}px`; b.style.top = `${600 + (k * 97) % 190}px`; b.style.rotate = `${(k * 37) % 30 - 15}deg`; scena.push(b); setTimeout(() => b.remove(), 900); });
    c.alle(secondo + 2500, () => r.suoni.suona('risata'));
  }
  c.allaFine(() => { for (const id of prima) r.persone.get(id)?.mostra({ evidenzia: false, umore: 'normale' }); });
  return {};
}

export function disegnoPodio(r, c, v) { gente(r, c, v, v.partita.cerchio); return podio(r, c, v, D(v).ordine || [], id => voti(D(v).punti?.[id])); }
