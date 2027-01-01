// Le quattro sfide: nomi, regole in una riga, bandierine, voto del ritmo. Niente DOM: lo usano TV, telefono e prove.
export const SFIDE = {
  bandiere: { nome: 'Babbo dice', regola: 'Alza la stessa bandierina. Occhio alle finte!', icona: 'bandiera' },
  frecce: { nome: 'Non guardare!', regola: 'Tocca la direzione che manca', icona: 'freccia' },
  mestolo: { nome: 'La mestolata', regola: 'Testa fuori il più possibile, poi giù. Il primo che scende esce', icona: 'mestolo' },
  ritmo: { nome: 'A ritmo', regola: 'Ascolta, poi ripeti. Vince la media migliore', icona: 'piatto' },
  quiz: { nome: 'Il quizzone', regola: 'Rispondi in fretta, ma non sbagliare', icona: 'quiz' },
  corsa: { nome: 'Al galoppo!', regola: 'Galoppa, salta gli ostacoli e tieni d’occhio il fiato', icona: 'cavallo' },
  disegno: { nome: 'Il capolavoro', regola: 'Disegna, poi vota il più bello', icona: 'disegno' },
};
// simbolo oltre al colore: si distinguono anche da lontano, o con un bicchiere in piu'. Disegni in un quadrato -20..20
export const BANDIERE = [
  { nome: 'Rosso', col: '#ef3e4a', d: 'M0,-17 L5,-6 L17,-5 L8,3 L11,15 L0,8 L-11,15 L-8,3 L-17,-5 L-5,-6 Z' },
  { nome: 'Blu', col: '#2f80d8', d: 'M0,-15 A15,15 0 1 1 -0.1,-15 Z' },
  { nome: 'Verde', col: '#28a869', d: 'M0,-18 L10,-5 H5 L14,7 H4 V15 H-4 V7 H-14 L-5,-5 H-10 Z' },
  { nome: 'Giallo', col: '#ffc020', d: 'M-14,-14 H14 V14 H-14 Z' },
];
export const MOTIVI = { niente: 'Dormiva', presto: 'Troppo presto', sbaglio: 'Sbagliato', lento: 'Il più lento', colpito: 'Colpito', primo: 'Sceso per primo' };

// Quanto somiglia quello che si e' suonato al ritmo: 0..10000. note = [[passo, suono]], tocchi = [[ms, suono]] dall'inizio della ripetizione.
// Il ritardo di TV, casse e dita non conta: si cerca lo spostamento che fa combaciare meglio il tutto.
export function votoRitmo(note, passo, tocchi) {
  if (!tocchi.length) return 0;
  let meglio = 0;
  for (let d = -260; d <= 560; d += 10) {
    const usati = new Set(); let q = 0;
    for (const [p, s] of note) {
      let k = -1, e = 1e9; tocchi.forEach(([x], i) => { if (usati.has(i)) return; const z = Math.abs(x - d - p * passo); if (z < e) { e = z; k = i; } });
      if (k < 0 || e > 210) continue;
      usati.add(k); q += (e <= 45 ? 1 - e / 900 : .95 * (1 - (e - 45) / 185)) * (tocchi[k][1] === s ? 1 : .35);
    }
    q -= .5 * (tocchi.length - usati.size); if (q > meglio) meglio = q;
  }
  return Math.max(0, Math.min(10000, Math.round(meglio / note.length * 10000)));
}
