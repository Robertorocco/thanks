// La corsa dei cavalli: pista, galoppo, salti. Niente DOM: la usano telefono, TV e prove. Il cavallo lo fa correre il telefono
// (niente ritardi di rete sui salti) e al server arrivano solo i risultati. Metri e secondi; t = 0 al via.
export const AGGIUNTE = { fiato: true, partenza: true, carota: true };      // ognuna si spegne da sola
export const VMAX = 16, CLIC = 5, TAU = .6, SALTO = .78, CAROTA = 2, RITARDATO = 1.1;
const SPINTA = .9, INCIAMPO = .8, SFINITO = 2.5, PASSO = 1 / 60;

const caso = s => () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
// Gli ostacoli, uguali per tutti: [{x, tipo 0 staccionata, 1 balle di fieno, 2 siepe}]
export function ostacoli(seme, lunga) { const r = caso(seme), v = []; for (let x = 62 + r() * 10; x < lunga - 34; x += 33 + r() * 25) v.push({ x: Math.round(x * 10) / 10, tipo: Math.floor(r() * 3) }); return v; }

export class Fantino {
  constructor({ seme, lunga, x = 0, t = 0, carota = false }) {
    this.lunga = lunga; this.ostacoli = ostacoli(seme, lunga); this.x = x; this.v = 0; this.t = t; this.g = 0; this.fiato = 1;
    this.salto = null; this.saltoX = -99; this.colpoX = -99; this.spinta = this.inciampo = this.sfinito = this.fermo = this.carotaFine = -1e9;
    this.carota = carota; this.arrivo = null; this.partito = x > 0; this.clic = 0; this.netti = 0; this.urti = 0; this.eventi = [];
    this.prossimo = this.ostacoli.findIndex(o => o.x > x); if (this.prossimo < 0) this.prossimo = this.ostacoli.length;
  }
  get inAria() { return this.salto != null; }
  get alza() { return this.salto == null ? 0 : Math.sin(Math.PI * Math.min(1, (this.t - this.salto) / SALTO)); }
  get corre() { return this.carotaFine > this.t; }
  // Gli eventi si leggono una volta: 'via' 'presto' 'netto' 'salto' 'urto' 'sfinito' 'arrivo'
  leggi() { const e = this.eventi; this.eventi = []; return e; }

  galoppa(t) {
    this.avanza(t); if (this.arrivo != null) return;
    if (t < 0) { if (AGGIUNTE.partenza && this.fermo < 0) { this.fermo = RITARDATO; this.eventi.push('presto'); } return; }
    this.clic++; if (this.fermo > this.t || this.salto != null) return;      // in aria o impennato il clic non conta
    if (!this.partito) { this.partito = true; if (AGGIUNTE.partenza && this.fermo < 0 && t < .4) { this.v = VMAX * .55; this.g = .8; this.eventi.push('via'); } }
    this.g = Math.min(2.2, this.g + 1.08 / (CLIC * TAU) * (this.inciampo > this.t ? .5 : 1));
  }
  salta(t) { this.avanza(t); if (t < 0 || this.arrivo != null || this.salto != null || this.fermo > this.t || this.v < 1) return false; this.salto = this.t; this.saltoX = this.x; return true; }
  daiCarota(t) { this.avanza(t); if (!AGGIUNTE.carota || t < 0 || this.carota || this.arrivo != null || this.fermo > this.t) return false; this.carota = true; this.carotaFine = this.t + CAROTA; return true; }

  avanza(t) { if (t - this.t > 20) this.t = t - 20; while (this.t + PASSO <= t) this._passo(); }
  _passo() {
    this.t += PASSO; if (this.t <= 0) return;
    const t = this.t, aria = this.salto != null;
    if (this.arrivo != null) { this.v = Math.max(0, this.v - 7 * PASSO); this.x += this.v * PASSO; if (aria && t - this.salto >= SALTO) this.salto = null; return; }
    if (!aria) this.g *= Math.exp(-PASSO / TAU);
    const g = this.g, corre = this.corre;
    if (AGGIUNTE.fiato && !corre && !aria && this.partito) {
      if (this.sfinito > t) this.fiato = Math.max(0, .35 * (1 - (this.sfinito - t) / SFINITO));
      else {
        this.fiato += PASSO * (g > .84 ? -(Math.min(g, 1.08) - .84) / .24 / 14 - Math.max(0, g - 1.22) * .34 : (.84 - g) / 1.9);
        if (this.fiato > 1) this.fiato = 1;
        if (this.fiato <= 0) { this.fiato = 0; this.sfinito = t + SFINITO; this.eventi.push('sfinito'); }
      }
    }
    if (!aria) {
      let meta = VMAX * Math.min(1, g); if (this.sfinito > t) meta = Math.min(meta, VMAX * .42); if (this.inciampo > t) meta *= .6;
      if (corre) meta = VMAX * 1.28; else if (this.spinta > t) meta *= 1.13;
      this.v += (meta - this.v) * PASSO * (meta > this.v ? (corre ? 5 : 2.6) : 1.9);
    }
    const prima = this.x; this.x += this.v * PASSO;
    const o = this.ostacoli[this.prossimo];
    if (o && this.x >= o.x) {
      this.prossimo++; const u = aria ? (t - this.salto) / SALTO : -1, m = corre ? .2 : .08;
      if (u < m || u > 1 - m) { this.v *= .3; this.g *= .5; this.inciampo = t + INCIAMPO; this.carotaFine = -1; this.salto = null; this.colpoX = o.x; this.urti++; this.eventi.push('urto'); }
      else if (Math.abs(u - .5) < .15) { this.spinta = t + SPINTA; this.netti++; this.eventi.push('netto'); } else this.eventi.push('salto');
    }
    if (this.salto != null && t - this.salto >= SALTO) this.salto = null;
    if (this.x >= this.lunga) { this.arrivo = Math.max(0, t - PASSO * (this.x - this.lunga) / Math.max(1e-6, this.x - prima)); this.eventi.push('arrivo'); }
  }
}
// Il salto visto da fuori: quanto e' alto (0..1) e quanto inclinato un cavallo che sta a x, sapendo dove ha staccato e a che velocita' va.
export function arco(x, saltoX, v) { const l = Math.max(4, v * SALTO), u = (x - saltoX) / l; return u <= 0 || u >= 1 ? { h: 0, a: 0 } : { h: Math.sin(Math.PI * u), a: -Math.cos(Math.PI * u) }; }
