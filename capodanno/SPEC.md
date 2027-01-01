# Gioco di Capodanno: contratto tecnico (leggere tutto prima di scrivere codice)

Festa del 31/12/2026, ~15 invitati. Una TV (browser su PC, 1920x1080) mostra il gioco a tutti; ogni invitato usa il
proprio telefono. Tutto in italiano. Sito statico (GitHub Pages, sottocartella `capodanno/`, quindi SOLO percorsi relativi),
moduli ES nativi, nessuna build, nessuna dipendenza da CDN. Database Supabase: SOLO funzioni RPC via `fetch`.

## Regole del gioco
- Avatar creato prima della festa: nickname, sesso (`m`/`f`), 3 foto (normale, triste, felice).
- Alla festa si scansiona il QR sulla TV, si sceglie il proprio avatar dalla lista, si entra in lobby.
- Roberto e' un giocatore normale, ma il suo telefono ha anche i poteri host.
- Ogni giocatore parte con 3 cuori. Chi perde una partita perde 1 cuore. A 0 cuori deve bere uno shot: confermato
  (da lui o dall'host) torna a 3 cuori e il suo contatore shot sale di 1. Ogni 2 shot l'avatar e' piu' ubriaco
  (`livello = floor(shot/2)`, resa grafica fino a 4).
- Chi vince sceglie sul telefono: `acqua` (+1 cuore, max 3; disponibile solo se ha meno di 3 cuori) oppure `ruba`
  (toglie 1 cuore a un altro con almeno 1 cuore). L'animazione si vede sulla TV. Animazione di `ruba`:
  una CIABATTA volante (come la lancerebbe una nonna napoletana) attraversa la TV, colpisce la vittima e il cuore le schizza via.
- Gioco `007`: i presenti sono in cerchio. Ogni turno 5 s per scegliere: `ricarica` (+1 colpo, max 6), `scudo`,
  `spara` a sinistra o destra (serve 1 colpo). Chi non sceglie non fa niente ed e' vulnerabile. Tutto e' simultaneo:
  chi viene sparato senza scudo muore, anche se stava sparando. Se due si sparano a vicenda i proiettili si annullano
  (un terzo che spara a uno dei due lo colpisce lo stesso). Lo scudo si usa al massimo 2 turni di fila (`stato[id].scudi`, errore `scudi`). Il cerchio si richiude. Si vedono kill e colpi sopra la testa.
- Se in un turno morirebbero TUTTI i rimasti: turno nullo, nessuno muore, colpi azzerati (`esito.nullo=true`).
- Dopo 5 turni di fila senza morti, nel turno seguente gli scudi non funzionano (`scudi_rotti=true`, annunciato).
- Chi non sceglie per 3 turni di fila viene eliminato ("si e' addormentato", causa `sonno`). Se cosi' non resta nessuno: partita annullata.
- 1 sopravvissuto = vince. 2 sopravvissuti = DUELLO western: spalle a spalle, 5 passi, poi a tempo casuale il segnale
  sulla TV. Chi preme SPARA per primo vince. Chi preme prima del segnale si spara nel piede e perde. Partita con 2 giocatori: subito duello.
- Se nessuno preme entro 8 s dal segnale il duello si ripete; alla terza volta decide il caso.

## Architettura
Lo stato vive SOLO nel database. Nessun client comanda: ogni chiamata a `stato` fa avanzare la partita se la scadenza e' passata
(con lock di riga), quindi se la TV o un telefono cade il gioco continua e chi ricarica la pagina riprende al punto giusto.
I client interrogano `stato` a intervalli (TV 400 ms, telefoni 700 ms, piu' una chiamata subito dopo ogni scadenza).
Tutti gli orari sono millisecondi epoch DEL SERVER. `comune/api.js` stima lo scarto d'orologio: usare sempre `oraServer()`.
Tutte le animazioni partono da `fase_inizio`, cosi' una pagina ricaricata a meta' fase si riallinea.

## RPC (tutte `POST /rest/v1/rpc/<nome>` con corpo JSON, rispondono 200 con un oggetto)
Errore di gioco: `{"ok":false,"errore":"codice_breve","messaggio":"frase in italiano per l'utente"}`. Successo: `{"ok":true,...}`.
Codici: `festa` (codice festa sbagliato), `token` (sessione non valida o presa da un altro telefono: tornare alla scelta avatar),
`occupato`, `nick` (nome gia' usato o non valido), `foto`, `chiusa` (lobby bloccata), `fase` (azione fuori tempo),
`colpi`, `bersaglio`, `cuori`, `host` (chiave sbagliata), `shot` (qualcuno deve ancora bere), `pochi` (meno di 2 giocatori), `dati`.
- `crea_avatar(p_festa, p_nick, p_sesso, p_normale, p_triste, p_felice, p_id, p_segreto)` -> `{ok,id,segreto}`.
  Foto = data URL `data:image/jpeg;base64,...` max 200.000 caratteri. `p_id`/`p_segreto` null alla creazione; valorizzati per modificare
  il proprio (in modifica una foto null resta com'era). `segreto` prova che il telefono e' quello che ha creato l'avatar.
- `lista_avatar(p_festa)` -> `{ok, avatar:[{id,nick,sesso,foto_ver,occupato}]}` ordinati per nick, senza i nascosti.
  `occupato` = in lobby con un telefono visto negli ultimi 15 s.
- `foto(p_festa, p_id)` -> `{ok, foto_ver, normale, triste, felice}`.
- `entra(p_festa, p_id, p_segreto)` -> `{ok, token}`. Rifiuta `occupato` se un altro telefono e' attivo, salvo `p_segreto` giusto
  (il proprietario riprende sempre il suo avatar). Il token precedente smette di valere. `p_segreto` puo' essere null.
- `esci(p_token)` -> `{ok}`.
- `stato(p_festa, p_token, p_ver)` -> vista sotto. `p_token` null per la TV. Se `p_ver` = versione corrente: `{ok,ora,ver,uguale:true}`.
- `scegli(p_token, p_turno, p_azione, p_lato)`: azione `ricarica|scudo|spara`, lato `sx|dx` solo per spara. Si puo' cambiare idea
  fino alla scadenza (tolleranza server 700 ms). Quando tutti i vivi in linea hanno scelto il turno si chiude subito.
- `spara_duello(p_token, p_t)`: `p_t` = `oraServer()` al momento del tocco (il server lo limita a [adesso-1500, adesso]); la rete non decide.
  Vince il `p_t` minore; il server aspetta 1200 ms dopo il primo colpo ricevuto l'eventuale altro.
- `premio(p_token, p_tipo, p_bersaglio)`: `acqua` | `ruba` + id.
- `bevuto(p_token)`: chi ha 0 cuori conferma lo shot.
- `host(p_chiave, p_azione, p_dati)`; `p_dati` oggetto jsonb. Azioni:
  `verifica` {} ; `avvia` {gioco:"007", forza:bool} (forza = parti anche se qualcuno deve bere: chi deve bere resta fuori) ; `annulla` {} (torna in lobby senza togliere cuori) ;
  `pausa` {} ; `riprendi` {} (in duello riparte dai passi) ; `salta` {} (la fase scade adesso) ;
  `elimina` {id} (dal gioco in corso) ; `caccia` {id} (dalla lobby, libera l'avatar) ; `libera` {id} (stacca il telefono, l'avatar resta in lobby) ;
  `nascondi` {id, valore:bool} ; `cancella` {id} (avatar eliminato per sempre) ; `cuori` {id, valore 0..3} ; `shot` {id, valore>=0} ;
  `bevuto` {id} ; `bevuto_tutti` {} ; `blocca` {valore:bool} (nessun nuovo ingresso; chi e' gia' dentro puo' rientrare) ;
  `impostazioni` {perde:"tutti"|"primo", secondi_turno:3..15} (`tutti` = perdono un cuore tutti tranne il vincitore, predefinito; `primo` = solo il primo eliminato) ;
  `nuova_serata` {} (svuota lobby, tutti a 3 cuori e 0 shot, avatar conservati) ; `elenco` {} -> tutti gli avatar anche nascosti.

## Vista restituita da `stato`
```json
{"ok":true,"ora":1767190000000,"ver":42,"fase":"scelta","fase_inizio":0,"fase_fine":0,"pausa":false,"bloccata":false,
 "impostazioni":{"perde":"tutti","secondi_turno":5},
 "io":"uuid o null (token)",
 "giocatori":[{"id":"uuid","nick":"Ciro","sesso":"m","foto_ver":1,"cuori":3,"shot":0,"online":true,"deve_bere":false,"in_gioco":true}],
 "partita":{"n":3,"gioco":"007","turno":4,"scudi_rotti":false,
   "cerchio":["id","id"],
   "stato":{"id":{"vivo":true,"colpi":1,"kill":0,"scelto":true}},
   "mia_scelta":{"azione":"spara","lato":"sx"},
   "esito":{"azioni":{"id":{"azione":"spara","bersaglio":"id"}},
            "morti":[{"id":"id","uccisori":["id"],"causa":"sparo|sonno|host"}],"nullo":false,"cerchio_prima":["id"]},
   "duello":{"a":"id","b":"id","giro":1,"segnale_at":0,"spari":{"id":0},"anticipo":"id o null","vincitore":"id","perdente":"id","per_caso":false},
   "vincitore":"id","perdenti":["id"],
   "premio":{"tipo":"acqua|ruba|nessuno","bersaglio":"id o null"}}}
```
- `giocatori` = tutti quelli in lobby, in ordine d'ingresso (stabile). Chi entra durante una partita e' spettatore (`in_gioco:false`).
- `cerchio` = i VIVI in ordine orario visto dall'alto. Vicino di DESTRA di chi sta in posizione i = i+1 (circolare), SINISTRA = i-1.
  Durante `esito` e' ancora disponibile `esito.cerchio_prima`, mentre `cerchio` e' gia' quello aggiornato.
- `partita` e' null in lobby; campi non ancora noti sono null o assenti. `esito` c'e' solo in fase `esito`. Le scelte altrui NON si vedono in `scelta`.
- `duello.segnale_at` si vede solo con token null (TV) finche' il duello non e' deciso: i telefoni non ricevono il segnale, si guarda la TV.
- `ver` cambia a ogni modifica visibile (anche online/offline e `scelto`).

## Fasi (durate in ms, in tabella di configurazione `durate`, accorciabili nei test)
| fase | durata | cosa succede |
|---|---|---|
| `lobby` | senza fine | QR, avatar, cuori, chi deve bere |
| `raduno` | 13500 | transizione: gli avatar si mettono in cerchio |
| `scelta` | secondi_turno*1000 | scelta sul telefono |
| `esito` | 3500, 5000 se ci sono morti | si vedono scudi, ricariche, spari, morti; il cerchio si chiude negli ultimi 1200 |
| `duello_passi` | 8000 | spalle a spalle (0-2000), 5 passi da 1000 (2000-7000), si girano (7000-8000) |
| `duello_attesa` | fino al segnale + 8000 | `segnale_at` = fine passi + casuale 2000..7000; premere SPARA e' possibile da qui. In `duello_passi` il tasto e' visibile ma premere = anticipo (perde) |
| `duello_esito` | 5000 | chi spara, chi cade (o il piede) |
| `vincitore` | 6000 | proclamazione; i perdenti perdono il cuore (gia' scalato all'inizio di questa fase) |
| `premio` | 20000 | il vincitore sceglie sul telefono (scaduto: acqua se puo', altrimenti nessuno) |
| `premio_scena` | 6500 (3000 se nessuno) | animazione; cuore gia' aggiornato all'inizio della fase |
poi `lobby`.

## `comune/api.js` (gia' scritto, NON modificare senza necessita')
Vedi il file: `chiama(nome, params)`, `oraServer()`, `avviaStato({token, ogni, suStato, suRete})`, `fotoDi(giocatore)`, `CODICE_FESTA`, `memoria`.

## `comune/avatar.js` (di proprieta' dell'agente AVATAR, usato da TV e TELEFONO)
```js
import { creaAvatar } from '../comune/avatar.js';   // il CSS lo carica da solo
const a = creaAvatar({ id, nick, sesso, foto:{normale,triste,felice}, shot });  // foto puo' arrivare dopo con a.aggiorna({foto})
a.el                       // elemento DOM, dimensionato con CSS `--altezza` (px o altro) ; proporzione 200x300, piedi in basso al centro
a.aggiorna({ umore:'normale|triste|felice', shot, cuori:null|0..3, contaShot:bool, colpi:null|n, kill:null|n, scudo:bool, online:bool,
             evidenzia:bool, nome:bool, scelto:bool, specchio:bool, posa:'...' })   // solo i campi passati cambiano; null = nascosto
a.posa('fermo|cammina|scudo|ricarica|spara-sx|spara-dx|mira-dx|fondina|spalle|morto|esulta|triste|beve-acqua|beve-shot|lancia|colpito|piede|dorme')
await a.anima('sparo-sx|sparo-dx|muori|colpito|esulta|beve-acqua|beve-shot|lancia|perde-cuore|prende-cuore|piede|entra') // animazione una tantum; finisce sempre (max 3 s) anche a scheda nascosta
a.punto('mano|testa|cuore|piede|pistola')  // {x,y} in coordinate della finestra
a.distruggi()
```
Volto = la foto in un ovale su corpo da cartone animato (diverso per sesso, colore vestito stabile derivato dall'id), contorno scuro spesso.
Ubriachezza per livello: 1 guance rosse, 2 occhi/bollicine e dondolio, 3 cravatta in testa e spirali, 4 verdognolo che barcolla.
Sopra la testa: cuori, contatore shot (bicchierino xN), colpi e kill del 007. Nome sotto i piedi.

## Stile
Cartone animato, contorni spessi blu notte, notte di Capodanno a Napoli. Tavolozza in `comune/stile.css`. Poche scritte, brevi e grandi: preferire
icone e animazioni. Titoli `Lilita One`, testo `Nunito` (file locali). Rispettare `prefers-reduced-motion`. Sul telefono: verticale, area sicura
iPhone, bersagli da 56 px in su, niente zoom al doppio tocco, niente selezione di testo, funziona in Safari iOS 16+ e Chrome Android, `navigator.vibrate` se c'e'.
MAI inserire nick con innerHTML: sempre `textContent`.

## File e proprietari
- SERVER: `supabase/capodanno.sql`, `test/server.mjs` (finto PostgREST + file statici), `test/*.test.mjs`
- AVATAR: `comune/avatar.js`, `comune/avatar.css`, `avatar/index.html`, `avatar/*`
- TV: `tv/*`
- TELEFONO: `index.html`, `telefono/*` (compresi i controlli host)
Non toccare i file altrui: se serve una modifica, segnalarla nel rapporto finale. Nessun agente fa commit o push. Il resto del repo non si tocca.

## Tiro alla fune (gioco `fune`)
- `host avvia {gioco:'fune'}` (dai 2 in su). Due squadre a caso e pari (se sono dispari, una ha uno in piu'), fisse per tutta la partita: `partita.squadre = {a:[id] Pandoro, b:[id] Panettone}`. Al meglio di tre manche.
- Fasi: `squadre` 15500 -> `fune_via` 4500 -> `fune` (al massimo 45000, di solito circa 25 secondi) -> `fune_esito` 7000 -> altra `fune_via`, oppure `vincitore` -> `premio` -> `premio_scena` -> `lobby`.
- `partita.fune = {manche, vinte:{a,b}, brano 0..9, seme, pos, tiri:{id:[punti, scivoli]}, vince}`. `pos` = +1 vince a, -1 vince b. Solo durante `fune`, a ciascuno: `partita.mio_tiro = {p,t,s}`.
- Melodia e tamburo: `comune/melodie.js`. Dallo stesso `(brano, seme)` TV e telefoni ricavano lo stesso spartito, agganciato a `fase_inizio`. Melodia nuova ogni manche, senza ripetizioni finche' non sono uscite tutte e dieci (`config.brani`); a fine giro ricomincia da capo, con colpi di tamburo diversi.
- Spartito: `tamburo(brano, seme)` -> `{colpi:[{t, tipo, fine?}]}`. Ogni colpo cade su una nota della melodia (di rado sul basso, quando una nota dura tutta la battuta); a caso e' quali note batte, e cambia ogni due battute. `tocca` = un tocco; `tieni` = premuto da `t` a `fine` (nota lunga); `oro` = "Oh issa!", lo strappo di squadra, circa ogni 15-19 s: la TV mostra quanti l'hanno preso (6/8).
- Punti: `comune/contapunti.js`, sul telefono (tutto per 0,68). Entro 55 ms 1 punto, 105 0,6, 165 0,25; fuori tempo -0,5; di troppo -0,4; nota tenuta fino in fondo +1,4, lasciata prima -1 e scivolata; oro 3 / 2,3 / 1,65. Serie: da 6 giusti di fila x1,25, da 14 x1,5; un errore o un colpo saltato la azzera. Il ritardo di TV e casse si misura da solo e resta in memoria.
- `p_scivoli`, `mio_tiro.s` e `tiri[id][1]` portano due numeri: `strappi * 1000 + scivoli` (`impacca`/`spacca`).
- RPC `tira(p_token, p_manche, p_punti, p_tocchi, p_scivoli)`: totali della manche, ogni 600 ms; `p_manche` = `n.manche.seme`. Ripetibile; vale il messaggio con piu' tocchi.
- `pos` = differenza fra le medie delle squadre (solo chi e' in linea e ha toccato), divisa per una soglia che dopo 18 s si stringe, poi elevata a 0,65 (anche un piccolo vantaggio si vede sulla fune). Prima di 10 s non si vince. Allo scadere vince chi e' avanti. Se non tira nessuno, la partita si annulla.
- Cuori: tutti i perdenti ne perdono uno (l'opzione "solo il primo eliminato" qui non vale). Premio al piu' preciso della squadra che vince; la ciabatta va solo a un avversario.
- Pausa durante `fune`: alla ripresa la manche ricomincia. Chi esce lascia la squadra; squadra vuota = vincono gli altri.
- Prove: `test/punti.test.mjs`, `test/melodie.test.mjs`; scene finte in `tv/prova.html` (`fune`, `tiro`, ...); il menu Melodie fa partire una manche con la canzone scelta.

## Sfide (giochi `bandiere`, `frecce`, `mestolo`, `ritmo`)
- Nomi a schermo: "Babbo dice", "Non guardare!", "La mestolata", "A ritmo". Quattro giochi separati con lo stesso motore; `host avvia {gioco}`, dai 2 in su.
- Fasi: `sfida_via` 13000 (dal secondo giro `sfida_ancora` 1500) -> `sfida` -> `sfida_esito` 4000 (`ritmo_esito` 5500) -> altro giro, oppure `vincitore` -> `premio` -> `premio_scena` -> `lobby`.
- Chi sbaglia o non risponde esce. Nessuno sbaglia: esce il piu' lento. Sbagliano tutti: tutti salvi. L'ultimo rimasto vince, tutti gli altri perdono un cuore (l'opzione "solo il primo eliminato" qui non vale). Tre giri senza nemmeno una risposta: partita annullata.
- `partita.sfida = {giro, dati, esito, ritmo}`. La risposta giusta sta in `_.segreto` e va solo alla TV (`partita.segreto`, `partita.scelte`), mai ai telefoni.
  - `bandiere`: `dati.colori` 2..4; segreto `{giusto, at, mosse:[{t,f,piena}]}`, le mosse non piene sono finte. Rispondere prima di `at` = fuori.
  - `frecce`: `dati.frecce` contiene tre direzioni su quattro, `segreto.giusto` e' quella che manca.
  - `mestolo`: 1 = testa fuori, 0 = giu' (non si risale). Fuori chi e' colpito a `segreto.at` e il primo che si nasconde.
  - `ritmo`: cinque giri senza eliminati; `dati = {passo, note:[[posizione, suono]], ascolta, ripeti, finale}`. Voto 0..10000 calcolato dal telefono (`votoRitmo` in `comune/sfide.js`, toglie da solo il ritardo costante). Il migliore del giro sceglie uno dei due colpi nuovi; dopo il quinto vince la media pesata migliore (`esito.medie`, il giro n pesa n, un giro saltato vale 0; a pari merito il quinto giro). Nell'ultimo esito `migliore` e' il vincitore. Mentre si ripete la TV da' solo un tocco leggero ogni quattro passi (`battito`): non deve coprire chi suona (richiesta di Roberto).
- RPC `sfida(p_token, p_giro, p_valore, p_t)`: `p_giro` = `n.giro`; `p_t` = ms da `fase_inizio`, creduto fino a 1500 ms prima dell'arrivo. Vale la prima risposta.
- Pausa durante `sfida`: alla ripresa il giro ricomincia con una domanda nuova.
- Prove: `test/regole.test.mjs`, `test/ritmo.test.mjs`, `test/carico.mjs --giochi=`; scene finte in `tv/prova.html` (`babbo dice`, `non guardare`, `mestolata`, `a ritmo`).

## Tutorial
- All'inizio di ogni gioco la TV mostra tre vignette animate (`tv/tutorial.js`) dentro la prima fase: `raduno` 13500, `squadre` 15500, `sfida_via` 13000 (solo primo giro). Se la fase dura meno, il tutorial non c'e' e tutto funziona come prima. L'host lo taglia con "Salta fase".

## Presenze
- Dopo 10 s senza notizie dal telefono (`durate.offline`) un giocatore e' `online: false`. In partita resta al suo posto, sbiadito. In lobby sparisce da `giocatori` (TV, telefoni, pannello host); cuori e shot restano e, appena il telefono si ricollega, ricompare da solo.
- `avvia` fa giocare solo chi si vede in lobby. Chi deve bere ma e' sparito non blocca l'avvio; al ritorno deve ancora bere.

## Dall'avatar alla lobby
- Finito l'avatar, "Entra nella lobby" porta a `../?festa=...&nuovo=<id>`: il proprio avatar e' in cima ("Sei tu?"), uno fatto per un altro e' il primo della griglia, evidenziato. Chi era gia' in lobby con un altro avatar puo' cambiare.

## Cuori e shot
- Al primo `avvia` della serata (`config.regole_dette` falso) si passa per la fase `benvenuto` (13000): la TV spiega cuori e shot con tre vignette, i telefoni dicono "Guarda la TV". Poi `comincia` fa partire la prima fase del gioco. `nuova_serata` e il comando host `rispiega` la rimettono in programma.

## Il quizzone (gioco `quiz`)
- Usa il motore delle sfide: `sfida_via` (tutorial) -> [`sfida_voto` 12000 -> 3 x (`sfida` -> `sfida_esito` 6000)] x 2 -> `sfida_podio` 10000 -> `vincitore`. `sfida.giro` = numero della domanda, 1..6. Si vota prima della 1 e della 4.
- `partita.quiz = {topics, topic, votato, fatti, punti, giuste, ordine}`. Al voto partecipa tutta la lobby (RPC `sfida`, valore 0 o 1), anche chi guarda; si chiude quando hanno votato tutti quelli in gioco. Parita' = a caso.
- Domanda: `sfida.dati = {da, tempo, topic, domanda, risposte:[4]}`; le risposte si aprono a `da`. RPC `sfida` con valore 0..3, oppure 4 = passo. Vale la prima.
- Punti: giusta = 100 - t, con t da 0 a 100 lungo i 15 s; sbagliata -25; passo o niente 0. Parita' finale: piu' risposte giuste, poi il caso. Perdono un cuore tutti tranne il primo.
- Domande in `capodanno.quiz` (25 topic x 12), SOLO nel database: mai nel repo, chi gioca non deve poterle leggere. Escono prima quelle uscite meno (`usata`). Le prove usano domande finte (`test/server.mjs`).

## Al galoppo! (gioco `corsa`)
- Un giro solo: `sfida_via` 18000 (tutorial in quattro vignette sulla TV; sul telefono si provano i tasti) -> `sfida` -> `sfida_podio` 9000 -> `vincitore`. Perdono un cuore tutti tranne il primo.
- `sfida.dati = {seme, lunga: 560, da: 4200}`; gli ostacoli nascono dal seme (`comune/corsa.js`), uguali per tutti. `partita.corsa = {gare:{id:[t, x, v, saltoX, urtoX, segni]}, tempi:{id: ms}, ordine}`; segni: 1 carota accesa, 2 sfinito, 4 carota usata, 8 impennato.
- Il cavallo corre sul telefono (`Fantino`), cosi' la rete non rovina i salti: galoppo (5 clic al secondo = massimo), salto 0,78 s (perfetto = spinta, sbagliato = inciampo), fiato (cala oltre l'85% della velocita', di piu' se si clicca troppo), partenza (prima del VIA 1,1 s di ritardo, entro 0,4 s uno scatto), una carota (2 s oltre il massimo, salto piu' stretto). Una corsa buona dura 36-45 s.
- RPC `corri(p_token, p_giro = n.seme, p_gara jsonb = [t, x, v, saltoX, urtoX, segni, arrivo|null])` ogni 350 ms, ripetibile. Il server taglia le velocita' impossibili; vale il primo arrivo. Dal primo al traguardo restano 18 s agli altri; arrivati tutti quelli in linea si chiude. Chi non arriva vale per la distanza. Nessuno si muove: annullata.
- Telefono: visuale personale (`telefono/corsa.js`), la striscia verde segna dove staccare. TV: pista ad anello con la classifica (`tv/corsa.js`), mostrata con 950 ms di ritardo per riempire i vuoti fra i messaggi. Pausa: si riparte dal via. Prova: `tv/prova.html?scena=corsa&n=12`.

## Il capolavoro (gioco `disegno`)

- Due giri di `sfida_tema` (20 s) -> `sfida` (90 s + 3,5 s per l'ultimo invio) -> `sfida_voto` (35 s) -> `sfida_esito`, poi `sfida_podio`. Servono almeno tre giocatori.
- Uno a caso (al secondo giro un altro) decide cosa si disegna. Nella casella trova un'idea presa da `capodanno.idee` (200, dieci gruppi), ne puo' chiedere altre due o scrivere la sua; se non fa niente vale quella proposta.
- Il foglio (`telefono/foglio.js`) e' una tela 640x640: matita, gomma, secchiello, linea, rettangolo, cerchio, triangolo, quattro spessori, annulla e rifai (20 passi), cancella tutto. Il telefono manda il PNG ogni tanto e alla fine (`disegna`), e ne tiene una copia in sessionStorage. Se hanno finito tutti si passa avanti.
- Galleria senza nomi; vota anche chi guarda, mai il proprio disegno (`mio_numero`). Le immagini si prendono con `disegno(festa, giro, numero)` solo dal voto in poi e si cancellano quando comincia un'altra partita di disegni.
- Esito: il piu' votato applaudito, il meno votato deriso (prima chi non ha consegnato; se sono tutti pari nessuno). Vince la somma dei due giri, a pari somma il giro migliore. Tutti gli altri perdono un cuore. Se nessuno disegna o nessuno vota la partita e' annullata.
- Una pausa non cancella i disegni.

## Aggiornamento automatico
A ogni pubblicazione si aumenta `VERSIONE` in `comune/config.js`. `comune/versione.js` la controlla ogni 45 s circa; se e' cambiata rinfresca i file nella cache del browser. I telefoni si ricaricano da soli, solo in lobby e senza domande aperte (l'avatar resta). La TV mostra "Tocca per aggiornare", solo in lobby, perche' ricaricandosi da sola perderebbe audio e schermo intero. Ogni versione si prova una volta sola per scheda.
`aggiorna.html` (telefono) e `aggiorna.html?tv` (TV) riscaricano tutti i file saltando la cache del browser e aprono il gioco: servono a chi ha ancora una versione senza controllo automatico. Codice festa e chiave host restano ricordati dal telefono.
