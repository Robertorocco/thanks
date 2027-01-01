// Il tutorial di ogni gioco: tre vignette che si accendono una alla volta, poche parole. Sta dentro la prima fase del gioco,
// se dura abbastanza (durate.benvenuto, raduno, squadre, sfida_via); l'host lo taglia con "Salta fase".
import { div } from './regia.js';
import { icona } from '../telefono/icone.js';
import { BANDIERE } from '../comune/sfide.js';
import { disegno as cavallo } from '../comune/cavallo.js';
import { OSTACOLI } from '../comune/pista.js';

const K = '#0b0f26', T = `stroke="${K}" stroke-width="7" stroke-linejoin="round" stroke-linecap="round"`;
// tutto in un disegno 320x250, centro 0,0
const ico = (nome, x, y, l, cls = '') => `<g class="${cls}"><svg x="${x - l / 2}" y="${y - l / 2}" width="${l}" height="${l}" viewBox="0 0 64 64">${icona(nome).innerHTML}</svg></g>`;
const mano = (x, y, cls) => `<g transform="translate(${x},${y})"><g class="${cls}"><path d="M-11,2 Q-11,-10 0,-10 Q11,-10 11,2 V34 Q34,34 44,46 Q50,54 46,76 L40,100 H-12 L-32,66 Q-38,54 -28,50 Q-20,48 -11,58 Z" fill="#ffd2ad" ${T}/></g></g>`;
const tel = (dentro, x = 0) => `<g transform="translate(${x},0)"><rect x="-74" y="-118" width="148" height="236" rx="24" fill="#38468f" ${T}/><rect x="-60" y="-100" width="120" height="200" rx="10" fill="#141a3c"/>${dentro}</g>`;
const tasto = (x, y, w, h, col, dentro = '', cls = '') => `<g class="${cls}"><rect x="${x - w / 2}" y="${y - h / 2}" width="${w}" height="${h}" rx="12" fill="${col}" ${T}/>${dentro}</g>`;
const faccia = (x, y, k, cls, col = '#ffd2ad', triste = false) => `<g transform="translate(${x},${y}) scale(${k})"><g class="${cls}"><path d="M-46,110 C-50,50 -24,40 0,40 C24,40 50,50 46,110 Z" fill="#8d5bff" ${T}/><ellipse rx="42" ry="48" fill="${col}" ${T}/><path d="M-34,-32 L0,-86 L34,-32 Q0,-46 -34,-32 Z" fill="#ef3e4a" ${T}/><circle cx="-15" cy="-4" r="6" fill="${K}"/><circle cx="15" cy="-4" r="6" fill="${K}"/><path d="${triste ? 'M-14,26 Q0,12 14,26' : 'M-16,14 Q0,32 16,14'}" fill="none" ${T}/></g></g>`;
const frec = (d, x, y, l, col, cls = '') => `<g transform="translate(${x},${y})"><g class="${cls}"><path transform="rotate(${d * 90}) scale(${l / 120})" d="M0,-52 L46,0 H20 V50 H-20 V0 H-46 Z" fill="${col}" stroke="${K}" stroke-width="${7 * 120 / l}" stroke-linejoin="round"/></g></g>`;
const band = (f, x, y, k, cls = '') => `<g transform="translate(${x},${y}) scale(${k})"><g class="${cls}"><path d="M0,-70 V80" stroke="${K}" stroke-width="18" stroke-linecap="round"/><path d="M0,-70 V80" stroke="#e8c48a" stroke-width="7" stroke-linecap="round"/><path d="M4,-68 Q34,-80 58,-66 T106,-68 V-2 Q82,10 58,-2 T4,0 Z" fill="${BANDIERE[f].col}" ${T}/><path transform="translate(55,-34) scale(1.2)" d="${BANDIERE[f].d}" fill="#fff" stroke="${K}" stroke-width="3" stroke-linejoin="round"/></g></g>`;
const simbolo = (f, x, y, k = 1) => `<path transform="translate(${x},${y}) scale(${k})" d="${BANDIERE[f].d}" fill="#fff" stroke="${K}" stroke-width="4" stroke-linejoin="round"/>`;
const croce = (x, y, l) => `<path d="M${x - l},${y - l} L${x + l},${y + l} M${x + l},${y - l} L${x - l},${y + l}" stroke="${K}" stroke-width="30" stroke-linecap="round"/><path d="M${x - l},${y - l} L${x + l},${y + l} M${x + l},${y - l} L${x - l},${y + l}" stroke="#ef3e4a" stroke-width="17" stroke-linecap="round"/>`;
const scritta = (t, x, y, px, col = '#ffc83d', cls = '') => `<text class="${cls}" x="${x}" y="${y}" font-size="${px}" text-anchor="middle" fill="${col}" stroke="${K}" stroke-width="${px / 5}" stroke-linejoin="round" paint-order="stroke">${t}</text>`;
const pentola = '<path d="M-130,40 H130 L118,118 H-118 Z" fill="#6f7ba6" ' + T + '/><rect x="-142" y="28" width="284" height="24" rx="12" fill="#aeb9d6" ' + T + '/>';
// chi sta in pentola non deve spuntare da sotto
const BORDO = '<clipPath id="t-bordo"><rect x="-200" y="-200" width="400" height="250"/></clipPath>';
const righe = `<rect x="-140" y="-70" width="280" height="140" rx="20" fill="#232c63" ${T}/>`;
const nota = (x, s, i) => `<g class="t-nota" style="--i:${i}"><circle cx="${x}" cy="${s ? -28 : 28}" r="21" fill="${s ? '#ffc020' : '#ef3e4a'}" ${T}/></g>`;

// [disegno, parole]; `fine` = chi esce e chi vince
const TUTORIAL = {
  corsa: { nome: 'Al galoppo!', fine: 'Chi clicca prima del VIA parte in ritardo. Vince il primo!', passi: [
    [tel(tasto(0, 0, 104, 130, '#ef3e4a', ico('ferro', 0, 0, 78), 't-premi')) + mano(18, 14, 't-tocca') + scritta('x5', 112, -50, 74, '#ffc83d', 't-pulsa'), 'Galoppa: 5 clic al secondo'],
    [`<rect x="-120" y="92" width="74" height="22" rx="9" fill="#3ecf8e" ${T}/><svg x="-36" y="18" width="92" height="100" viewBox="0 0 100 110">${OSTACOLI[0].replace(/^<svg[^>]*>|<\/svg>$/g, '')}</svg><svg x="-142" y="-122" width="280" height="200" viewBox="0 0 350 250">${cavallo(9)}</svg>`, 'Salta dalla striscia verde'],
    [`<rect x="-130" y="-20" width="260" height="56" rx="26" fill="${K}"/><rect class="t-svuota" x="-118" y="-8" width="236" height="32" rx="14" fill="#3ecf8e"/>` + scritta('FIATO', 0, -52, 62), 'Troppi clic e resti senza fiato'],
    [ico('carota', 0, -10, 190, 't-pulsa'), 'Una carota: 2 secondi di scatto'],
  ] },
  cuori: { nome: 'Cuori e shot', fine: 'Si parte con tre cuori', passi: [
    [ico('cuore', -98, 0, 100) + ico('cuore', 0, 0, 100) + ico('cuorevuoto', 98, 0, 100) + ico('cuore', 98, 0, 100, 't-perso'), 'Perdi un gioco: perdi un cuore'],
    [[-98, 0, 98].map(x => ico('cuorevuoto', x, -70, 74)).join('') + ico('shot', 0, 52, 150, 't-pulsa'), 'Tre cuori persi: uno shot!'],
    [ico('corona', 0, -88, 84, 't-pulsa') + ico('cuore', -82, 14, 100) + scritta('+1', -82, 122, 66, '#7dffbe') + ico('cuore', 82, 14, 100) + scritta('−1', 82, 122, 66, '#ff8f98') + scritta('o', 0, 34, 54, '#fff4dc'), 'Vinci: un cuore a te, o uno in meno a un altro'],
  ] },
  '007': { nome: '007', fine: 'L’ultimo rimasto vince', passi: [
    [ico('proiettile', -40, 0, 170, 't-pulsa') + scritta('+1', 85, 30, 100), 'Ricarica per avere un colpo'],
    [ico('scudo', -20, 0, 210, 't-pulsa') + ico('bang', 105, -40, 90, 't-lampo'), 'Lo scudo ti ripara: massimo 2 di fila'],
    [faccia(-115, 0, .62, '', '#ffd2ad', true) + faccia(115, 0, .62, '', '#c98a5c', true) + ico('pistola', 0, 0, 120, 't-voltati'), 'Spara a chi hai accanto'],
  ] },
  fune: { nome: 'Tiro alla fune', fine: 'Vince chi prende due manche', passi: [
    [tel(`<circle r="46" fill="#fff4dc" stroke="#ef3e4a" stroke-width="14"/>`) + ico('grancassa', -118, -60, 84, 't-pulsa') + mano(12, 14, 't-tocca'), 'Tocca a ogni colpo di tamburo'],
    [tel(`<circle r="46" fill="#fff4dc" stroke="#38468f" stroke-width="14"/><circle class="t-riempi" r="46" fill="none" stroke="#ffc83d" stroke-width="14" pathLength="100" transform="rotate(-90)"/>`) + mano(12, 14, 't-tieni'), 'Nota lunga: tieni premuto'],
    [scritta('OH ISSA!', 0, -50, 66, '#ffc83d', 't-pulsa') + [-105, -35, 35, 105].map((x, i) => faccia(x, 60, .5, 't-tira', i % 2 ? '#c98a5c' : '#ffd2ad')).join(''), 'Tutti insieme, vale di più'],
  ] },
  bandiere: { nome: 'Babbo dice', fine: 'Esce chi sbaglia, o il più lento', passi: [
    [band(1, -40, 30, 1.3, 't-alza'), 'Babbo Natale alza una bandierina'],
    [tel(tasto(0, -48, 100, 78, BANDIERE[0].col, simbolo(0, 0, -48, 1.2)) + tasto(0, 46, 100, 78, BANDIERE[1].col, simbolo(1, 0, 46, 1.2), 't-premi')) + mano(20, 54, 't-tocca'), 'Tocca subito la stessa'],
    [band(0, -40, 40, 1.15, 't-finta') + croce(70, 55, 34), 'Se fa finta, non toccare'],
  ] },
  frecce: { nome: 'Non guardare!', fine: 'Esce chi sbaglia, o il più lento', passi: [
    [frec(0, 0, -62, 100, '#ef3e4a', 't-pulsa') + frec(3, -90, 50, 100, '#2f80d8', 't-pulsa') + frec(1, 90, 50, 100, '#ffc020', 't-pulsa'), 'Guarda bene le frecce'],
    [frec(0, 0, -72, 74, '#ef3e4a') + frec(3, -90, 0, 74, '#2f80d8') + frec(1, 90, 0, 74, '#ffc020') + scritta('?', 0, 108, 96, '#7dffbe', 't-pulsa'), 'Una direzione manca'],
    [tel([[0, 0, -66], [3, -34, 0], [1, 34, 0], [2, 0, 66]].map(([d, x, y]) => frec(d, x, y, 54, d === 2 ? '#3ecf8e' : '#fff4dc', d === 2 ? 't-premi' : '')).join('')) + mano(14, 72, 't-tocca'), 'Tocca quella'],
  ] },
  mestolo: { nome: 'La mestolata', fine: 'Esce anche il primo che scende', passi: [
    [`<g clip-path="url(#t-bordo)">${faccia(-70, -20, .8, 't-su')}</g>` + pentola.replace('<path', '<g transform="translate(-70,20) scale(.55)"><path') + '</g>' + tel(`<circle r="44" fill="#ffc83d" ${T}/>`, 90) + mano(98, 14, 't-tieni'), 'Tieni premuto: testa fuori'],
    [`<g clip-path="url(#t-bordo)">${faccia(-70, -20, .8, 't-giu')}</g>` + pentola.replace('<path', '<g transform="translate(-70,20) scale(.55)"><path') + '</g>' + tel(`<circle r="44" fill="#6a78a5" ${T}/>`, 90) + mano(98, 14, 't-molla'), 'Molla: giù, e non risali più'],
    [faccia(0, 0, .8, 't-botta', '#ffd2ad', true) + pentola + ico('mestolo', 10, -70, 130, 't-cala'), 'Il mestolo prende chi è fuori'],
  ] },
  quiz: { nome: 'Il quizzone', fine: 'Sei domande: vince chi fa più punti', passi: [
    [tasto(-78, -10, 132, 150, '#7a48ec', scritta('?', -78, 18, 90)) + tasto(78, -10, 132, 150, '#28a869', scritta('?', 78, 18, 90), 't-premi') + mano(88, 40, 't-tocca'), 'Votate l’argomento: dura tre domande'],
    [scritta('+100', 0, -34, 100, '#7dffbe', 't-pulsa') + `<rect x="-130" y="26" width="260" height="38" rx="19" fill="#141a3c" ${T}/><rect x="-124" y="32" width="150" height="26" rx="13" fill="#ffc83d"/>`, 'Prima rispondi, più punti fai'],
    [scritta('−25', 0, -34, 100, '#ff8f98') + tasto(0, 60, 190, 74, '#4b5bb5', scritta('Passo', 0, 76, 44, '#fff4dc'), 't-premi'), 'Errore: −25. Se non sai, passa'],
  ] },
  disegno: { nome: 'Il capolavoro', fine: 'Due disegni: vince chi prende più voti in tutto', passi: [
    [faccia(0, 0, .8, 't-pulsa') + scritta('?', 92, -44, 110, '#ffc83d', 't-pulsa'), 'Uno a caso decide cosa si disegna'],
    [tel(`<rect x="-54" y="-94" width="108" height="130" rx="6" fill="#fff"/><path class="t-pulsa" d="M-34,10 Q-20,-70 0,-30 T34,-60" fill="none" stroke="#e8262d" stroke-width="12" stroke-linecap="round"/><g ${T}><circle cx="-36" cy="66" r="13" fill="#ef3e4a"/><circle cx="0" cy="66" r="13" fill="#ffc83d"/><circle cx="36" cy="66" r="13" fill="#3ecf8e"/></g>`) + mano(24, 24, 't-tocca'), 'Disegnate tutti: 90 secondi'],
    [[-84, 0, 84].map((x, i) => `<g class="${i === 1 ? 't-premi' : ''}"><rect x="${x - 38}" y="-60" width="76" height="76" rx="8" fill="#fff" ${T}/></g>` + scritta(String(i + 1), x, 6, 60, ['#4cc9f0', '#3ecf8e', '#ff8a3d'][i])).join('') + mano(6, 34, 't-tocca'), 'Votate il più bello, non il vostro'],
    [`<rect x="-62" y="-104" width="124" height="124" rx="10" fill="#fff" ${T}/><path d="M-30,-10 L0,-70 L26,-20 M-20,-40 H30" fill="none" stroke="#7d7d7d" stroke-width="9" stroke-linecap="round"/><circle class="t-pulsa" cx="20" cy="-34" r="26" fill="#ef3e4a" ${T}/>` + scritta('AH AH!', 0, 96, 72, '#ff8f98', 't-pulsa'), 'Il meno votato viene deriso'],
  ] },
  ritmo: { nome: 'A ritmo', fine: 'Vince la media migliore: gli ultimi giri valgono di più', passi: [
    [righe + [[-95, 0], [-32, 0], [32, 1], [95, 0]].map(([x, s], i) => nota(x, s, i)).join(''), 'Ascolta il ritmo'],
    [tel(tasto(0, -48, 100, 78, '#ffc020', ico('piatto', 0, -48, 60)) + tasto(0, 46, 100, 78, '#ef3e4a', ico('grancassa', 0, 46, 60), 't-premi')) + mano(20, 54, 't-tocca'), 'Ripetilo uguale'],
    [ico('corona', 0, -78, 90, 't-pulsa') + righe.replace('<rect', '<rect transform="translate(0,34) scale(1,.8)"') + [-95, -32, 32].map(x => `<circle cx="${x}" cy="34" r="20" fill="#ef3e4a" ${T}/>`).join('') + '<g class="t-nuova"><circle cx="95" cy="34" r="24" fill="#3ecf8e" ' + T + '/><path d="M95,23 V45 M84,34 H106" stroke="#fff" stroke-width="7" stroke-linecap="round"/></g>', 'Il migliore aggiunge un colpo'],
  ] },
};

// Da `da` a `a` (ms dall'inizio della fase). Se arriviamo a meta', le vignette gia' passate sono gia' accese.
export function tutorial(r, c, gioco, da, a) {
  const G = TUTORIAL[gioco]; if (!G || a - da < 5000) return false;
  c.alle(da, tardi => {
    if (c.adesso() >= a) return;
    const e = c.metti(div(`tutorial${tardi ? ' subito' : ''}`), r.strati.hud), carte = div('vignette'), quanti = G.passi.length, passo = Math.min(quanti > 3 ? 3000 : 2300, (a - da - 900) / quanti);
    carte.classList.toggle('quattro', quanti > 3);
    e.append(div('nome', G.nome), carte, div('fine', G.fine));
    G.passi.forEach(([disegno, parole], i) => {
      const q = div('vignetta'), d = div('disegno'); d.innerHTML = `<svg viewBox="-165 -128 330 300">${BORDO}${disegno}</svg>`; q.append(div('num', String(i + 1)), d, div('parole', parole)); carte.append(q);
      c.alle(da + 250 + i * passo, tardi => { for (const x of carte.children) x.classList.remove('ora'); q.classList.add('su', 'ora'); if (!tardi) r.suoni.suona('pop'); }, { sempre: true });
    });
    c.alle(da + 250 + quanti * passo - 500, () => e.classList.add('tutte'), { sempre: true });
    c.alle(a - 300, () => e.classList.add('via'), { sempre: true }); c.alle(a, () => e.remove(), { sempre: true });
    if (!tardi) r.suoni.suona('transizione');
  }, { sempre: true });
  return true;
}
