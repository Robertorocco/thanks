import { brano, tamburo } from '../comune/melodie.js';

// Suoni della TV, tutti sintetizzati con WebAudio. Prima del tocco su "Accendi la TV" ogni chiamata e' muta.
export class Suoni {
  constructor() { this.ctx = null; this.musicaOn = true; this.brano = null; this._timer = null; this._ultimo = {}; }

  // Va chiamata dentro un gesto dell'utente. Si puo' richiamare quante volte si vuole.
  async accendi() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      const c = this.ctx = new AC();
      this.uscita = c.createDynamicsCompressor(); this.uscita.connect(c.destination);
      this.fx = c.createGain(); this.fx.gain.value = .9; this.fx.connect(this.uscita);
      this.mus = c.createGain(); this.mus.gain.value = this.musicaOn ? .16 : 0; this.mus.connect(this.uscita);
      const n = c.sampleRate, b = c.createBuffer(1, n, n), d = b.getChannelData(0);
      for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
      this.rumore = b;
    }
    try { await this.ctx.resume(); } catch { /* riprova al prossimo tocco */ }
    if (this.brano) this._avviaMusica();
    return this.attivo;
  }
  get attivo() { return this.ctx?.state === 'running'; }

  // --- mattoni ---
  _nota(f, dur, { tipo = 'sine', vol = .3, fra = 0, a = .005, f2 = null, dest = this.fx, taglio = 0 } = {}) {
    const c = this.ctx, t = c.currentTime + fra, o = c.createOscillator(), g = c.createGain();
    o.type = tipo; o.frequency.setValueAtTime(f, t);
    if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + dur);
    g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(vol, t + a);
    g.gain.exponentialRampToValueAtTime(.0001, t + dur);
    if (taglio) { const q = c.createBiquadFilter(); q.type = 'lowpass'; q.frequency.value = taglio; o.connect(q); q.connect(g); } else o.connect(g);
    g.connect(dest); o.start(t); o.stop(t + dur + .03);
    o.onended = () => g.disconnect();
  }
  _soffio(dur, { vol = .3, fra = 0, tipo = 'lowpass', f = 1000, f2 = null, q = 1, a = .003, dest = this.fx } = {}) {
    const c = this.ctx, t = c.currentTime + fra, s = c.createBufferSource(), k = c.createBiquadFilter(), g = c.createGain();
    s.buffer = this.rumore; s.loop = true; k.type = tipo; k.Q.value = q; k.frequency.setValueAtTime(f, t);
    if (f2) k.frequency.exponentialRampToValueAtTime(f2, t + dur);
    g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(vol, t + a);
    g.gain.exponentialRampToValueAtTime(.0001, t + dur);
    s.connect(k); k.connect(g); g.connect(dest); s.start(t, Math.random() * .5); s.stop(t + dur + .03);
    s.onended = () => g.disconnect();
  }

  // suona(nome): lo stesso suono non parte due volte in 45 ms (20 ricariche insieme = una sola, piu' un'eco)
  suona(nome, arg) {
    if (!this.attivo) return;
    const ora = performance.now();
    if (ora - (this._ultimo[nome] || -1e9) < 45) return;
    this._ultimo[nome] = ora;
    try { this[`s_${nome}`]?.(arg); } catch (e) { console.error(e); }
  }
  s_tic(ultimo) { this._nota(ultimo ? 1320 : 880, .09, { tipo: 'square', vol: .13 }); this._nota(ultimo ? 660 : 440, .12, { vol: .2 }); }
  s_scelto() { this._nota(1050, .07, { tipo: 'triangle', vol: .12 }); this._nota(1570, .09, { tipo: 'triangle', vol: .1, fra: .05 }); }
  s_ingresso() { [523, 659, 784, 1047].forEach((f, i) => this._nota(f, .22, { tipo: 'triangle', vol: .22, fra: i * .07 })); this._soffio(.18, { vol: .1, f: 3000, tipo: 'highpass' }); }
  s_uscita() { [659, 494, 392].forEach((f, i) => this._nota(f, .2, { tipo: 'triangle', vol: .15, fra: i * .08 })); }
  s_sparo() {
    this._soffio(.09, { vol: 1, f: 6000, f2: 900 }); this._soffio(.55, { vol: .5, f: 1400, f2: 120, fra: .02 });
    this._nota(170, .28, { vol: .9, f2: 38 }); this._soffio(.7, { vol: .1, f: 700, f2: 200, fra: .16 });
  }
  s_scudo() { [523, 1108, 1660, 2490].forEach((f, i) => this._nota(f, .7 - i * .1, { tipo: i ? 'sine' : 'triangle', vol: .16 / (i + 1) + .05 })); this._soffio(.05, { vol: .4, tipo: 'bandpass', f: 3500, q: 2 }); }
  s_parato() { this._nota(2100, .35, { vol: .2, f2: 3600 }); this.s_scudo(); }
  s_ricarica() { [0, .11].forEach((t, i) => { this._soffio(.04, { vol: .5, tipo: 'bandpass', f: i ? 2600 : 1700, q: 3, fra: t }); this._nota(i ? 420 : 300, .05, { tipo: 'square', vol: .1, fra: t }); }); }
  s_clic() { this._soffio(.03, { vol: .35, tipo: 'bandpass', f: 2200, q: 4 }); }
  s_caduta() { this._nota(420, .5, { tipo: 'triangle', vol: .22, f2: 90 }); this._nota(75, .25, { vol: .6, f2: 40, fra: .45 }); this._soffio(.15, { vol: .3, f: 300, fra: .45 }); }
  s_crepa() { for (let i = 0; i < 7; i++) this._soffio(.05 + Math.random() * .06, { vol: .45, tipo: 'highpass', f: 1800 + Math.random() * 3000, fra: i * .035 }); this._nota(200, .5, { tipo: 'sawtooth', vol: .15, f2: 60, taglio: 900 }); }
  s_russa() { this._nota(90, .7, { tipo: 'sawtooth', vol: .16, a: .3, taglio: 500 }); this._nota(260, .6, { vol: .1, a: .2, f2: 520, fra: .8 }); }
  s_transizione() { this._soffio(.7, { vol: .35, a: .3, tipo: 'bandpass', f: 300, f2: 2600, q: 1.5 }); [98, 147, 196].forEach((f, i) => this._nota(f, 1.3, { tipo: 'sawtooth', vol: .16, taglio: 1200, fra: .25 + i * .02 })); }
  s_tamburo() { this._nota(110, .3, { vol: .7, f2: 48 }); this._soffio(.08, { vol: .25, f: 500 }); }
  s_piatto() { this._soffio(.32, { vol: .5, tipo: 'highpass', f: 5200 }); this._soffio(.05, { vol: .5, tipo: 'bandpass', f: 3200, q: 1 }); }
  s_passo() { this._nota(120, .12, { vol: .6, f2: 60 }); this._soffio(.07, { vol: .35, f: 900 }); [4200, 5400].forEach(f => this._nota(f, .22, { vol: .035, fra: .03 })); }
  s_battito() { this._nota(740, .045, { vol: .06, a: .008 }); }   // riferimento appena udibile mentre si ripete il ritmo
  s_cuore() { this._nota(62, .16, { vol: .85, f2: 42 }); this._nota(56, .2, { vol: .6, f2: 38, fra: .2 }); }
  s_segnale() {
    [660, 880, 1320].forEach(f => this._nota(f, .75, { tipo: 'square', vol: .2, a: .001 }));
    this._nota(1760, .6, { tipo: 'sawtooth', vol: .16, a: .001 }); this._soffio(.25, { vol: .7, a: .001, tipo: 'highpass', f: 1500 }); this._nota(140, .4, { vol: .8, a: .001, f2: 50 });
  }
  s_ahi() { this._nota(500, .16, { tipo: 'sawtooth', vol: .2, f2: 900, taglio: 2500 }); this._nota(900, .5, { tipo: 'sawtooth', vol: .2, f2: 280, fra: .16, taglio: 2500 }); }
  s_vittoria() {
    [[523, 0], [523, .14], [523, .28], [698, .42], [880, .7], [784, .92], [880, 1.06], [1047, 1.2]].forEach(([f, t], i) => {
      const d = i === 7 ? 1.1 : .24; this._nota(f, d, { tipo: 'sawtooth', vol: .15, fra: t, taglio: 3200 }); this._nota(f / 2, d, { tipo: 'square', vol: .07, fra: t, taglio: 1500 }); });
    for (let i = 0; i < 8; i++) this._soffio(.4, { vol: .07, tipo: 'highpass', f: 5000, fra: 1.2 + i * .1 });
  }
  s_perde() { this._nota(330, .28, { tipo: 'triangle', vol: .22, f2: 300 }); this._nota(247, .5, { tipo: 'triangle', vol: .22, f2: 180, fra: .26 }); }
  s_pop() { this._nota(300, .09, { vol: .4, f2: 1100 }); this._soffio(.05, { vol: .3, tipo: 'highpass', f: 2500 }); }
  s_cuoresu() { [784, 988, 1175, 1568].forEach((f, i) => this._nota(f, .3, { vol: .2, fra: i * .08 })); }
  s_glu() { for (let i = 0; i < 5; i++) this._nota(230 + i * 28, .13, { vol: .4, f2: 470 + i * 40, fra: i * .26 }); }
  s_shot() { this._nota(260, .16, { vol: .4, f2: 520 }); this._soffio(.04, { vol: .6, tipo: 'bandpass', f: 1800, q: 3, fra: .55 }); this._nota(1900, .25, { vol: .15, fra: .55 }); this._soffio(.6, { vol: .16, tipo: 'bandpass', f: 900, f2: 350, fra: .75, a: .1 }); }
  s_chiamata() { [392, 523, 392, 523].forEach((f, i) => this._nota(f, .15, { tipo: 'square', vol: .12, fra: i * .15 })); }
  s_volo(dur = 1.6) {
    const c = this.ctx, t = c.currentTime, o = c.createOscillator(), l = c.createOscillator(), lg = c.createGain(), g = c.createGain();
    o.type = 'triangle'; o.frequency.setValueAtTime(420, t); o.frequency.linearRampToValueAtTime(1150, t + dur * .55); o.frequency.linearRampToValueAtTime(520, t + dur);
    l.frequency.value = 11; lg.gain.value = 90; l.connect(lg); lg.connect(o.frequency);
    g.gain.setValueAtTime(.001, t); g.gain.linearRampToValueAtTime(.24, t + .15); g.gain.setValueAtTime(.24, t + dur - .08); g.gain.linearRampToValueAtTime(.0001, t + dur);
    o.connect(g); g.connect(this.fx); o.start(t); l.start(t); o.stop(t + dur + .02); l.stop(t + dur + .02); o.onended = () => { g.disconnect(); lg.disconnect(); };
    for (let i = 0; i * .13 < dur; i++) this._soffio(.09, { vol: .16, tipo: 'bandpass', f: 700, q: 1, fra: i * .13, a: .03 });
  }
  s_schiaffo() { this._soffio(.07, { vol: 1, f: 5000, f2: 1200 }); this._nota(240, .16, { vol: .8, f2: 70 }); [1300, 1700, 2200].forEach((f, i) => this._nota(f, .4, { vol: .07, fra: .1 + i * .06, f2: f * 1.3 })); }
  s_botto() { this._soffio(.5, { vol: .13, f: 600, f2: 90 }); }
  s_moneta() { for (let i = 0; i < 9; i++) this._nota(2400 + (i % 2) * 500, .09, { vol: .1, fra: i * .14 }); }

  s_tonfo() { this._nota(190, .35, { vol: .8, f2: 45 }); this._soffio(.45, { vol: .55, f: 1500, f2: 180, a: .01 }); for (let i = 0; i < 5; i++) this._nota(180 + Math.random() * 260, .12, { vol: .2, f2: 520 + Math.random() * 300, fra: .15 + i * .08 }); }
  // coro che grida: "oh..." e "issa!"
  _voce(sillabe) { for (const [fra, dur, f, f2, form] of sillabe) for (const k of form) for (const m of [1, .75]) { const c = this.ctx, q = c.createBiquadFilter(); q.type = 'bandpass'; q.frequency.value = k; q.Q.value = 5; q.connect(this.fx); this._nota(f * m, dur, { tipo: 'sawtooth', vol: .75, f2: f2 * m, fra, a: .02, dest: q }); setTimeout(() => q.disconnect(), 1600); } }
  // lo squillo che chiama i cavalli alla partenza
  s_tromba() { [[67, 0, 1], [72, 1, 1], [76, 2, 1], [79, 3, 2], [79, 5, 1], [79, 6, 2], [76, 8, 1], [76, 9, 1], [76, 10, 2], [72, 12, 1], [76, 13, 1], [72, 14, 2], [67, 16, 5]].forEach(([n, t, d]) => { const f = 440 * 2 ** ((n - 69) / 12); this._nota(f, d * .12 + .08, { tipo: 'sawtooth', vol: .2, a: .015, fra: t * .12, taglio: 2600 }); this._nota(f, d * .12 + .05, { tipo: 'square', vol: .06, a: .015, fra: t * .12, taglio: 1800 }); }); }
  s_risata() { const v = []; for (let k = 0; k < 7; k++) v.push([k * .17, .13, 330 - k * 14, 250 - k * 10, [750, 1300]]); this._voce(v); for (let k = 0; k < 6; k++) this._voce([[.08 + k * .19, .12, 520 - k * 18, 400 - k * 12, [900, 1900]]]); }
  s_splat() { this._soffio(.16, { vol: .7, f: 1800, f2: 200 }); this._nota(210, .14, { vol: .5, f2: 70 }); }
  s_ohh() { this._voce([[0, .38, 230, 250, [450, 850]]]); }
  s_issa() { this._voce([[0, .13, 330, 350, [320, 2300]], [.15, .42, 390, 260, [800, 1250]]]); this._soffio(.1, { vol: .3, tipo: 'highpass', f: 4500, fra: .1 }); this.s_tonfo(); }
  s_oh() { [196, 220, 262].forEach((f, i) => this._nota(f, .4, { tipo: 'sawtooth', vol: .09, taglio: 900, a: .06, f2: f * .8, fra: i * .02 })); }

  // --- tiro alla fune: melodia e tamburo inchiodati all'orologio del server (`inizio` = inizio della manche, anche futuro).
  // Richiamarla con gli stessi dati non fa niente; con un inizio diverso riparte.
  fune(i, seme, inizio, ora) {
    const F = this._fune;
    if (F && F.i === i && F.seme === seme && Math.abs(F.inizio - inizio) < 80) return;
    this.fermaFune();
    const N = this._fune = { i, seme, inizio, b: brano(i), colpi: tamburo(i, seme).colpi, fatto: 0, anc: null, g: null };
    const giro = () => { try { this._giroFune(N, ora); } catch (e) { console.error(e); } };
    N.timer = setInterval(giro, 90); giro();
  }
  fermaFune() { const F = this._fune; if (!F) return; this._fune = null; clearInterval(F.timer); for (const g of [F.g, F.gt]) if (g) { try { g.gain.setTargetAtTime(0, this.ctx.currentTime, .06); } catch { /* chiuso */ } setTimeout(() => g.disconnect(), 700); } }
  _giroFune(F, ora) {
    const c = this.ctx; if (!this.attivo) { F.anc = null; return; }
    if (!F.g) { F.g = c.createGain(); F.g.gain.value = this.musicaOn ? FUNE_VOL : 0; F.g.connect(this.uscita); F.gt = c.createGain(); F.gt.gain.value = .82; F.gt.connect(this.uscita); }
    const t = ora() - F.inizio, qui = c.currentTime - t / 1000, b = F.b;          // a che punto dell'orologio audio cade l'inizio della manche
    if (F.anc == null || Math.abs(F.anc - qui) > .05) F.anc = qui;
    const ritardo = Math.min(.25, c.outputLatency || c.baseLatency || 0), fine = t + 520, da = Math.max(F.fatto, t + ritardo * 1000 + 15);
    F.fatto = Math.max(F.fatto, fine); if (fine <= da) return;
    const fra = ms => Math.max(0, F.anc + ms / 1000 - ritardo - c.currentTime), hz = n => 440 * 2 ** ((n - 69) / 12), dentro = ms => ms >= da && ms < fine;
    for (const k of F.colpi) if (dentro(k.t)) { const f = fra(k.t); this._nota(165, .3, { vol: .95, f2: 46, fra: f, a: .002, dest: F.gt }); this._nota(330, .07, { tipo: 'triangle', vol: .35, f2: 120, fra: f, a: .001, dest: F.gt }); this._soffio(.05, { vol: .4, tipo: 'bandpass', f: 1500, q: .8, fra: f, dest: F.gt }); if (k.tipo === 'oro') { this._nota(90, .6, { vol: .8, f2: 34, fra: f, a: .002, dest: F.gt }); this._soffio(.9, { vol: .22, tipo: 'highpass', f: 4000, fra: f, dest: F.gt }); } }
    for (const k of F.colpi) if (k.fine && k.t < fine && k.fine > da) for (let q = k.t + 90, j = 0; q < k.fine - 40; q += 72, j++) if (dentro(q)) this._nota(j % 2 ? 150 : 135, .09, { vol: .1 + .16 * (q - k.t) / (k.fine - k.t), f2: 70, fra: fra(q), a: .004, dest: F.gt });
    for (let k = Math.max(0, Math.floor(da / b.battuta)); k * b.battuta < fine; k++) {
      const B = k * b.battuta, m = k % b.battute.length, acc = b.accordi[m], mezzo = b.metro === 12 ? 6 : b.metro === 8 ? 4 : 8;
      for (const n of b.battute[m]) if (dentro(B + n.t * b.u)) {
        const f = fra(B + n.t * b.u), h = hz(n.n + b.alta), d = Math.min(1.6, Math.max(.35, n.d * b.u / 1000 * 1.25));
        this._nota(h, d, { tipo: 'triangle', vol: .5, fra: f, a: .003, dest: F.g }); this._nota(h * 2, d * .7, { vol: .2, fra: f, a: .002, dest: F.g }); this._nota(h * 4.02, .16, { vol: .1, fra: f, a: .001, dest: F.g });
      }
      for (let s = 0; s < b.metro; s += 2) { const ms = B + s * b.u; if (!dentro(ms)) continue; const f = fra(ms);
        if (s % mezzo === 0) this._nota(hz(acc[0] - (s ? 5 : 0) + (acc[0] < 45 ? 0 : -12)), .42, { tipo: 'triangle', vol: .55, fra: f, dest: F.g });
        else if (s % 4 === 0 || b.metro === 12) this._nota(hz(acc[s % 4 ? 2 : 1]), .22, { tipo: 'triangle', vol: .13, fra: f, dest: F.g });
        this._soffio(.06, { vol: s % 4 ? .05 : .1, tipo: 'highpass', f: 7000, fra: f, dest: F.g });
      }
    }
  }

  // --- sottofondo: un pizzicato leggero per la lobby, un basso teso per il turno, niente nel duello ---
  musica(brano) { if (this.brano === brano) return; this.brano = brano; this._avviaMusica(); }
  alternaMusica() {
    this.musicaOn = !this.musicaOn;
    if (this.ctx) this.mus.gain.setTargetAtTime(this.musicaOn ? .16 : 0, this.ctx.currentTime, .15);
    if (this._fune?.g) this._fune.g.gain.setTargetAtTime(this.musicaOn ? FUNE_VOL : 0, this.ctx.currentTime, .15);   // il tamburo resta: serve per giocare
    return this.musicaOn;
  }
  foga(si) { this._foga = si; }   // un tono sopra e piu' veloce, dalla prossima battuta
  _avviaMusica() {
    clearInterval(this._timer); this._timer = null;
    let b = BRANI[this.brano]; if (!b || !this.ctx) return;
    let passo = 0, quando = this.ctx.currentTime + .1, foga = false;
    if (b.scaletta) { this._pezzo = ((this._pezzo ?? Math.floor(Math.random() * b.scaletta.length)) + 1) % b.scaletta.length; b = b.scaletta[this._pezzo]; }   // ogni volta un tema diverso, e si cambia dopo un minuto
    const giro = () => {
      const c = this.ctx;
      if (b.volte && passo >= b.lungo * b.volte) { if (quando < c.currentTime + .1) this._avviaMusica(); return; }
      if (c.state !== 'running' || !this.musicaOn) { quando = c.currentTime + .1; return; }
      if (quando < c.currentTime) quando = c.currentTime + .05; // scheda in secondo piano: niente raffica di note arretrate
      while (quando < c.currentTime + .45 && !(b.volte && passo >= b.lungo * b.volte)) {
        const fra = quando - c.currentTime, i = passo % b.lungo; if (i % 8 === 0) foga = !!(b.foga && this._foga);
        for (const v of b.voci) { const q = v.note[i % v.note.length], n = q?.[0] ?? q; if (n) this._nota(440 * 2 ** ((n - (foga ? 67 : 69)) / 12), q[1] || v.dur, { tipo: v.tipo, vol: v.vol * (b.forza || 1), fra, dest: this.mus, taglio: v.taglio || 0 }); }
        if (b.piatto?.[i % b.piatto.length]) this._soffio(.05, { vol: .22, tipo: 'highpass', f: 6500, fra, dest: this.mus });
        if (b.cassa?.[i % b.cassa.length]) this._nota(150, .16, { vol: 1, f2: 46, a: .002, fra, dest: this.mus });
        const r = b.rullo?.[i % b.rullo.length]; if (r) this._soffio(.09, { vol: r, tipo: 'bandpass', f: 2100, q: .7, fra, dest: this.mus });
        passo++; quando += b.passo * (foga ? .88 : 1);
      }
    };
    giro(); this._timer = setInterval(giro, 180);
  }
}

const FUNE_VOL = .38;

// Tarantella originale in 6/8, la minore. Numeri MIDI, 0 = pausa.
const _a = [69, 0, 72, 76, 0, 72, 74, 0, 71, 68, 0, 64, 69, 71, 72, 74, 72, 71, 69, 0, 64, 69, 0, 0];
const _b = [77, 0, 76, 74, 0, 72, 76, 0, 74, 72, 0, 71, 72, 71, 69, 71, 69, 68, 69, 0, 76, 69, 0, 0];
// Il galoppo del Guglielmo Tell (Rossini, 1829), con una parte centrale nuova in do diesis minore. Otto sedicesimi a battuta, mi maggiore.
const _g1 = [71, 0, 71, 71, 71, 0, 71, 71, 76, 0, 78, 0, 80, 0, 71, 71, 71, 0, 71, 71, 71, 0, 71, 71, 76, 0, 80, 80, 78, 0, 75, 0,
  71, 0, 71, 71, 71, 0, 71, 71, 76, 0, 78, 0, 80, 0, 76, 80, [83, .55], 0, 0, 0, 0, 81, 80, 78, 76, 0, 80, 0, 76, 0, 71, 71];
const _g2 = [76, 0, 76, 76, 76, 0, 75, 76, 78, 0, 76, 0, 75, 0, 72, 75, 73, 0, 73, 73, 76, 0, 76, 76, 81, 0, 80, 0, 76, 0, 73, 76,
  81, 0, 81, 81, 81, 0, 80, 81, 83, 0, 81, 0, 78, 0, 75, 78, 80, 0, 80, 80, 78, 0, 78, 78, [83, .6], 0, 0, 0, 0, 0, 71, 71];
const _terza = { 71: 68, 75: 71, 76: 71, 78: 75, 80: 76, 81: 78, 83: 80 }, _zitto = Array(64).fill(0), _vol = (v, f) => v.map(n => (Array.isArray(n) ? [f(n[0]), n[1]] : n && f(n)));
// accordi: basso, quinta, e le tre note di sopra
const _E = [40, 47, 64, 68, 71], _B = [35, 42, 63, 66, 69], _C = [37, 44, 61, 64, 68], _G = [44, 39, 60, 63, 66], _A = [45, 40, 61, 64, 69], _F = [42, 37, 61, 66, 69];
const _g1a = [_E, _E, _E, _E, _E, _E, _E, _B, _E, _E, _E, _E, _B, _B, _E, _E], _g2a = [_C, _C, _G, _G, _C, _C, _A, _A, _F, _F, _B, _B, _E, _B, _B, _B];
const _mezze = [..._g1a, ..._g1a, ..._g2a, ..._g1a];   // un accordo ogni mezza battuta
// I tre temi della lobby si danno il cambio. Auld Lang Syne (tradizionale scozzese) a passo di samba, fa maggiore; Funiculi' funicula' (Denza, 1880) in 6/8, do maggiore.
const _L = (testo, semi) => testo.trim().split(/[\s|]+/).flatMap(x => { const [n, d] = x.split('/'); return [+n ? [+n, d * semi * .95] : 0, ...Array(d - 1).fill(0)]; });
const _syne = _L(`72/4 | 77/6 77/2 77/4 81/4 | 79/6 77/2 79/4 81/4 | 77/6 77/2 81/4 84/4 | 86/12 86/4 | 84/6 81/2 81/4 77/4 | 79/6 77/2 79/4 81/4 | 77/6 74/2 74/4 72/4 | 77/12 86/4 |
  84/6 81/2 81/4 77/4 | 79/6 77/2 79/4 86/4 | 84/6 81/2 81/4 84/4 | 86/12 89/4 | 84/6 81/2 81/4 77/4 | 79/6 77/2 79/4 81/4 | 77/6 74/2 74/4 72/4 | 77/12`, .125);
const _sA = ['F', 'C', 'F', 'B', 'F', 'C', 'D', 'F', 'F', 'C', 'F', 'B', 'F', 'C', 'D', 'F'], _sN = { F: [41, 48, 65, 69, 72], C: [36, 43, 64, 67, 70], B: [46, 41, 65, 70, 74], D: [38, 45, 65, 69, 74] };
const _gira = (v, n) => [...v.slice(n), ...v.slice(0, n)], _samba = (a, k) => { const q = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]; for (const i of [0, 3, 6, 10, 12]) q[i] = a[k]; return q; };
const _funi = _L(`79/3 79/2 79/1 | 79/3 76/3 | 81/3 79/2 77/1 | 76/6 | 77/3 77/2 77/1 | 77/3 74/3 | 79/3 77/2 76/1 | 74/6 | 79/3 79/2 79/1 | 79/3 76/3 | 81/3 79/2 77/1 | 76/6 | 78/3 78/2 78/1 | 79/3 81/3 | 83/3 81/2 78/1 | 79/6 |
  84/3 83/1 84/1 83/1 | 81/3 76/3 | 81/3 80/1 81/1 80/1 | 79/3 76/3 | 77/3 79/3 | 81/3 83/3 | 84/2 79/1 76/2 79/1 | 74/6 | 84/3 83/1 84/1 83/1 | 81/3 76/3 | 81/3 80/1 81/1 80/1 | 79/3 76/3 | 77/3 81/3 | 79/3 83/3 | 84/6 | 84/3 0/3`, .15);
const _fA = 'C C F C G G G G C C F C D G D G A A F C F G C G A A F C F G C C'.split(' '), _fN = { C: [48, 43, 64, 67, 72], F: [41, 48, 65, 69, 72], G: [43, 50, 62, 67, 71], D: [50, 45, 66, 69, 72], A: [45, 52, 64, 69, 72] };
const BRANI = {
  syne: { passo: .125, lungo: 256, volte: 2, piatto: [1, 0, 1, 1], cassa: [1, 0, 0, 0, 1, 0, 0, 0], rullo: [0, 0, 0, .25, 0, 0, .25, 0, 0, 0, .25, 0, .25, 0, 0, 0], voci: [
    { tipo: 'triangle', dur: .3, vol: .6, note: _gira(_syne, 4) }, { tipo: 'sine', dur: .25, vol: .2, note: _vol(_gira(_syne, 4), n => n + 12) },
    { tipo: 'triangle', dur: .28, vol: .8, note: _sA.flatMap(x => { const [a, b] = _sN[x]; return [a, 0, 0, b, b, 0, 0, a, a, 0, 0, b, b, 0, 0, 0]; }) },
    ...[2, 3, 4].map(k => ({ tipo: 'square', dur: .09, vol: .07, taglio: 1600, note: _sA.flatMap(x => _samba(_sN[x], k)) }))] },
  funi: { passo: .15, lungo: 192, volte: 2, piatto: [1, 0, 1], cassa: [1, 0, 0, 0, 0, 0], rullo: [0, 0, 0, .3, 0, 0], voci: [
    { tipo: 'triangle', dur: .3, vol: .6, note: _funi }, { tipo: 'square', dur: .2, vol: .07, taglio: 1800, note: _vol(_funi, n => n - 12) },
    { tipo: 'triangle', dur: .3, vol: .8, note: _fA.flatMap(x => [_fN[x][0], 0, 0, _fN[x][1], 0, 0]) },
    ...[2, 3, 4].map(k => ({ tipo: 'square', dur: .09, vol: .08, taglio: 1500, note: _fA.flatMap(x => [0, 0, _fN[x][k], 0, 0, _fN[x][k]]) }))] },
  galoppo: { passo: .1, lungo: 256, foga: true, forza: 1.7, piatto: [1, 0], cassa: [1, 0, 0, 0], rullo: [0, 0, .5, .2, 0, 0, .5, .2], voci: [
    { tipo: 'sawtooth', dur: .13, vol: .34, taglio: 3000, note: [..._g1, ..._g1, ..._g2, ..._g1] },
    { tipo: 'square', dur: .12, vol: .13, taglio: 2200, note: [..._zitto, ..._vol(_g1, n => _terza[n]), ..._vol(_g2, n => n - 12), ..._vol(_g1, n => _terza[n])] },
    { tipo: 'triangle', dur: .12, vol: .22, note: [..._zitto, ..._zitto, ..._zitto, ..._vol(_g1, n => n + 12)] },
    { tipo: 'sawtooth', dur: .12, vol: .5, taglio: 700, note: _mezze.flatMap((a, i) => { const n = a[i % 2]; return [n, 0, n, n]; }) },
    ...[2, 3, 4].map(k => ({ tipo: 'square', dur: .09, vol: .07, taglio: 1800, note: _mezze.flatMap(a => [0, 0, a[k], 0]) }))] },
  tarantella: { passo: .19, lungo: 96, volte: 3, piatto: [1, 0, 0, 1, 0, 1], voci: [
    { tipo: 'triangle', dur: .3, vol: .5, note: [..._a, ..._a, ..._b, ..._a] },
    { tipo: 'triangle', dur: .45, vol: .7, note: [45, 0, 0, 52, 0, 0, 40, 0, 0, 52, 0, 0, 45, 0, 0, 50, 0, 0, 45, 0, 0, 45, 0, 0] },
    { tipo: 'square', dur: .1, vol: .08, taglio: 1500, note: [0, 0, 60, 0, 0, 60, 0, 0, 59, 0, 0, 59, 0, 0, 60, 0, 0, 62, 0, 0, 60, 0, 0, 60] }] },
  teso: { passo: .21, lungo: 32, piatto: [0, 0, 1, 0], voci: [
    { tipo: 'sawtooth', dur: .24, vol: .5, taglio: 500, note: [40, 0, 40, 40, 0, 43, 0, 40, 41, 0, 41, 41, 0, 40, 0, 39] },
    { tipo: 'triangle', dur: .5, vol: .22, note: [0, 0, 0, 0, 0, 0, 0, 64, 0, 0, 0, 0, 0, 0, 65, 0, 0, 0, 0, 0, 0, 0, 0, 64, 0, 0, 0, 0, 63, 0, 0, 0] }] },
  west: { passo: .25, lungo: 32, voci: [
    { tipo: 'sine', dur: .8, vol: .8, note: [81, 86, 81, 86, 81, 0, 0, 0, 77, 0, 79, 0, 74, 0, 0, 0, 81, 86, 81, 86, 81, 0, 0, 0, 77, 0, 79, 0, 81, 0, 0, 0] },
    { tipo: 'triangle', dur: .3, vol: .6, note: [38, 0, 38, 38, 38, 0, 45, 0] }] },
};
BRANI.lobby = { scaletta: [BRANI.syne, BRANI.funi, BRANI.tarantella] };
