// Quello che serve sia alla TV vera sia alla pagina di prova: scala del palco, tasto M, schermo sempre acceso.
export function scalaPalco(palco, { sopra = 0 } = {}) {
  // Sui telefoni e su certe TV `innerWidth` si allarga insieme al palco: si misura un foglio fisso grande quanto lo schermo.
  const metro = document.createElement('div'); metro.style.cssText = 'position:fixed;inset:0;visibility:hidden;pointer-events:none'; document.body.prepend(metro);
  const adatta = () => { const W = metro.clientWidth || innerWidth, H = metro.clientHeight || innerHeight, k = Math.min(W / 1920, (H - sopra) / 1080); palco.style.transform = `scale(${k}) translate(-50%,-50%)`; palco.style.top = `${sopra + (H - sopra) / 2}px`; };
  try { new ResizeObserver(adatta).observe(metro); } catch { /* resta l'evento resize */ }
  addEventListener('resize', adatta); document.addEventListener('fullscreenchange', adatta); adatta();
}
export function tastoMusica(suoni) { addEventListener('keydown', e => { if (e.key?.toLowerCase() === 'm' && !e.repeat && !e.ctrlKey && !e.metaKey) suoni.alternaMusica(); }); }
export function schermoAcceso() {
  let blocco = null, voluto = false;
  const prendi = async () => { if (!voluto || blocco || document.hidden || !navigator.wakeLock) return; try { blocco = await navigator.wakeLock.request('screen'); blocco.addEventListener('release', () => { blocco = null; setTimeout(prendi, 1000); }); } catch { /* batteria scarica o non permesso */ } };
  document.addEventListener('visibilitychange', prendi);
  return () => { voluto = true; prendi(); };
}
