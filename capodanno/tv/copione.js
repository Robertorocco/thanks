// Il copione di una fase: battute a orario fisso contate da `fase_inizio` (ora del server). Chiuderlo spegne tutto.
export class Copione {
  constructor(regia, vista) {
    this.r = regia; this.inizio = vista.fase_inizio || 0; this.v = []; this.frame = []; this.el = []; this.pulizie = []; this.chiuso = false;
    this.partenza = this.adesso();        // quanto era gia' vecchia la fase quando siamo arrivati
  }
  adesso() { if (this.r.pausa && this.r._tPausa != null) return this.r._tPausa; return this.inizio ? this.r.ora() - this.inizio : 0; }
  // Battuta a `ms`. Se arriviamo tardi: in ritardo breve si recita lo stesso; oltre, fn(true) solo con `sempre` (stato finale, senza effetti).
  alle(ms, fn, { sempre = false } = {}) { this.v.push({ ms, fn, sempre }); return this; }
  // fn(t) a ogni fotogramma
  ogniFrame(fn) { this.frame.push(fn); return this; }
  metti(el, strato = this.r.strati.effetti) { if (!this.chiuso) { strato.append(el); this.el.push(el); } return el; }
  allaFine(fn) { this.pulizie.push(fn); }
  passo() {
    if (this.chiuso || this.r.pausa) return;
    const t = this.adesso();
    if (this.v.length) {
      const pronte = this.v.filter(b => b.ms <= t);
      if (pronte.length) {
        this.v = this.v.filter(b => b.ms > t); pronte.sort((a, b) => a.ms - b.ms);
        for (const b of pronte) { const tardi = t - b.ms > 600; if (tardi && !b.sempre) continue; if (this.chiuso) return; try { b.fn(tardi); } catch (e) { console.error(e); } }
      }
    }
    for (const f of this.frame) { if (this.chiuso) return; try { f(t); } catch (e) { console.error(e); this.frame = this.frame.filter(x => x !== f); } }
  }
  chiudi() {
    if (this.chiuso) return; this.chiuso = true; this.v = []; this.frame = [];
    for (const f of this.pulizie) { try { f(); } catch (e) { console.error(e); } }
    for (const e of this.el) e.remove(); this.el = []; this.pulizie = [];
  }
}
