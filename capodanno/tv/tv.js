import { avviaStato, oraServer, fotoDi, CODICE_FESTA } from '../comune/api.js';
import { Regia } from './regia.js';
import { Suoni } from './suoni.js';
import { sorveglia } from '../comune/versione.js';
import { scalaPalco, tastoMusica, schermoAcceso } from './palco.js';

const $ = id => document.getElementById(id), palco = $('palco'), avvio = $('avvio'), muto = $('muto');
scalaPalco(palco);
const suoni = new Suoni(); tastoMusica(suoni);
const tieniAcceso = schermoAcceso();
const segna = { get() { try { return sessionStorage.getItem('capodanno.tv'); } catch { return null; } }, set() { try { sessionStorage.setItem('capodanno.tv', '1'); } catch { /* pazienza */ } } };

if (!CODICE_FESTA) { $('accendi').style.display = 'none'; $('errore').textContent = 'Manca il codice della festa nel link'; }
else {
  const regia = new Regia({ palco, codice: CODICE_FESTA, ora: oraServer, foto: fotoDi, suoni });
  let acceso = false, segui = () => {};
  const accendi = async () => {
    acceso = true; segna.set(); avvio.classList.add('via'); setTimeout(() => { avvio.hidden = true; }, 600);
    tieniAcceso(); muto.classList.remove('su');
    if (!document.fullscreenElement) document.documentElement.requestFullscreen?.({ navigationUI: 'hide' }).catch(() => {});
    await suoni.accendi();
  };
  $('accendi').addEventListener('click', accendi);
  // Pagina ricaricata a festa iniziata: si riprende subito, il tocco serve solo a ridare voce e schermo intero.
  if (segna.get()) { avvio.hidden = true; tieniAcceso(); suoni.accendi().then(ok => { if (!ok) muto.classList.add('su'); }); setTimeout(() => { if (!suoni.attivo) muto.classList.add('su'); }, 400); }
  document.addEventListener('pointerdown', () => { if (avvio.hidden || acceso) accendi(); });
  document.addEventListener('keydown', () => { if (avvio.hidden && !suoni.attivo) suoni.accendi().then(ok => ok && muto.classList.remove('su')); });
  document.addEventListener('visibilitychange', () => { if (!document.hidden && suoni.ctx && !suoni.attivo) suoni.accendi(); });

  let fermo = null; const cursore = () => { palco.classList.remove('nascondi-cursore'); clearTimeout(fermo); fermo = setTimeout(() => palco.classList.add('nascondi-cursore'), 3000); };
  addEventListener('pointermove', cursore); cursore();

  avviaStato({
    token: null, ogni: 400,
    suStato: v => {
      if (!v.ok) { $('errore').textContent = v.messaggio || 'Codice festa non valido'; avvio.hidden = false; avvio.classList.remove('via'); return; }
      $('errore').textContent = ''; if (acceso || segna.get()) avvio.hidden = true;
      segui(v); regia.mostra(v);
    },
    suRete: ok => regia.rete(ok),
  });
  window.__regia = regia;
  // versione nuova: la TV non si ricarica da sola, perderebbe audio e schermo intero. Un tasto, solo in lobby
  let fase = '', ricarica = null; const nuova = document.createElement('button'); nuova.id = 'nuova'; nuova.type = 'button'; nuova.textContent = 'Tocca per aggiornare'; nuova.hidden = true; palco.append(nuova);
  const offri = () => { nuova.hidden = !(ricarica && fase === 'lobby'); };
  nuova.addEventListener('pointerdown', e => e.stopPropagation()); nuova.addEventListener('click', () => ricarica?.());
  segui = v => { fase = v.fase; offri(); }; sorveglia(r => { ricarica = r; offri(); });
}
