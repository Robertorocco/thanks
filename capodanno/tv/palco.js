// Quello che serve sia alla TV vera sia alla pagina di prova: scala del palco, tasto M, schermo sempre acceso.
export function scalaPalco(palco, { sopra = 0 } = {}) {
  const adatta = () => { const k = Math.min(innerWidth / 1920, (innerHeight - sopra) / 1080); palco.style.transform = `scale(${k}) translate(-50%,-50%)`; palco.style.top = `${sopra + (innerHeight - sopra) / 2}px`; };
  addEventListener('resize', adatta); document.addEventListener('fullscreenchange', adatta); adatta();
}
export function tastoMusica(suoni) { addEventListener('keydown', e => { if (e.key?.toLowerCase() === 'm' && !e.repeat && !e.ctrlKey && !e.metaKey) suoni.alternaMusica(); }); }
export function schermoAcceso() {
  let blocco = null, voluto = false;
  const prendi = async () => { if (!voluto || blocco || document.hidden || !navigator.wakeLock) return; try { blocco = await navigator.wakeLock.request('screen'); blocco.addEventListener('release', () => { blocco = null; setTimeout(prendi, 1000); }); } catch { /* batteria scarica o non permesso */ } };
  document.addEventListener('visibilitychange', prendi);
  return () => { voluto = true; prendi(); };
}
