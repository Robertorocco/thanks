// Il quizzone sul telefono: due argomenti da votare, poi quattro risposte. Non rispondere vale zero; "Passo" lo dice subito a tutti.
import { oraServer, chiama } from '../comune/api.js';
import { SFIDE } from '../comune/sfide.js';
import { h, testo, vibra } from './util.js';

const segno = n => n > 0 ? `+${n}` : n < 0 ? `−${-n}` : '0';

export function vistaQuiz(ctx) {
  const alto = h('p', { class: 'alto' }), titolo = h('h1', { class: 'titolo' }), nodo = h('i'), barra = h('div', { class: 'quiz-barra' }, nodo), voci = h('div', { class: 'voci' }), passa = h('button', { class: 'passo', 'data-v': 4 }, 'Passo');
  const el = h('section', { class: 'quiz' }, alto, titolo, barra, voci, passa);
  let v = null, k = '', mia = null, viva = true, aperte = false;
  const S = () => v?.partita?.sfida || {}, Q = () => v?.partita?.quiz || {}, chiave = () => `${v.partita.n}.${S().giro}`;

  async function manda(valore, t) {
    const giro = chiave(), fase = v.fase;
    for (let i = 0; i < 12 && viva; i++) {
      try { const r = await chiama('sfida', { p_token: ctx.app.token, p_giro: giro, p_valore: String(valore), p_t: String(Math.round(t)) }, { attesa: 2500 }); if (!r.ok && r.errore === 'token') ctx.tokenPerso(); return; } catch { await new Promise(ok => setTimeout(ok, 150)); }
      if (chiave() !== giro || v.fase !== fase) return;
    }
  }
  const segna = () => { el.classList.toggle('fatto', mia != null); for (const b of [...voci.children, passa]) b.classList.toggle('mio', mia != null && +b.dataset.v === mia); };
  el.addEventListener('pointerdown', e => {
    const b = e.target.closest('button'); if (e.button || !b || !v || v.pausa || mia != null || !aperte) return; e.preventDefault();
    mia = +b.dataset.v; vibra(25); manda(mia, oraServer() - v.fase_inizio); segna();
    if (v.fase === 'sfida_voto') testo(alto, 'Votato!');
  });
  const metti = (nomi, cls) => { voci.className = `voci ${cls}`; voci.replaceChildren(...nomi.map((t, i) => h('button', { 'data-v': i, class: `q${i}` }, cls === 'quattro' ? h('b', {}, 'ABCD'[i]) : null, h('span', {}, t)))); };

  return {
    el,
    aggiorna(nuova) {
      v = nuova; const nk = `${v.fase}.${v.partita.n}.${S().giro}.${v.fase_inizio}`, scelta = v.partita.mia_scelta?.v;
      if (nk === k) { if (mia == null && scelta != null) { mia = scelta; segna(); } return; }
      k = nk; mia = scelta ?? null; aperte = false; el.dataset.fase = v.fase; el.classList.remove('aperta'); passa.hidden = barra.hidden = true; titolo.className = 'titolo';
      const d = S().dati || {}, e = S().esito, punti = Q().punti || {}, io = v.io;
      if (v.fase === 'sfida_via') { testo(alto, SFIDE.quiz.nome); testo(titolo, 'Guarda la TV'); metti([], ''); vibra([40, 60, 40]); }
      else if (v.fase === 'sfida_voto') { testo(alto, mia == null ? 'Vota l’argomento' : 'Votato!'); testo(titolo, ''); metti(Q().topics || [], 'due'); barra.hidden = false; aperte = true; el.classList.add('aperta'); vibra(40); }
      else if (v.fase === 'sfida') { testo(alto, `${d.topic} · ${S().giro} di 6`); testo(titolo, d.domanda); titolo.classList.add('domanda'); metti(d.risposte || [], 'quattro'); passa.hidden = barra.hidden = false; }
      else if (v.fase === 'sfida_esito') {
        const n = e?.delta?.[io] ?? 0, g = e?.segreto?.giusto; mia = e?.scelte?.[io]?.v ?? null; testo(alto, `Totale: ${punti[io] ?? 0}`); testo(titolo, segno(n)); titolo.classList.add('punti', n > 0 ? 'bene' : n < 0 ? 'male' : 'zero');
        metti(d.risposte || [], 'quattro'); [...voci.children].forEach((b, i) => b.classList.add(i === g ? 'giusta' : i === mia ? 'errata' : 'spenta')); vibra(n > 0 ? [40, 40, 40] : n < 0 ? [250] : 20);
      } else {
        const o = Q().ordine || [], i = o.indexOf(io); testo(alto, 'Guarda la TV'); testo(titolo, i < 0 ? '' : `${punti[io] ?? 0} punti`); metti([], '');
      }
      segna(); if (v.fase === 'sfida_esito') el.classList.remove('fatto');
    },
    battito(ora) {
      if (!v || v.pausa || !['sfida', 'sfida_voto'].includes(v.fase)) return;
      const da = v.fase === 'sfida' ? S().dati?.da || 0 : 0, t = ora - v.fase_inizio, dura = v.fase_fine - v.fase_inizio;
      nodo.style.transform = `scaleX(${Math.max(0, Math.min(1, 1 - (t - da) / (dura - da))).toFixed(4)})`;
      const ora_aperte = t >= da && t < dura + 300; if (ora_aperte !== aperte) { aperte = ora_aperte; el.classList.toggle('aperta', aperte); if (aperte) vibra(20); }
    },
    smonta() { viva = false; },
  };
}
