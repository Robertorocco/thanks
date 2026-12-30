// Lettura delle foto del telefono e ritaglio nell'ovale del volto.
export const LATO = 480, MAX_URL = 200000, OVALE = 100 / 120;   // larghezza/altezza dell'ovale, come in comune/avatar.js
const LATO_LAVORO = 1400;                                       // oltre non serve e i telefoni finiscono la memoria

const errore = messaggio => Object.assign(new Error(messaggio), { messaggio });
const tela = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
const vuota = (x, w, h) => { const p = [[.5, .5], [.25, .3], [.75, .7]]; return p.every(([a, b]) => x.getImageData(Math.floor(w * a), Math.floor(h * b), 1, 1).data[3] === 0); };

async function eHeic(f) {
  if (/hei[cf]/i.test(f.type) || /\.hei[cf]$/i.test(f.name || '')) return true;
  try { const b = new Uint8Array(await f.slice(4, 12).arrayBuffer()); return /^ftyp(hei|hev|mif|msf)/.test(String.fromCharCode(...b)); } catch { return false; }
}

// File -> canvas dritto (EXIF applicato) con il lato lungo entro LATO_LAVORO
export async function caricaFoto(file) {
  if (!file.size) throw errore('La foto è vuota. Se è nel cloud, scaricala prima sul telefono.');
  const url = URL.createObjectURL(file), img = new Image();
  try {
    await new Promise((ok, no) => {
      const t = setTimeout(no, 25000);
      img.onload = () => { clearTimeout(t); ok(); }; img.onerror = () => { clearTimeout(t); no(); };
      img.src = url;                                            // l'elemento img raddrizza da solo secondo l'EXIF
    }).catch(async () => {
      throw errore(await eHeic(file) ? 'Il telefono non legge le foto HEIC. Usa Scatta, oppure fai uno screenshot della foto.'
        : file.type && !file.type.startsWith('image/') ? 'Questo non è una foto.' : 'Questa foto non si apre. Provane un’altra.');
    });
    const W = img.naturalWidth, H = img.naturalHeight;
    if (!W || !H) throw errore('Questa foto non si apre. Provane un’altra.');
    if (Math.min(W, H) < 80) throw errore('Foto troppo piccola. Provane un’altra.');
    const k = Math.min(1, LATO_LAVORO / Math.max(W, H)), w = Math.max(1, Math.round(W * k)), h = Math.max(1, Math.round(H * k));
    const c = tela(w, h), x = c.getContext('2d', { willReadFrequently: false });
    if (!x) throw errore('Memoria piena: chiudi qualche app e riprova.');
    x.imageSmoothingQuality = 'high';
    let fatto = false;
    if (k < 1 && self.createImageBitmap) {
      try {                                                     // il browser decodifica gia' in piccolo: molta meno memoria
        const b = await createImageBitmap(file, { resizeWidth: w, resizeQuality: 'high', imageOrientation: 'from-image' });
        if (Math.abs(b.width / b.height - W / H) < .02 * W / H) { x.drawImage(b, 0, 0, w, h); fatto = !vuota(x, w, h); }
        b.close?.();
      } catch { /* opzioni non supportate: si passa dall'elemento img */ }
    }
    if (!fatto) {
      x.clearRect(0, 0, w, h); x.drawImage(img, 0, 0, w, h);
      if (vuota(x, w, h) && !/png|webp|gif/.test(file.type)) throw errore('Foto troppo grande per questo telefono. Usa Scatta o uno screenshot.');
    }
    return c;
  } finally { URL.revokeObjectURL(url); img.src = ''; }
}

export class Ritaglio {
  constructor({ tela: t, cornice, cursore, suCambio }) {
    Object.assign(this, { t, cornice, cursore, suCambio, img: null, dita: new Map(), S: 300, zMax: 6 });
    this.x = t.getContext('2d');
    this.piccola = tela(220, 220);
    t.addEventListener('pointerdown', e => { if (!this.img) return; e.preventDefault(); try { t.setPointerCapture(e.pointerId); } catch { /* gia' rilasciato */ } this.dita.set(e.pointerId, this.pos(e)); });
    t.addEventListener('pointermove', e => this.muovi(e));
    for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) t.addEventListener(n, e => this.dita.delete(e.pointerId));
    t.addEventListener('wheel', e => { e.preventDefault(); this.zoom(this.z * Math.exp(-e.deltaY * .002), ...this.pos(e)); }, { passive: false });
    // Safari: il pizzico non deve ingrandire la pagina
    document.addEventListener('gesturestart', e => e.preventDefault());
    cursore.addEventListener('input', () => this.zoom(Math.pow(this.zMax, +cursore.value), 0, 0));
    addEventListener('resize', () => { if (this.img) this.misura(); });
  }
  get pronto() { return !!this.img; }
  pos(e) { const r = this.t.getBoundingClientRect(); return [(e.clientX - r.left - r.width / 2) / this.S, (e.clientY - r.top - r.height / 2) / this.S]; }
  misura() {
    const r = this.cornice.getBoundingClientRect();
    const S = Math.floor(Math.max(180, Math.min(r.width - 10, r.height - 10, 420))), d = Math.min(devicePixelRatio || 1, 2);
    this.S = S; this.d = d; this.t.style.width = this.t.style.height = `${S + 10}px`;
    if (this.t.width !== Math.round(S * d)) this.t.width = this.t.height = Math.round(S * d);
    this.disegna();
  }
  apri(img) { this.img = img; this.giri = 0; this.dita.clear(); this.inizia(); this.misura(); this.cambia(true); }
  svuota() { if (this.img) this.img.width = this.img.height = 0; this.img = null; this.dita.clear(); clearTimeout(this.timer); this.timer = null; }
  inizia() { this.z = 1.35; this.px = 0; this.py = .04; this.limita(); }
  ruota() { if (!this.img) return; this.giri = (this.giri + 1) % 4; this.inizia(); this.cambia(); }
  // misure della foto quando z=1: copre appena l'ovale (1 = altezza dell'ovale)
  base() { const g = this.giri % 2, w = g ? this.img.height : this.img.width, h = g ? this.img.width : this.img.height, k = Math.max(OVALE / w, 1 / h); return [w * k, h * k, k]; }
  limita() {
    this.z = Math.min(this.zMax, Math.max(1, this.z));
    const [w, h] = this.base(), mx = Math.max(0, (w * this.z - OVALE) / 2), my = Math.max(0, (h * this.z - 1) / 2);
    this.px = Math.min(mx, Math.max(-mx, this.px)); this.py = Math.min(my, Math.max(-my, this.py));
    this.cursore.value = Math.log(this.z) / Math.log(this.zMax);
  }
  zoom(z, cx, cy) {
    if (!this.img) return;
    z = Math.min(this.zMax, Math.max(1, z)); const k = z / this.z;
    this.px = cx - (cx - this.px) * k; this.py = cy - (cy - this.py) * k; this.z = z; this.cambia();
  }
  muovi(e) {
    const prima = this.dita.get(e.pointerId); if (!prima || !this.img) return;
    const ora = this.pos(e), altro = [...this.dita].find(([id]) => id !== e.pointerId)?.[1];
    if (altro) {
      const d0 = Math.hypot(prima[0] - altro[0], prima[1] - altro[1]), d1 = Math.hypot(ora[0] - altro[0], ora[1] - altro[1]);
      const m0 = [(prima[0] + altro[0]) / 2, (prima[1] + altro[1]) / 2], m1 = [(ora[0] + altro[0]) / 2, (ora[1] + altro[1]) / 2];
      const z = Math.min(this.zMax, Math.max(1, this.z * (d0 > .02 ? d1 / d0 : 1))), k = z / this.z;
      this.px = m1[0] - (m0[0] - this.px) * k; this.py = m1[1] - (m0[1] - this.py) * k; this.z = z;
    } else { this.px += ora[0] - prima[0]; this.py += ora[1] - prima[1]; }
    this.dita.set(e.pointerId, ora); this.cambia();
  }
  cambia(subito) {
    this.limita();
    this.raf ??= requestAnimationFrame(() => { this.raf = null; this.disegna(); });
    this.timer ??= setTimeout(() => { this.timer = null; if (!this.img) return; this.dipingi(this.piccola.getContext('2d'), 220); this.suCambio(this.piccola.toDataURL('image/jpeg', .8)); }, subito ? 0 : 110);
  }
  dipingi(x, S) {
    const k = this.base()[2] * this.z * S;
    x.setTransform(1, 0, 0, 1, 0, 0); x.fillStyle = '#232c63'; x.fillRect(0, 0, S, S);
    x.imageSmoothingQuality = 'high';
    x.translate(S / 2 + this.px * S, S / 2 + this.py * S); x.rotate(this.giri * Math.PI / 2); x.scale(k, k);
    x.drawImage(this.img, -this.img.width / 2, -this.img.height / 2);
    x.setTransform(1, 0, 0, 1, 0, 0);
  }
  disegna() {
    if (!this.img) return;
    const x = this.x, S = this.t.width, c = S / 2, rx = S * OVALE / 2, ry = S / 2;
    this.dipingi(x, S);
    x.fillStyle = 'rgba(11,15,38,.72)'; x.beginPath(); x.rect(0, 0, S, S); x.ellipse(c, c, rx - 3, ry - 3, 0, 0, Math.PI * 2, true); x.fill('evenodd');
    x.lineWidth = S * .014; x.strokeStyle = '#ffc83d'; x.beginPath(); x.ellipse(c, c, rx - 3, ry - 3, 0, 0, Math.PI * 2); x.stroke();
    // guida leggera: occhi e bocca
    x.lineWidth = S * .008; x.setLineDash([S * .02, S * .02]); x.strokeStyle = 'rgba(255,244,220,.75)'; x.beginPath();
    for (const s of [-1, 1]) { x.moveTo(c + s * S * .17 + S * .07, S * .43); x.ellipse(c + s * S * .17, S * .43, S * .07, S * .042, 0, 0, Math.PI * 2); }
    x.moveTo(c - S * .1, S * .74); x.quadraticCurveTo(c, S * .79, c + S * .1, S * .74); x.stroke(); x.setLineDash([]);
  }
  // JPEG quadrato sotto il limite del server. Si parte gia' leggeri: alla festa la TV scarica le foto di tutti.
  esporta() {
    const c = tela(LATO, LATO); this.dipingi(c.getContext('2d'), LATO);
    let url;
    for (const q of [.86, .78, .7, .6, .5, .4, .3, .2]) { url = c.toDataURL('image/jpeg', q); if (url.length <= 150000) break; }
    if (!url.startsWith('data:image/jpeg') || url.length >= MAX_URL) throw new Error('foto');
    return url;
  }
}
