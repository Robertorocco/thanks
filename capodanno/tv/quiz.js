// Il quizzone sulla TV: voto del topic, domanda con quattro risposte, punti, classifica. Usa le fasi delle sfide.
import { div } from './regia.js';
import { inLinea, cartello, giocatore } from './scene.js';
import { gente, tempo } from './sfide.js';

const Q = v => v.partita?.quiz || {}, D = v => v.partita?.sfida?.dati || {};
const segno = n => n > 0 ? `+${n}` : n < 0 ? `−${-n}` : '0';

function etichetta(r, c, m, id, testo, cls = '') { const q = m.get(id); if (!q) return null; const t = c.metti(div(`percento ${cls}`, testo), r.strati.hud); t.style.left = `${q.x}px`; t.style.top = `${q.y - q.h * 1.13}px`; return t; }

// Domanda e risposte; le risposte compaiono dopo `da`. giusto != null = si scopre quella buona.
function tabellone(r, c, v, giusto = null) {
  const d = D(v), e = c.metti(div('quiz-tavola'), r.strati.hud), R = div('quiz-risposte'), giro = v.partita.sfida.giro;
  e.append(div('quiz-topic', `${d.topic} · ${giro} di 6`), div('quiz-domanda', d.domanda), R);
  const voci = (d.risposte || []).map((t, i) => { const b = div(`quiz-voce q${i}`); b.append(div('lettera', 'ABCD'[i]), div('', t)); if (giusto != null) b.classList.add('su', i === giusto ? 'giusta' : 'no'); R.append(b); return b; });
  return { e, voci };
}

// ================================================================== il voto
export function quizVoto(r, c, v) {
  const ids = v.partita.cerchio; gente(r, c, v, ids);
  const e = c.metti(div('quiz-voto'), r.strati.hud), carte = Q(v).topics.map((t, i) => { const q = div(`quiz-carta k${i}`), n = div('voti'); q.append(div('nome', t), n); e.append(q); return { q, n }; });
  cartello(c, 'VOTATE L’ARGOMENTO', 'giro quiz-titolo', 0); c.alle(0, () => r.suoni.suona('ingresso'));
  tempo(r, c, v, 0);
  let prima = -1;
  const segna = v => {
    const s = Object.values(v.partita?.scelte || {}), conto = [0, 1].map(k => s.filter(x => x.v === k).length);
    carte.forEach(({ q, n }, i) => { n.replaceChildren(...Array.from({ length: conto[i] }, () => div('voto'))); q.classList.toggle('avanti', conto[i] > conto[1 - i]); });
    for (const id of ids) r.persone.get(id)?.mostra({ online: inLinea(v, id), scelto: !!v.partita?.scelte?.[id] });
    if (prima >= 0 && s.length > prima) r.suoni.suona('scelto'); prima = s.length;
  };
  segna(v); return { aggiorna: segna };
}

// ================================================================== la domanda
export function quizDomanda(r, c, v) {
  const d = D(v), ids = v.partita.cerchio, primo = (v.partita.sfida.giro - 1) % 3 === 0; gente(r, c, v, ids);
  const leggi = primo ? Math.max(0, d.da - 3500) : 0;      // al cambio di argomento prima si annuncia quello
  if (leggi > 600) { cartello(c, d.topic, 'giro quiz-argomento', 0, leggi - 350); c.alle(0, () => r.suoni.suona('ingresso')); }
  const { e, voci } = tabellone(r, c, v); e.classList.add('attesa');
  c.alle(leggi, tardi => { e.classList.remove('attesa'); if (!tardi) r.suoni.suona('transizione'); }, { sempre: true });
  voci.forEach((b, i) => c.alle(Math.max(0, d.da - 450) + i * 130, tardi => { b.classList.add('su'); if (!tardi) r.suoni.suona('pop'); }, { sempre: true }));
  tempo(r, c, v, d.da);
  const fine = v.fase_fine - v.fase_inizio; for (let k = 5; k > 0; k--) c.alle(fine - k * 1000, () => r.suoni.suona('tic', k === 1));
  const scelti = new Set();
  const segna = v => { for (const id of ids) { const P = r.persone.get(id), s = v.partita?.scelte?.[id]; if (!P) continue; P.mostra({ online: inLinea(v, id), scelto: !!s }); if (s && !scelti.has(id)) { scelti.add(id); if (c.adesso() > 700) r.suoni.suona('scelto'); } } };
  segna(v); return { aggiorna: segna };
}

// ================================================================== giusta o sbagliata
export function quizEsito(r, c, v) {
  const e = v.partita.sfida.esito || {}, ids = e.prima || [], punti = Q(v).punti || {}, m = gente(r, c, v, ids), cima = Math.max(...ids.map(id => punti[id] ?? 0));
  tabellone(r, c, v, e.segreto?.giusto); c.alle(60, () => r.suoni.suona('segnale'));
  const messe = [];
  c.alle(700, tardi => {
    for (const id of ids) { const P = r.persone.get(id), k = e.delta?.[id] ?? 0; if (!P) continue; messe.push(etichetta(r, c, m, id, segno(k), k > 0 ? 'bene' : k < 0 ? 'male' : 'zero')); P.mostra({ umore: k > 0 ? 'felice' : k < 0 ? 'triste' : 'normale' }); P.posa(k > 0 ? 'esulta' : k < 0 ? 'triste' : 'fermo'); }
    if (!tardi) r.suoni.suona(ids.some(id => e.delta?.[id] > 0) ? 'moneta' : 'perde');
  }, { sempre: true });
  c.alle(3100, tardi => {
    for (const t of messe) t?.remove();
    for (const id of ids) { etichetta(r, c, m, id, `${punti[id] ?? 0}`, cima > 0 && punti[id] === cima ? 'primo' : ''); const P = r.persone.get(id); P?.posa('fermo'); P?.mostra({ umore: 'normale' }); }
    if (!tardi) r.suoni.suona('pop');
  }, { sempre: true });
  return {};
}

// ================================================================== la classifica, dall'ultimo al primo
export function quizPodio(r, c, v) { gente(r, c, v, v.partita.cerchio); return podio(r, c, v, Q(v).ordine || [], id => `${Q(v).punti?.[id] ?? 0}`); }
export function podio(r, c, v, ordine, valore) {
  const n = ordine.length, col = Math.ceil(n / 5);
  const e = c.metti(div('quiz-podio'), r.strati.hud); if (col === 1) e.style.left = e.style.right = '510px'; e.style.gridTemplateColumns = `repeat(${col},minmax(0,1fr))`;
  e.style.gridTemplateRows = `repeat(${Math.min(5, n)},78px)`; cartello(c, 'CLASSIFICA', 'giro quiz-titolo', 0); c.alle(0, () => r.suoni.suona('transizione'));
  const passo = Math.min(520, 4200 / Math.max(1, n - 1));
  ordine.forEach((id, i) => {
    const q = div(`quiz-posto ${i ? '' : 'primo'}`); q.append(div('num', `${i + 1}`), div('nome', giocatore(v, id)?.nick || ''), div('tot', valore(id))); e.append(q);
    c.alle(600 + (n - 1 - i) * passo + (i ? 0 : 900), tardi => {
      q.classList.add('su'); if (!tardi) r.suoni.suona(i ? 'pop' : 'vittoria');
      if (!i) { const P = r.persone.get(id); P?.posa('esulta'); P?.mostra({ umore: 'felice', evidenzia: true }); if (!tardi) r.particelle.coriandoli(90); }
    }, { sempre: true });
  });
  c.allaFine(() => r.persone.get(ordine[0])?.mostra({ evidenzia: false }));
  return {};
}
