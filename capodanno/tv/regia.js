// Regia: riceve le viste del server e fa andare in scena la fase giusta. Una fase nuova chiude sempre la precedente.
import { Persone } from './persone.js';
import { Particelle } from './effetti.js';
import { Copione } from './copione.js';
import { salotto, divano, terrazza, west, palcoscenico, cenone, pista, OGGETTI } from './fondali.js';
import { SCENE } from './scene.js';
import { qrcode } from '../comune/qrcode.mjs';

const FONDALE = { benvenuto: 'palco', squadre: 'cenone', fune_via: 'cenone', fune: 'cenone', fune_esito: 'cenone', lobby: 'salotto', raduno: 'terrazza', scelta: 'terrazza', esito: 'terrazza', duello_passi: 'west', duello_attesa: 'west', duello_esito: 'west', vincitore: 'palco', premio: 'palco', premio_scena: 'palco' };
const CASA = { bandiere: 'palco', frecce: 'terrazza', mestolo: 'cenone', ritmo: 'palco', quiz: 'palco', corsa: 'west', disegno: 'palco' };   // le sfide hanno le stesse fasi, ma ognuna il suo posto
const BRANO = { benvenuto: 'lobby', lobby: 'lobby', squadre: 'lobby', raduno: 'teso', scelta: 'teso', esito: 'teso', duello_passi: 'west' };
export const div = (cls, testo) => { const d = document.createElement('div'); d.className = cls; if (testo != null) d.textContent = testo; return d; };
export const oggetto = (nome, cls = '') => { const d = div(`ogg ${cls}`); d.innerHTML = OGGETTI[nome](); return d; };

export class Regia {
  constructor({ palco, codice, ora, foto, suoni, indirizzo }) {
    this.palco = palco; this.ora = ora; this.suoni = suoni; this.vista = null; this.copione = null; this.scena = null; this.chiave = null; this.pausa = false; this.posti = new Map();
    this.strati = {};
    for (const s of ['sfondo', 'dietro', 'persone', 'effetti', 'hud']) { const d = div(`strato ${s}`); palco.append(d); this.strati[s] = d; }
    this.particelle = new Particelle(1920, 1080); this.palco.insertBefore(this.particelle.el, this.strati.hud);
    this.fuochi = new Particelle(960, 330); this.fuochi.el.classList.add('fuochi');
    this.persone = new Persone(this.strati.persone, foto);
    this.fondali = {}; this.indirizzo = indirizzo || new URL('../?festa=' + encodeURIComponent(codice), location.href).href;
    this.contatore = div('contatore'); this.contatore.append(oggetto('persona'), this.numero = div('n', '0')); this.strati.hud.append(this.contatore);
    this.spie = div('spie'); this.spiaPausa = div('spia pausa'); this.spiaPausa.append(div('barre'), div('', 'PAUSA')); this.spiaRete = div('spia rete'); this.spiaRete.append(oggetto('spento')); this.spie.append(this.spiaPausa, this.spiaRete); this.strati.hud.append(this.spie);
    this._tPrec = performance.now(); this._prossimoFuoco = 0; this._vivo = true;
    const giro = () => { if (!this._vivo) return; this._raf = requestAnimationFrame(giro); this.battito(); };
    giro();
    // Con la scheda in secondo piano i fotogrammi si fermano: la storia va avanti lo stesso, piu' lenta.
    this._lento = setInterval(() => { if (performance.now() - this._tPrec > 300) this.battito(); }, 250);
  }

  battito() {
    const t = performance.now(), dt = Math.min(.05, (t - this._tPrec) / 1000); this._tPrec = t;
    try { this.copione?.passo(); } catch (e) { console.error(e); }
    if (document.hidden) return;
    this.particelle.passo(dt);
    if (this.fuochi.el.isConnected) {
      this._alterna = !this._alterna; this._dtF = (this._dtF || 0) + dt;
      if (this._alterna) { this.fuochi.passo(this._dtF); this._dtF = 0; }
      if (t > this._prossimoFuoco && !this.senzaFuochi) { this._prossimoFuoco = t + 500 + Math.random() * 1500; const w = this.fuochi.el.width; this.fuochi.fuoco(w * (.08 + Math.random() * .84), this.fuochi.el.height * (.15 + Math.random() * .35), 80 + Math.random() * 90); }
    }
  }

  // ---- sfondi: si disegnano una volta sola e poi si accendono o spengono ----
  fondale(nome) {
    if (this._fondale === nome) return; this._fondale = nome;
    if (!this.fondali[nome]) {
      const f = div(`fondale ${nome}`);
      f.innerHTML = { salotto, terrazza, west, palco: palcoscenico, cenone, pista }[nome]();
      if (nome === 'salotto') f.append(this.qr());
      this.strati.sfondo.append(f); this.fondali[nome] = f;
      if (nome === 'salotto') { this.sofa = div('sofa'); this.sofa.innerHTML = divano(); this.strati.persone.append(this.sofa); }
    }
    for (const k in this.fondali) this.fondali[k].classList.toggle('acceso', k === nome);
    this.sofa?.classList.toggle('acceso', nome === 'salotto');
    const cielo = this.fondali[nome].querySelector('.cielo-fuochi');
    this.fuochi.svuota(); if (cielo) cielo.append(this.fuochi.el); else this.fuochi.el.remove();
  }
  qr() {
    const q = qrcode(0, 'M'); q.addData(this.indirizzo); q.make();
    const n = q.getModuleCount(), m = 3, lato = n + m * 2; let d = '';
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (q.isDark(y, x)) { let k = 1; while (x + k < n && q.isDark(y, x + k)) k++; d += `M${x + m},${y + m}h${k}v1h${-k}z`; x += k; }
    const e = div('qr'); e.innerHTML = `<svg viewBox="0 0 ${lato} ${lato}" shape-rendering="crispEdges"><rect width="${lato}" height="${lato}" fill="#fff"/><path d="${d}" fill="#000"/></svg>`;
    return e;
  }

  // Dalle coordinate della finestra a quelle del palco.
  punto(p, quale) { const r = this.palco.getBoundingClientRect(), k = 1920 / r.width, q = p.a.punto(quale); return { x: (q.x - r.left) * k, y: (q.y - r.top) * k }; }

  rete(ok) { this.spiaRete.classList.toggle('su', !ok); }

  mostra(v) {
    if (!v?.ok) return;
    const prima = this.vista; this.vista = v;
    const pt = v.partita, servono = new Set();
    if (pt && v.fase !== 'lobby') {
      for (const id of [...(pt.cerchio || []), ...(pt.esito?.cerchio_prima || []), ...(pt.sfida?.esito?.prima || []), ...(pt.perdenti || []), pt.vincitore, pt.premio?.bersaglio, pt.duello?.a, pt.duello?.b]) if (id) servono.add(id);
    }
    const cambi = this.persone.sincronizza(v.giocatori || [], servono);
    const n = String((v.giocatori || []).filter(g => !g.uscito).length);
    if (this.numero.textContent !== n) { this.numero.textContent = n; if (prima) this.numero.animate?.([{ transform: 'scale(1.7)' }, { transform: 'scale(1)' }], { duration: 400, easing: 'cubic-bezier(.3,1.6,.6,1)' }); }
    this.contatore.classList.toggle('su', v.fase === 'lobby');
    this.spiaPausa.classList.toggle('su', !!v.pausa);
    const eraPausa = this.pausa; this.pausa = !!v.pausa;

    if (this.pausa || !['fune_via', 'fune'].includes(v.fase)) this.suoni.fermaFune();
    const chiave = [v.fase, pt?.n ?? '', v.fase === 'scelta' || v.fase === 'esito' ? pt?.turno : '', v.fase.startsWith('duello') ? pt?.duello?.giro : v.fase.startsWith('fune') ? pt?.fune?.manche : v.fase.startsWith('sfida') ? pt?.sfida?.giro : ''].join('|');
    let nuova = chiave !== this.chiave;
    if (!nuova && this.copione && v.fase !== 'lobby') {
      const salto = v.fase_inizio - this.copione.inizio;     // dopo una pausa la fase puo' essere slittata o ripartita
      if (salto) {
        if (eraPausa && this._tPausa != null && Math.abs((v.fase_inizio && this.ora() - v.fase_inizio) - this._tPausa) < 700) this.copione.inizio = v.fase_inizio;
        else if (Math.abs(salto) > 250) nuova = true;
      }
    }
    if (this.pausa && !eraPausa) this._tPausa = v.pausa_da ? v.pausa_da - v.fase_inizio : this.copione?.adesso() ?? null;
    if (nuova) this.vaiInScena(chiave, v, prima, cambi);
    else { try { this.scena?.aggiorna?.(v, prima, cambi); } catch (e) { console.error(e); } }
  }

  vaiInScena(chiave, v, prima, cambi) {
    try { this.copione?.chiudi(); } catch (e) { console.error(e); }
    this.copione = null; this.scena = null; this.chiave = chiave; this.palco.classList.remove('scossa');
    if (v.fase === 'lobby' || v.fase === 'raduno') this.particelle.svuota();   // niente coriandoli sul QR
    const partita = v.partita?.n ?? null; if (partita !== this._partita) { this._partita = partita; this.posti.clear(); }
    try { const sfida = v.fase.startsWith('sfida'), g = v.partita?.gioco; this.fondale((g === 'corsa' && v.fase === 'sfida' ? 'pista' : sfida ? CASA[g] : FONDALE[v.fase]) || 'salotto'); this.suoni.musica((sfida ? (g === 'ritmo' ? null : g === 'corsa' ? { sfida_via: 'west', sfida: null, sfida_podio: 'lobby' }[v.fase] : g === 'disegno' ? (v.fase === 'sfida_esito' ? null : 'lobby') : 'teso') : BRANO[v.fase]) || null); } catch (e) { console.error(e); }
    const fa = SCENE[v.fase]; if (!fa) return;
    const c = this.copione = new Copione(this, v);
    try { this.scena = fa(this, c, v, prima, cambi) || {}; } catch (e) { console.error(e); }
    c.passo();
  }
  scossa() { const p = this.palco; p.classList.remove('scossa'); void p.offsetWidth; p.classList.add('scossa'); }
  chiudi() { this._vivo = false; cancelAnimationFrame(this._raf); clearInterval(this._lento); this.copione?.chiudi(); this.suoni.fermaFune(); }
}
