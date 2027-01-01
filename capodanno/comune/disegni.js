// I disegni della galleria: si scaricano uno per volta e restano in memoria. Usati da telefono e TV.
import { chiama, CODICE_FESTA } from './api.js';
const presi = new Map(); let finto = null;
export const fingi = f => { finto = f; };          // pagina di prova: disegni inventati
export function disegnoDi(giro, numero) {
  if (finto) return Promise.resolve(finto(numero)); const k = `${giro}.${numero}`;
  if (!presi.has(k)) presi.set(k, (async () => {
    if (presi.size > 60) presi.delete(presi.keys().next().value);
    for (let i = 0; i < 12; i++) { try { const r = await chiama('disegno', { p_festa: CODICE_FESTA, p_giro: giro, p_numero: String(numero) }, { attesa: 12000 }); if (r.ok && /^data:image\//.test(r.immagine)) return r.immagine; if (!r.ok) break; } catch { /* si riprova */ } await new Promise(s => setTimeout(s, 400 + 300 * i)); }
    presi.delete(k); return null;
  })());
  return presi.get(k);
}
