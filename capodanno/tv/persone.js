// I giocatori sul palco: un avatar per persona, riusato in tutte le scene (cosi' camminano da una scena all'altra).
import { creaAvatar } from '../comune/avatar.js';

const LINEARE = 'cubic-bezier(.45,.05,.4,1)';

export class Persona {
  constructor(strato, g, foto) {
    this.id = g.id; this.g = g; this.x = 960; this.y = 900; this.h = 200; this.in = false; this.stato = {};
    this.el = document.createElement('div'); this.el.className = 'persona'; this.el.style.display = 'none';
    this.corpo = document.createElement('div'); this.corpo.className = 'corpo';
    this.a = creaAvatar({ id: g.id, nick: g.nick, sesso: g.sesso, foto: null, shot: g.shot || 0 });
    this.corpo.append(this.a.el); this.el.append(this.corpo); strato.append(this.el);
    this._foto = foto; this._ver = null; this._timer = new Set(); this.dati(g);
  }
  // dati nuovi dal server: la foto si ricarica solo se cambia versione
  dati(g) {
    this.g = g;
    if (this._ver !== g.foto_ver) {
      const v = this._ver = g.foto_ver;
      Promise.resolve(this._foto(g)).then(f => { if (f && this._ver === v && !this.finita) this.a.aggiorna({ foto: f }); }).catch(() => {});
    }
    if (g.shot !== undefined && this._shot !== g.shot && !this.tieniShot) { this._shot = g.shot; this.a.aggiorna({ shot: g.shot }); }
  }
  mostra(campi) {
    const d = {}; let c = false;
    for (const k in campi) if (this.stato[k] !== campi[k]) { d[k] = this.stato[k] = campi[k]; c = true; }
    if (c) this.a.aggiorna(d);
  }
  posa(p) { if (this._posa !== p) { if (p !== 'cammina') this.mostra({ specchio: false }); this._posa = p; this.a.posa(p); } }
  // `poi` = posa in cui resta quando l'animazione finisce
  anima(n, poi) { if (poi) this.posa(poi); if (n === 'muori') this._posa = 'morto'; return this.a.anima(n).catch(() => {}); }
  // Tronca l'animazione in corso e torna in piedi, pronto per la scena nuova.
  azzera(posa = 'fermo') { this.a.anima('-'); this.mostra({ specchio: false }); this._posa = null; this.posa(posa); this.sopra(null); }
  // Un oggetto che galleggia sopra la testa (bicchierino, corona...). null = via.
  sopra(el) { this._sopra?.remove(); this._sopra = el; if (el) { el.classList.add('sopra'); this.corpo.append(el); } }

  // Porta i piedi in (x,y) con altezza h. Interrompe il movimento precedente partendo da dove si trova davvero.
  vai(x, y, h, { dur = 0, ritardo = 0, ease = LINEARE, cammina = false, z = null } = {}) {
    const el = this.el, prima = this.in;
    let da = null;
    if (dur && prima) { const m = new DOMMatrixReadOnly(getComputedStyle(el).transform); da = { x: m.m41, y: m.m42, s: (m.a || 1) * this.h / h }; }
    this._mov?.cancel(); this._mov = null; this._via?.cancel(); this._via = null; this._ferma();
    this.entra();
    this.x = x; this.y = y;
    if (this.h !== h || !this._hset) { this.h = h; this._hset = true; this.a.el.style.setProperty('--altezza', `${h}px`); this.el.style.setProperty('--h', `${h}px`); }
    el.style.transform = `translate(${x}px,${y}px)`; el.style.zIndex = Math.round(z ?? y);
    if (!da || (Math.abs(da.x - x) < 1 && Math.abs(da.y - y) < 1 && Math.abs(da.s - 1) < .01)) return;
    this._mov = el.animate([{ transform: `translate(${da.x}px,${da.y}px) scale(${da.s})` }, { transform: `translate(${x}px,${y}px) scale(1)` }], { duration: dur, delay: ritardo, easing: ease, fill: 'backwards' });
    if (cammina && Math.hypot(da.x - x, da.y - y) > 40) {
      this.posa('cammina'); this.mostra({ specchio: x < da.x });       // le scarpe guardano a destra: chi va a sinistra si specchia
      this.fra(dur + ritardo, () => { this.mostra({ specchio: false }); if (this._posa === 'cammina') this.posa('fermo'); });
    } else this.mostra({ specchio: false });
  }
  // Mette la persona in un punto senza animazione, anche se prima non c'era (serve a farla poi camminare da li').
  metti(x, y, h) { this._mov?.cancel(); this._mov = null; this.vai(x, y, h); }
  entra() { if (!this.in) { this.in = true; this.el.style.display = ''; } this.el.style.opacity = ''; }
  // Sparisce sfumando; resta nel mazzo per la scena dopo.
  esci(dur = 350, { dx = 0, dy = 0, scala = 1 } = {}) {
    if (!this.in) return; this.in = false;
    this._mov?.cancel(); this._mov = null; this._via?.cancel(); this._ferma();
    const fine = () => { if (!this.in) this.el.style.display = 'none'; };
    if (!dur) { fine(); return; }
    const t = `translate(${this.x}px,${this.y}px)`;
    this._via = this.el.animate([{ opacity: 1, transform: t }, { opacity: 0, transform: `translate(${this.x + dx}px,${this.y + dy}px) scale(${scala})` }], { duration: dur, fill: 'forwards', easing: 'ease-in' });
    this.fra(dur + 20, fine);
  }
  fra(ms, fn) { const t = setTimeout(() => { this._timer.delete(t); if (!this.finita) fn(); }, ms); this._timer.add(t); }
  _ferma() { for (const t of this._timer) clearTimeout(t); this._timer.clear(); }
  distruggi() { this.finita = true; this._ferma(); this._mov?.cancel(); this._via?.cancel(); try { this.a.distruggi(); } catch (e) { console.error(e); } this.el.remove(); }
}

export class Persone {
  constructor(strato, foto) { this.strato = strato; this.foto = foto; this.m = new Map(); this.uscenti = new Set(); }
  get(id) { return id == null ? null : this.m.get(id) || null; }
  // Allinea il mazzo a chi c'e' davvero. `servono`: id ancora in scena nella partita anche se usciti dalla lobby.
  sincronizza(giocatori, servono) {
    const vivi = new Set(), nuovi = [], usciti = [];
    for (const g of giocatori) {
      vivi.add(g.id); const p = this.m.get(g.id);
      if (p) p.dati(g); else { try { this.m.set(g.id, new Persona(this.strato, g, this.foto)); nuovi.push(g.id); } catch (e) { console.error(e); } }
    }
    for (const [id, p] of this.m) if (!vivi.has(id) && !servono.has(id)) {
      this.m.delete(id); usciti.push(id); this.uscenti.add(p);
      const c = p.in; p.esci(c ? 500 : 0, { dx: p.x < 960 ? -200 : 200 });
      setTimeout(() => { p.distruggi(); this.uscenti.delete(p); }, c ? 560 : 0);
    }
    return { nuovi, usciti };
  }
  // In scena restano solo questi.
  solo(ids, dur = 350) { const s = new Set(ids); for (const [id, p] of this.m) if (!s.has(id)) p.esci(dur); }
}
