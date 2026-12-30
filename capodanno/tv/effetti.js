// Particelle su canvas: coriandoli, fuochi, fumo, stelline, cuori. Un solo array con un tetto: non cresce mai.
const TETTO = 700;
const COLORI = ['#ffc83d', '#ef3e4a', '#3ecf8e', '#4cc9f0', '#8d5bff', '#fff4dc', '#ff9f1c'];
const caso = (a, b) => a + Math.random() * (b - a);
export const scegliUno = v => v[Math.floor(Math.random() * v.length)];

export class Particelle {
  constructor(w, h) {
    this.el = document.createElement('canvas'); this.el.width = w; this.el.height = h; this.el.className = 'particelle';
    this.c = this.el.getContext('2d'); this.v = []; this.sporco = false;
  }
  svuota() { this.v.length = 0; }
  aggiungi(p) { if (this.v.length < TETTO) this.v.push({ eta: 0, vita: 1, vx: 0, vy: 0, g: 0, attrito: 0, r: 6, rot: 0, vr: 0, col: '#fff', tipo: 'punto', ...p }); }

  coriandoli(n = 120, y = -20) {
    for (let i = 0; i < n; i++) this.aggiungi({ tipo: 'carta', x: caso(0, this.el.width), y: y - caso(0, 700), vx: caso(-60, 60), vy: caso(180, 380), vita: caso(4, 7), r: caso(8, 16), rot: caso(0, 6), vr: caso(-6, 6), col: scegliUno(COLORI) });
  }
  scoppio(x, y, { n = 26, col = null, forza = 420, r = 7, vita = .9, tipo = 'punto', g = 500 } = {}) {
    for (let i = 0; i < n; i++) { const a = (i / n) * 6.283 + caso(-.15, .15), f = forza * caso(.45, 1); this.aggiungi({ tipo, x, y, vx: Math.cos(a) * f, vy: Math.sin(a) * f, g, attrito: 2, vita: vita * caso(.7, 1.2), r: r * caso(.6, 1.2), rot: caso(0, 6), vr: caso(-8, 8), col: col || scegliUno(COLORI) }); }
  }
  fuoco(x, y, forza = 200) {
    const col = scegliUno(COLORI), col2 = scegliUno(COLORI), n = 34;
    for (let i = 0; i < n; i++) { const a = i / n * 6.283; for (const k of [1, .55]) this.aggiungi({ tipo: 'scia', x, y, vx: Math.cos(a) * forza * k, vy: Math.sin(a) * forza * k, g: forza * .35, attrito: 1.3, vita: caso(1, 1.6), r: Math.max(2, forza / 60), col: k === 1 ? col : col2 }); }
  }
  fumo(x, y, n = 8, r = 26, col = '#e9e2ff') { for (let i = 0; i < n; i++) this.aggiungi({ tipo: 'fumo', x: x + caso(-r, r) * .5, y: y + caso(-r, r) * .4, vx: caso(-50, 50), vy: caso(-90, -20), attrito: 1, vita: caso(.6, 1.2), r: r * caso(.6, 1.2), col }); }
  stelline(x, y, n = 12) { this.scoppio(x, y, { n, tipo: 'stella', r: 20, forza: 520, g: 300, col: '#ffc83d', vita: 1.1 }); }
  cuoricini(x, y, n = 14) { this.scoppio(x, y, { n, tipo: 'cuore', r: 16, forza: 480, g: 700, col: '#ef3e4a', vita: 1 }); }
  gocce(x, y, n = 8, col = '#4cc9f0') { for (let i = 0; i < n; i++) this.aggiungi({ x, y, vx: caso(-160, 160), vy: caso(-300, -80), g: 900, vita: .8, r: caso(4, 9), col }); }

  passo(dt) {
    const { c, v } = this;
    if (!v.length) { if (this.sporco) { c.clearRect(0, 0, this.el.width, this.el.height); this.sporco = false; } return; }
    c.clearRect(0, 0, this.el.width, this.el.height); this.sporco = true;
    let j = 0;
    for (let i = 0; i < v.length; i++) {
      const p = v[i]; p.eta += dt;
      if (p.eta >= p.vita || p.y > this.el.height + 60) continue;
      const k = Math.max(0, 1 - p.attrito * dt); p.vx *= k; p.vy = p.vy * k + p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.rot += p.vr * dt;
      const q = p.eta / p.vita; v[j++] = p; if (p.y < -60) continue;
      c.globalAlpha = q > .7 ? (1 - q) / .3 : 1; c.fillStyle = p.col;
      if (p.tipo === 'punto') { c.beginPath(); c.arc(p.x, p.y, p.r, 0, 7); c.fill(); }
      else if (p.tipo === 'scia') { c.strokeStyle = p.col; c.lineWidth = p.r; c.lineCap = 'round'; c.beginPath(); c.moveTo(p.x, p.y); c.lineTo(p.x - p.vx * .07, p.y - p.vy * .07); c.stroke(); }
      else if (p.tipo === 'fumo') { c.globalAlpha = .6 * (1 - q); c.beginPath(); c.arc(p.x, p.y, p.r * (.6 + q), 0, 7); c.fill(); }
      else {
        c.save(); c.translate(p.x, p.y); c.rotate(p.tipo === 'cuore' ? p.rot * .15 : p.rot);
        if (p.tipo === 'carta') { c.scale(1, Math.cos(p.eta * 7 + p.r)); c.fillRect(-p.r / 2, -p.r * .8, p.r, p.r * 1.6); }
        else { c.strokeStyle = '#0b0f26'; c.lineWidth = 4; c.lineJoin = 'round'; c.beginPath(); (p.tipo === 'stella' ? stella : cuore)(c, p.r); c.closePath(); c.stroke(); c.fill(); }
        c.restore();
      }
    }
    v.length = j; c.globalAlpha = 1;
  }
}
function stella(c, r) { for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5 - Math.PI / 2, k = i % 2 ? r * .45 : r; c.lineTo(Math.cos(a) * k, Math.sin(a) * k); } }
function cuore(c, r) { c.moveTo(0, r); c.bezierCurveTo(-r * 1.6, 0, -r * .9, -r * 1.2, 0, -r * .4); c.bezierCurveTo(r * .9, -r * 1.2, r * 1.6, 0, 0, r); }
