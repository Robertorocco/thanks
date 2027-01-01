-- Gioco di Capodanno: server di gioco (Supabase, Postgres 17; va bene anche il 16).
-- Script ripetibile: si puo' rilanciare in qualsiasi momento senza perdere avatar, cuori e shot.
--
-- Codice festa e chiave host NON stanno in questo file (il repo e' pubblico). Alla prima esecuzione sono casuali.
-- Per impostarli, dal SQL editor (la chiave host si salva solo come sha256):
--   update capodanno.config set
--     codice = 'IL-CODICE-DEL-QR',
--     chiave_hash = encode(sha256(convert_to('la-chiave-host', 'UTF8')), 'hex');
-- Eventuali errori imprevisti finiscono in capodanno.errori (ai telefoni non arriva mai un errore SQL).
--
-- Come funziona: una riga di stato (capodanno.tavolo). Chi modifica prende SEMPRE per primo il lock di quella riga
-- (funzione apri), poi tocca i giocatori: cosi' niente deadlock e niente doppi avanzamenti. Le letture non bloccano nulla.
-- Dopo l'attesa del lock l'ora si rilegge con clock_timestamp(): now() sarebbe ferma all'inizio della transazione.

create schema if not exists capodanno;
revoke all on schema capodanno from public;

-- ---------------------------------------------------------------- tabelle

create table if not exists capodanno.config (
  id int primary key default 1 check (id = 1),
  codice text not null,
  chiave_hash text not null,
  durate jsonb not null default '{}'
);

create table if not exists capodanno.avatar (
  id uuid primary key default gen_random_uuid(),
  nick text not null,
  sesso text not null check (sesso in ('m', 'f')),
  normale text not null,
  triste text not null,
  felice text not null,
  foto_ver int not null default 1,
  segreto uuid not null default gen_random_uuid(),
  nascosto boolean not null default false,
  cancellato boolean not null default false,  -- cancellato a partita in corso: sparisce davvero al ritorno in lobby
  creato timestamptz not null default now()
);
create unique index if not exists avatar_nick on capodanno.avatar (lower(nick)) where not cancellato;

create table if not exists capodanno.giocatore (  -- una riga per avatar; cuori e shot restano anche a chi esce e rientra
  id uuid primary key references capodanno.avatar (id) on delete cascade,
  dentro boolean not null default false,          -- e' in lobby
  token uuid unique,
  token_usato boolean not null default false,
  entrato bigint not null default 0,              -- ora dell'ultimo `entra`
  ordine bigint not null default 0,
  visto bigint not null default 0,
  online boolean not null default false,
  cuori int not null default 3 check (cuori between 0 and 3),
  shot int not null default 0 check (shot >= 0)
) with (fillfactor = 50);
create sequence if not exists capodanno.ordine;

create table if not exists capodanno.tavolo (
  id int primary key default 1 check (id = 1),
  ver bigint not null default 1,
  fase text not null default 'lobby',
  fase_inizio bigint not null default 0,
  fase_fine bigint,                               -- quella che vedono i client
  scadenza bigint,                                -- quando il server deve agire davvero
  pausa boolean not null default false,
  pausa_da bigint,
  bloccata boolean not null default false,
  perde text not null default 'tutti' check (perde in ('tutti', 'primo')),
  secondi_turno int not null default 5 check (secondi_turno between 3 and 15),
  n int not null default 0,
  partita jsonb,                                  -- come la vista, piu' la chiave privata "_" (segnale, spari, sonno...)
  scelte jsonb not null default '{}'
) with (fillfactor = 50);

alter table capodanno.config add column if not exists brani int[] not null default '{}';  -- melodie gia' suonate dal tiro alla fune

create table if not exists capodanno.errori (
  id bigint generated always as identity primary key,
  quando timestamptz not null default clock_timestamp(),
  dove text, cosa text
);

insert into capodanno.config (id, codice, chiave_hash)
  values (1, upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 8)),
          encode(sha256(convert_to(gen_random_uuid()::text || gen_random_uuid()::text, 'UTF8')), 'hex'))
  on conflict (id) do nothing;
insert into capodanno.tavolo (id) values (1) on conflict (id) do nothing;

-- La spiegazione di cuori e shot e' gia' stata data stasera? "Nuova serata" la rimette in programma.
alter table capodanno.config add column if not exists regole_dette boolean not null default false;

-- Durate in ms. Rilanciando lo script si aggiungono solo le chiavi mancanti.
update capodanno.config set durate = '{
  "benvenuto": 13000, "raduno": 13500, "secondo": 1000, "tolleranza": 700, "esito": 3500, "esito_morti": 5000,
  "passi": 8000, "segnale_min": 2000, "segnale_max": 7000, "reazione": 8000, "attesa_altro": 1200, "indietro": 1500,
  "duello_esito": 5000, "vincitore": 6000, "premio": 20000, "scena": 6500, "scena_nessuno": 3000,
  "squadre": 15500, "fune_via": 4500, "fune_min": 10000, "fune_giro": 18000, "fune_max": 45000, "fune_esito": 7000,
  "sfida_via": 13000, "sfida_ancora": 1500, "sfida_da": 900, "sfida_esito": 4000, "ritmo_esito": 5500,
  "quiz_voto": 12000, "quiz_topic": 2200, "quiz_da": 3500, "quiz_tempo": 15000, "quiz_esito": 6000, "quiz_podio": 10000,
  "corsa_via": 18000, "corsa_lunga": 560, "corsa_da": 4200, "corsa_max": 90000, "corsa_coda": 18000, "corsa_fine": 2600, "corsa_podio": 9000,
  "disegno_tema": 20000, "disegno_tempo": 90000, "disegno_coda": 3500, "disegno_voto": 35000, "disegno_esito": 15000, "disegno_nulla": 4000,
  "offline": 10000, "attivo": 15000, "battito": 2000}'::jsonb || durate;

-- Il quiz: le domande stanno solo qui, non nel sito (chi gioca non deve poterle leggere). usata = quante volte e' uscita.
create table if not exists capodanno.quiz (
  id int generated always as identity primary key,
  topic text not null, domanda text not null, giusta text not null,
  sbagliate text[] not null check (cardinality(sbagliate) = 3),
  usata int not null default 0,
  unique (topic, domanda)
);
alter table capodanno.quiz enable row level security;

-- Il capolavoro: 200 idee da disegnare e i disegni della partita in corso (si buttano quando ne comincia un'altra).
-- numero = posto nella galleria, dato all'inizio del voto: prima nessuno li puo' vedere.
create table if not exists capodanno.idee (
  id int generated always as identity primary key,
  gruppo text not null, testo text not null unique, usata int not null default 0
);
create table if not exists capodanno.disegni (
  giro int not null, id uuid not null references capodanno.avatar (id) on delete cascade,
  numero int, immagine text not null,
  primary key (giro, id)
);
alter table capodanno.idee enable row level security;
alter table capodanno.disegni enable row level security;
insert into capodanno.idee (gruppo, testo) values
  ('Capodanno sbagliato', 'Babbo Natale che si è perso a Capodanno'), ('Capodanno sbagliato', 'Un fuoco d''artificio che ha paura del buio'), ('Capodanno sbagliato', 'Una lenticchia milionaria'),
  ('Capodanno sbagliato', 'Un cotechino in giacca e cravatta'), ('Capodanno sbagliato', 'L''anno nuovo che bussa alla porta'), ('Capodanno sbagliato', 'L''anno vecchio che va in pensione'),
  ('Capodanno sbagliato', 'Un pandoro che litiga con un panettone'), ('Capodanno sbagliato', 'Uno spumante che esplode di felicità'), ('Capodanno sbagliato', 'Un vischio che bacia tutti'),
  ('Capodanno sbagliato', 'Un trenino di Capodanno fatto di animali'), ('Capodanno sbagliato', 'Una tombola stregata'), ('Capodanno sbagliato', 'Il brindisi più pericoloso del mondo'),
  ('Capodanno sbagliato', 'Un orologio che arriva tardi a mezzanotte'), ('Capodanno sbagliato', 'Mutande rosse portafortuna giganti'), ('Capodanno sbagliato', 'Un botto che fa le bolle di sapone'),
  ('Capodanno sbagliato', 'Una renna che balla la macarena'), ('Capodanno sbagliato', 'L''ultimo mandarino della festa'), ('Capodanno sbagliato', 'Un pupazzo di neve al cenone'),
  ('Capodanno sbagliato', 'Il buon proposito che scappa'), ('Capodanno sbagliato', 'La nonna che lancia i piatti dalla finestra'), ('Napoli fantastica', 'Il Vesuvio che starnutisce'),
  ('Napoli fantastica', 'Una pizza che fa surf'), ('Napoli fantastica', 'Pulcinella astronauta'), ('Napoli fantastica', 'Un babà con i muscoli'),
  ('Napoli fantastica', 'Una sfogliatella con le ali'), ('Napoli fantastica', 'Il Vesuvio con l''ombrello'), ('Napoli fantastica', 'Una tazzina di caffè arrabbiata'),
  ('Napoli fantastica', 'Un motorino con otto persone sopra'), ('Napoli fantastica', 'La sirena Partenope al karaoke'), ('Napoli fantastica', 'Un cornetto rosso supereroe'),
  ('Napoli fantastica', 'Il Castel dell''Ovo che si schiude'), ('Napoli fantastica', 'Una mozzarella che piange'), ('Napoli fantastica', 'Un parcheggiatore nello spazio'),
  ('Napoli fantastica', 'Una cozza con la parrucca'), ('Napoli fantastica', 'Il ragù che bolle da cento anni'), ('Napoli fantastica', 'Un panaro che scende dalla luna'),
  ('Napoli fantastica', 'San Gennaro in monopattino'), ('Napoli fantastica', 'Un gabbiano che ruba una pizza'), ('Napoli fantastica', 'Un polpo che suona il mandolino'),
  ('Napoli fantastica', 'Un vicolo con i panni stesi dei giganti'), ('Animali assurdi', 'Un gatto avvocato'), ('Animali assurdi', 'Un pinguino in vacanza ai Caraibi'),
  ('Animali assurdi', 'Una giraffa in ascensore'), ('Animali assurdi', 'Un polpo parrucchiere'), ('Animali assurdi', 'Un cane che porta a spasso il padrone'),
  ('Animali assurdi', 'Una mucca paracadutista'), ('Animali assurdi', 'Un coccodrillo dal dentista'), ('Animali assurdi', 'Un fenicottero con gli stivali'),
  ('Animali assurdi', 'Un elefante sull''altalena'), ('Animali assurdi', 'Un riccio che abbraccia un palloncino'), ('Animali assurdi', 'Una lumaca con il razzo'),
  ('Animali assurdi', 'Un pesce rosso in palestra'), ('Animali assurdi', 'Un piccione mafioso'), ('Animali assurdi', 'Un cammello con tre gobbe'),
  ('Animali assurdi', 'Una gallina che guida il taxi'), ('Animali assurdi', 'Un orso che fa yoga'), ('Animali assurdi', 'Una zanzara gigante con gli occhiali'),
  ('Animali assurdi', 'Un pipistrello che ha le vertigini'), ('Animali assurdi', 'Uno squalo vegetariano'), ('Animali assurdi', 'Un cavallo in smoking'),
  ('Cibo vivo', 'Un hamburger innamorato'), ('Cibo vivo', 'Due patatine che litigano'), ('Cibo vivo', 'Un uovo che ha freddo'),
  ('Cibo vivo', 'Un avocado con la pancia'), ('Cibo vivo', 'Una banana che scivola su un uomo'), ('Cibo vivo', 'Un gelato che prende il sole'),
  ('Cibo vivo', 'Un cactus che vuole un abbraccio'), ('Cibo vivo', 'Uno spaghetto lunghissimo che si annoda'), ('Cibo vivo', 'Una fetta di torta che scappa'),
  ('Cibo vivo', 'Un peperoncino che sputa fuoco'), ('Cibo vivo', 'Una cipolla che si commuove'), ('Cibo vivo', 'Un broccolo con la chitarra'),
  ('Cibo vivo', 'Un toast saltatore'), ('Cibo vivo', 'Un sushi samurai'), ('Cibo vivo', 'Una melanzana in discoteca'),
  ('Cibo vivo', 'Una carota che ha paura dei conigli'), ('Cibo vivo', 'Un formaggio pieno di inquilini'), ('Cibo vivo', 'Un popcorn che diventa ballerino'),
  ('Cibo vivo', 'Un limone che fa le smorfie'), ('Cibo vivo', 'Una lattina che rutta'), ('Mostri gentili', 'Un mostro sotto il letto che ha sonno'),
  ('Mostri gentili', 'Un drago raffreddato'), ('Mostri gentili', 'Un vampiro che mangia il ragù'), ('Mostri gentili', 'Un fantasma con il lenzuolo a fiori'),
  ('Mostri gentili', 'Un ciclope dall''ottico'), ('Mostri gentili', 'Uno zombie in ritardo al lavoro'), ('Mostri gentili', 'La mummia che ha finito la carta igienica'),
  ('Mostri gentili', 'Un lupo mannaro dal barbiere'), ('Mostri gentili', 'Il mostro di Loch Ness in vasca da bagno'), ('Mostri gentili', 'Uno yeti che vende granite'),
  ('Mostri gentili', 'Una strega con l''aspirapolvere'), ('Mostri gentili', 'Un mostro con cento braccia che fa il caffè'), ('Mostri gentili', 'Frankenstein che si fa un selfie'),
  ('Mostri gentili', 'Medusa dal parrucchiere'), ('Mostri gentili', 'Un diavolo sui pattini'), ('Mostri gentili', 'Un drago che arrostisce salsicce'),
  ('Mostri gentili', 'Un gigante con la scarpa slacciata'), ('Mostri gentili', 'Uno scheletro a dieta'), ('Mostri gentili', 'Un mostro fatto di calzini spaiati'),
  ('Mostri gentili', 'Il kraken che gioca a carte'), ('Nello spazio', 'Un alieno che chiede indicazioni'), ('Nello spazio', 'Un astronauta che annaffia la luna'),
  ('Nello spazio', 'Un alieno in coda alla posta'), ('Nello spazio', 'Saturno che fa l''hula hoop'), ('Nello spazio', 'Una stella cadente con il paracadute'),
  ('Nello spazio', 'Un ufo che rapisce una lavatrice'), ('Nello spazio', 'Il sole con gli occhiali da sole'), ('Nello spazio', 'Un pianeta fatto di formaggio'),
  ('Nello spazio', 'Una mucca sulla luna'), ('Nello spazio', 'Un razzo a pedali'), ('Nello spazio', 'Un marziano che mangia gli spaghetti'),
  ('Nello spazio', 'La luna che dorme nel pigiama'), ('Nello spazio', 'Una cometa con la coda da pavone'), ('Nello spazio', 'Un buco nero che ingoia le chiavi'),
  ('Nello spazio', 'Un bar su Marte'), ('Nello spazio', 'Un astronauta che pesca le stelle'), ('Nello spazio', 'Un alieno che scopre il bidet'),
  ('Nello spazio', 'Un robot innamorato di un tostapane'), ('Nello spazio', 'Una casa su un asteroide'), ('Nello spazio', 'La Terra con la febbre'),
  ('Personaggi fuori posto', 'Babbo Natale in spiaggia'), ('Personaggi fuori posto', 'La Gioconda che fa la linguaccia'), ('Personaggi fuori posto', 'Dracula che prende il sole'),
  ('Personaggi fuori posto', 'Un pirata in pedalò'), ('Personaggi fuori posto', 'Un cavaliere al distributore di benzina'), ('Personaggi fuori posto', 'Cleopatra al supermercato'),
  ('Personaggi fuori posto', 'Un ninja che inciampa'), ('Personaggi fuori posto', 'Un gladiatore sull''autobus'), ('Personaggi fuori posto', 'Napoleone su un pony a dondolo'),
  ('Personaggi fuori posto', 'Un vichingo che fa la maglia'), ('Personaggi fuori posto', 'Un re con la corona troppo grande'), ('Personaggi fuori posto', 'Cupido che sbaglia mira'),
  ('Personaggi fuori posto', 'Superman che ha perso il mantello'), ('Personaggi fuori posto', 'Un cowboy su una mucca'), ('Personaggi fuori posto', 'Un mago che tira fuori un nonno dal cilindro'),
  ('Personaggi fuori posto', 'Una principessa camionista'), ('Personaggi fuori posto', 'Un pagliaccio triste al compleanno'), ('Personaggi fuori posto', 'Un faraone in motorino'),
  ('Personaggi fuori posto', 'La Befana sul drone'), ('Personaggi fuori posto', 'Un supereroe di nome Capitan Pantofola'), ('Fiabe al contrario', 'Biancaneve e i sette giganti'),
  ('Fiabe al contrario', 'Cappuccetto Rosso che mangia il lupo'), ('Fiabe al contrario', 'Il principe che bacia un cactus'), ('Fiabe al contrario', 'Pinocchio con le orecchie lunghissime'),
  ('Fiabe al contrario', 'Cenerentola in ciabatte'), ('Fiabe al contrario', 'Il gatto con gli sci'), ('Fiabe al contrario', 'I tre porcellini muratori'),
  ('Fiabe al contrario', 'La Bella Addormentata che russa'), ('Fiabe al contrario', 'Aladino sul tappeto da bagno'), ('Fiabe al contrario', 'Una sirena che non sa nuotare'),
  ('Fiabe al contrario', 'Il lupo che soffia sulla torta'), ('Fiabe al contrario', 'Un genio chiuso in una bottiglia di birra'), ('Fiabe al contrario', 'Raperonzolo calva'),
  ('Fiabe al contrario', 'Il brutto anatroccolo culturista'), ('Fiabe al contrario', 'Un unicorno con due corni'), ('Fiabe al contrario', 'Una zucca che diventa macchina sportiva'),
  ('Fiabe al contrario', 'L''orco che fa il bucato'), ('Fiabe al contrario', 'Una fata con la bacchetta rotta'), ('Fiabe al contrario', 'Il Grillo Parlante che urla'),
  ('Fiabe al contrario', 'Una rana con la corona sul water'), ('Invenzioni inutili', 'Un ombrello per i piedi'), ('Invenzioni inutili', 'Una macchina che fa il solletico'),
  ('Invenzioni inutili', 'Occhiali per vedere la pizza ovunque'), ('Invenzioni inutili', 'Una bicicletta con le ruote quadrate'), ('Invenzioni inutili', 'Un cappello che cucina'),
  ('Invenzioni inutili', 'Un letto con il motore'), ('Invenzioni inutili', 'Scarpe per camminare sul soffitto'), ('Invenzioni inutili', 'Un telefono a forma di pesce'),
  ('Invenzioni inutili', 'Una doccia portatile'), ('Invenzioni inutili', 'Un frigorifero con le gambe'), ('Invenzioni inutili', 'Una forchetta lunga tre metri'),
  ('Invenzioni inutili', 'Un robot che si lamenta'), ('Invenzioni inutili', 'Un water volante'), ('Invenzioni inutili', 'Una sedia che scappa quando ti siedi'),
  ('Invenzioni inutili', 'Un telecomando per spegnere le persone'), ('Invenzioni inutili', 'Una maglietta per due persone'), ('Invenzioni inutili', 'Un ventilatore per la zuppa'),
  ('Invenzioni inutili', 'Un divano sottomarino'), ('Invenzioni inutili', 'Una sveglia che tira schiaffi'), ('Invenzioni inutili', 'Una lavatrice che restituisce i calzini'),
  ('Sport e mestieri impossibili', 'Un tuffo in un piatto di pasta'), ('Sport e mestieri impossibili', 'Una gara di lumache'), ('Sport e mestieri impossibili', 'Un portiere con dieci mani'),
  ('Sport e mestieri impossibili', 'Un pugile contro un cuscino'), ('Sport e mestieri impossibili', 'Un pompiere che spegne una candelina'), ('Sport e mestieri impossibili', 'Un surfista sul water'),
  ('Sport e mestieri impossibili', 'Un arbitro inseguito da un toro'), ('Sport e mestieri impossibili', 'Una ballerina con gli scarponi da sci'), ('Sport e mestieri impossibili', 'Un domatore di gattini'),
  ('Sport e mestieri impossibili', 'Un tennista con la padella'), ('Sport e mestieri impossibili', 'Un calciatore che segna di naso'), ('Sport e mestieri impossibili', 'Un postino su uno struzzo'),
  ('Sport e mestieri impossibili', 'Un chirurgo che opera un orsacchiotto'), ('Sport e mestieri impossibili', 'Una partita a scacchi tra galline'), ('Sport e mestieri impossibili', 'Un sub nella vasca dei pesci rossi'),
  ('Sport e mestieri impossibili', 'Un sollevatore di nonne'), ('Sport e mestieri impossibili', 'Un equilibrista sopra i coccodrilli'), ('Sport e mestieri impossibili', 'Un detective che cerca i suoi occhiali'),
  ('Sport e mestieri impossibili', 'Un meccanico che ripara una nuvola'), ('Sport e mestieri impossibili', 'Una gara di corsa tra alberi')
  on conflict (testo) do nothing;

alter table capodanno.config enable row level security;
alter table capodanno.avatar enable row level security;
alter table capodanno.giocatore enable row level security;
alter table capodanno.tavolo enable row level security;
alter table capodanno.errori enable row level security;

-- ---------------------------------------------------------------- attrezzi

create or replace function capodanno.adesso() returns bigint language sql volatile set search_path = '' as
$$ select (extract(epoch from clock_timestamp()) * 1000)::bigint $$;

create or replace function capodanno.dur(p text) returns bigint language sql volatile set search_path = '' as
$$ select (durate ->> p)::bigint from capodanno.config where id = 1 $$;

create or replace function capodanno.errore(p_codice text, p_messaggio text) returns jsonb language sql immutable set search_path = '' as
$$ select jsonb_build_object('ok', false, 'errore', p_codice, 'messaggio', p_messaggio) $$;

-- Rete di sicurezza: l'errore imprevisto si annota e al telefono arriva una risposta normale.
create or replace function capodanno.guasto(p_dove text, p_cosa text) returns jsonb language plpgsql volatile set search_path = '' as $$
begin
  if (select count(*) from capodanno.errori) < 1000 then
    insert into capodanno.errori (dove, cosa) values (p_dove, left(p_cosa, 2000));
  end if;
  return capodanno.errore('dati', 'Qualcosa è andato storto, riprova');
end $$;

create or replace function capodanno.in_uuid(p text) returns uuid language sql immutable set search_path = '' as
$$ select case when p ~ '^[0-9a-fA-F]{8}(-[0-9a-fA-F]{4}){3}-[0-9a-fA-F]{12}$' then p::uuid end $$;

create or replace function capodanno.in_intero(p text) returns int language sql immutable set search_path = '' as
$$ select case when p ~ '^-?[0-9]{1,9}(\.0{1,9})?$' then p::numeric::int end $$;

create or replace function capodanno.lista(p jsonb) returns text[] language sql immutable set search_path = '' as
$$ select coalesce((select array_agg(e.v order by e.o)
     from jsonb_array_elements_text(case when jsonb_typeof(p) = 'array' then p else '[]'::jsonb end) with ordinality e(v, o)), '{}') $$;

create or replace function capodanno.festa_ok(p text) returns boolean language sql volatile set search_path = '' as
$$ select coalesce((select upper(btrim(p)) = upper(codice) from capodanno.config where id = 1), false) $$;

create or replace function capodanno.chi(p_token text) returns uuid language sql volatile set search_path = '' as
$$ select id from capodanno.giocatore where token = capodanno.in_uuid(p_token) and dentro $$;

create or replace function capodanno.foto_ok(p text) returns boolean language sql immutable set search_path = '' as
$$ select coalesce(length(p) <= 200000 and starts_with(p, 'data:image/jpeg;base64,') and substr(p, 24) ~ '^[A-Za-z0-9+/]+={0,2}$', false) $$;

-- Nome ripulito, o null se non va bene. Via caratteri di controllo, invisibili e che invertono il testo.
create or replace function capodanno.nick_pulito(p text) returns text language plpgsql immutable set search_path = '' as $$
declare x text;
begin
  if p is null or length(p) > 200 then return null; end if;
  x := regexp_replace(normalize(p, NFC), '[\s\u00A0\u1680\u2000-\u200A\u2028\u2029\u202F\u205F\u3000]+', ' ', 'g');
  x := btrim(regexp_replace(x, '[\u0001-\u001F\u007F-\u009F\u00AD\u200B\u200E\u200F\u202A-\u202E\u2060-\u206F\uFEFF]', '', 'g'));
  if char_length(x) not between 1 and 16 then return null; end if;
  if regexp_replace(x, '[\s\u200C\u200D\u115F\u1160\u3164\uFE00-\uFE0F]', '', 'g') = '' then return null; end if;
  return x;
end $$;

-- Un altro telefono sta usando questo avatar? (un token mai usato vale solo 3 s: la risposta di `entra` puo' essersi persa)
create or replace function capodanno.occupato(g capodanno.giocatore, p_adesso bigint, p_attivo bigint) returns boolean
language sql immutable set search_path = '' as
$$ select g.dentro and g.token is not null and g.visto > p_adesso - p_attivo and (g.token_usato or g.entrato > p_adesso - 3000) $$;

-- ---------------------------------------------------------------- stato: lock e salvataggio

create or replace function capodanno.apri() returns capodanno.tavolo language plpgsql volatile set search_path = '' as $$
declare s capodanno.tavolo;
begin
  select * into strict s from capodanno.tavolo where id = 1 for update;
  return s;
end $$;

-- Scrive lo stato; `ver` sale se e' cambiato qualcosa di visibile (o se il chiamante l'ha gia' alzata per i giocatori).
create or replace function capodanno.salva(s capodanno.tavolo) returns capodanno.tavolo language plpgsql volatile set search_path = '' as $$
declare v capodanno.tavolo;
begin
  select * into strict v from capodanno.tavolo where id = 1;
  if s.ver <= v.ver then
    s.ver := v.ver;
    if (s.fase, s.fase_inizio, s.fase_fine, s.pausa, s.bloccata, s.perde, s.secondi_turno, s.partita, s.scelte)
       is distinct from (v.fase, v.fase_inizio, v.fase_fine, v.pausa, v.bloccata, v.perde, v.secondi_turno, v.partita, v.scelte) then
      s.ver := v.ver + 1;
    end if;
  end if;
  if s is distinct from v then
    update capodanno.tavolo set ver = s.ver, fase = s.fase, fase_inizio = s.fase_inizio, fase_fine = s.fase_fine,
      scadenza = s.scadenza, pausa = s.pausa, pausa_da = s.pausa_da, bloccata = s.bloccata, perde = s.perde,
      secondi_turno = s.secondi_turno, n = s.n, partita = s.partita, scelte = s.scelte where id = 1;
  end if;
  return s;
end $$;

-- ---------------------------------------------------------------- fasi

create or replace function capodanno.fase(s capodanno.tavolo, p_fase text, p_inizio bigint, p_durata bigint) returns capodanno.tavolo
language plpgsql volatile set search_path = '' as $$
begin
  s.fase := p_fase; s.fase_inizio := p_inizio;
  s.fase_fine := p_inizio + p_durata; s.scadenza := s.fase_fine;
  s.scelte := '{}';
  if s.pausa then s.pausa_da := p_inizio; end if;
  if s.partita is not null and p_fase <> 'esito' then s.partita := s.partita || '{"esito":null}'; end if;
  return s;
end $$;

create or replace function capodanno.in_lobby(s capodanno.tavolo, p_inizio bigint) returns capodanno.tavolo
language plpgsql volatile set search_path = '' as $$
begin
  s.fase := 'lobby'; s.fase_inizio := p_inizio; s.fase_fine := null; s.scadenza := null;
  s.pausa := false; s.pausa_da := null; s.partita := null; s.scelte := '{}';
  delete from capodanno.avatar where cancellato;
  return s;
end $$;

-- Scadenza del turno: subito se tutti quelli in linea hanno scelto, altrimenti a fine tempo (piu' la tolleranza di rete).
create or replace function capodanno.ricalcola(s capodanno.tavolo, p_adesso bigint) returns capodanno.tavolo
language plpgsql volatile set search_path = '' as $$
declare v_attivi int; v_mancano int; v_scelte int;
begin
  if s.fase not in ('scelta', 'sfida', 'sfida_voto') then return s; end if;
  select count(*), count(*) filter (where g.online and (not s.scelte ? c.id or (s.partita ->> 'gioco' = 'mestolo' and (s.scelte #>> array[c.id, 'v'])::int = 1))), count(*) filter (where s.scelte ? c.id)
    into v_attivi, v_mancano, v_scelte
    from unnest(capodanno.lista(s.partita -> 'cerchio')) c(id)
    left join capodanno.giocatore g on g.id = c.id::uuid
    where not coalesce(s.partita #> '{_,fuori}' ? c.id, false);
  if v_attivi <= 1 or (v_mancano = 0 and v_scelte > 0) then
    s.scadenza := p_adesso;
  elsif s.fase = 'scelta' then  -- una sfida tiene la scadenza che ha gia'
    s.scadenza := s.fase_fine + case when v_mancano > 0 then capodanno.dur('tolleranza') else 0 end;
  end if;
  return s;
end $$;

create or replace function capodanno.duello(s capodanno.tavolo, p_inizio bigint, p_giro int) returns capodanno.tavolo
language plpgsql volatile set search_path = '' as $$
begin
  s.partita := s.partita || jsonb_build_object(
    'duello', jsonb_build_object('a', s.partita #> '{cerchio,0}', 'b', s.partita #> '{cerchio,1}', 'giro', p_giro,
      'segnale_at', null, 'spari', '{}'::jsonb, 'anticipo', null, 'vincitore', null, 'perdente', null, 'per_caso', false),
    'scudi_rotti', false,
    '_', (s.partita -> '_') || jsonb_build_object('segnale', null, 'spari', '{}'::jsonb, 'primo_colpo', null, 'inizio', p_inizio));
  return capodanno.fase(s, 'duello_passi', p_inizio, capodanno.dur('passi'));
end $$;

-- Toglie dei giocatori dal cerchio e li mette in coda agli eliminati.
create or replace function capodanno.togli(p jsonb, p_ids text[]) returns jsonb
language plpgsql immutable set search_path = '' as $$
declare v text; c text[] := capodanno.lista(p -> 'cerchio'); via text[] := '{}';
begin
  foreach v in array c loop
    if v = any (p_ids) then
      via := via || v;
      p := jsonb_set(p, array['stato', v, 'vivo'], 'false');
    end if;
  end loop;
  if cardinality(via) = 0 then return p; end if;
  p := jsonb_set(p, '{cerchio}', to_jsonb(array(select x.v from unnest(c) with ordinality x(v, o) where x.v <> all (via) order by x.o)));
  if jsonb_array_length(p #> '{_,eliminati}') = 0 then p := jsonb_set(p, '{_,primi}', to_jsonb(via)); end if;
  return jsonb_set(p, '{_,eliminati}', (p #> '{_,eliminati}') || to_jsonb(via));
end $$;

create or replace function capodanno.vince(s capodanno.tavolo, p_id text, p_inizio bigint) returns capodanno.tavolo
language plpgsql volatile set search_path = '' as $$
declare v_perdenti text[]; v_tolti text[];
begin
  v_perdenti := capodanno.lista(s.partita #> case when s.perde = 'primo' and s.partita ->> 'gioco' = '007' then '{_,primi}'::text[] else '{_,eliminati}' end);
  with t as (update capodanno.giocatore set cuori = cuori - 1 where id = any (v_perdenti::uuid[]) and cuori > 0 returning id)
    select coalesce(array_agg(id::text), '{}') into v_tolti from t;
  s.partita := s.partita || jsonb_build_object('vincitore', p_id, 'perdenti', to_jsonb(v_perdenti),
    '_', (s.partita -> '_') || jsonb_build_object('tolti', to_jsonb(v_tolti)));
  return capodanno.fase(s, 'vincitore', p_inizio, capodanno.dur('vincitore'));
end $$;

-- Dopo raduno o esito: vincitore, duello o un altro turno.
create or replace function capodanno.prossimo(s capodanno.tavolo, p_inizio bigint) returns capodanno.tavolo
language plpgsql volatile set search_path = '' as $$
declare v_vivi int; v text;
begin
  s.partita := capodanno.togli(s.partita, capodanno.lista(s.partita #> '{_,fuori}'));
  s.partita := jsonb_set(s.partita, '{_,fuori}', '[]');
  v_vivi := jsonb_array_length(s.partita -> 'cerchio');
  if v_vivi = 0 then return capodanno.in_lobby(s, p_inizio); end if;
  if v_vivi = 1 then return capodanno.vince(s, s.partita #>> '{cerchio,0}', p_inizio); end if;
  if v_vivi = 2 then return capodanno.duello(s, p_inizio, 1); end if;
  s.partita := s.partita || jsonb_build_object('turno', (s.partita ->> 'turno')::int + 1,
    'scudi_rotti', (s.partita #>> '{_,senza_morti}')::int >= 5);
  s := capodanno.fase(s, 'scelta', p_inizio, s.secondi_turno * capodanno.dur('secondo'));
  return capodanno.ricalcola(s, p_inizio);
end $$;

-- Risolve un turno: tutto simultaneo.
create or replace function capodanno.risolvi(s capodanno.tavolo, p_inizio bigint) returns capodanno.tavolo
language plpgsql volatile set search_path = '' as $$
declare
  p jsonb := s.partita; st jsonb := p -> 'stato'; sonno jsonb := p #> '{_,sonno}';
  c text[] := capodanno.lista(p -> 'cerchio'); n int := cardinality(c);
  fuori text[] := capodanno.lista(p #> '{_,fuori}');
  rotti boolean := (p ->> 'scudi_rotti')::boolean;
  azioni jsonb := '{}'; tiri jsonb := '{}'; morti jsonb := '[]';
  colpiti text[] := '{}'; via text[] := '{}'; tutti text[];
  nullo boolean := false; v text; b text; az text; col int; k int; u text;
begin
  for i in 1..n loop
    v := c[i]; az := s.scelte -> v ->> 'azione'; b := null; col := (st -> v ->> 'colpi')::int;
    if az = 'spara' and col < 1 then az := null; end if;
    if az = 'ricarica' then col := least(6, col + 1);
    elsif az = 'spara' then
      col := col - 1;
      b := case when s.scelte -> v ->> 'lato' = 'dx' then c[i % n + 1] else c[(i - 2 + n) % n + 1] end;
      tiri := jsonb_set(tiri, array[b], coalesce(tiri -> b, '[]') || to_jsonb(v));
    end if;
    -- se gli altri sono usciti il turno si e' chiuso da solo: a chi resta non si conta come sonno
    k := case when az is not null then 0 else coalesce((sonno ->> v)::int, 0) + case when n - cardinality(fuori) > 1 then 1 else 0 end end;
    sonno := sonno || jsonb_build_object(v, k);
    if v = any (fuori) or k >= 3 then via := via || v; end if;
    azioni := azioni || jsonb_build_object(v, jsonb_build_object('azione', az, 'bersaglio', b));
    st := jsonb_set(st, array[v], (st -> v) || jsonb_build_object('colpi', col, 'scelto', false,
      'scudi', case when az = 'scudo' then coalesce((st -> v ->> 'scudi')::int, 0) + 1 else 0 end));
  end loop;

  if cardinality(via) = n then return capodanno.in_lobby(s, p_inizio); end if;  -- non resta nessuno: annullata

  -- due che si sparano a vicenda: i proiettili si scontrano e si annullano
  foreach v in array c loop
    b := azioni -> v ->> 'bersaglio';
    if azioni -> b ->> 'bersaglio' = v then tiri := jsonb_set(tiri, array[b], (tiri -> b) - v); end if;
  end loop;
  foreach v in array c loop
    if jsonb_array_length(coalesce(tiri -> v, '[]')) > 0 and (rotti or (azioni -> v ->> 'azione') is distinct from 'scudo') then colpiti := colpiti || v; end if;
  end loop;
  tutti := array(select distinct x from unnest(colpiti || via) x);
  if cardinality(tutti) = n then
    nullo := true; tutti := '{}';
    foreach v in array c loop st := jsonb_set(st, array[v, 'colpi'], '0'); end loop;
  else
    foreach v in array c loop
      continue when v <> all (tutti);
      if v = any (colpiti) then
        morti := morti || jsonb_build_array(jsonb_build_object('id', v, 'uccisori', tiri -> v, 'causa', 'sparo'));
        foreach u in array capodanno.lista(tiri -> v) loop
          st := jsonb_set(st, array[u, 'kill'], to_jsonb((st -> u ->> 'kill')::int + 1));
        end loop;
      else
        morti := morti || jsonb_build_array(jsonb_build_object('id', v, 'uccisori', '[]'::jsonb,
          'causa', case when v = any (fuori) then 'host' else 'sonno' end));
      end if;
    end loop;
  end if;

  p := p || jsonb_build_object('stato', st,
    'esito', jsonb_build_object('azioni', azioni, 'morti', morti, 'nullo', nullo, 'cerchio_prima', to_jsonb(c)),
    '_', (p -> '_') || jsonb_build_object('sonno', sonno, 'senza_morti',
      case when cardinality(tutti) = 0 then (p #>> '{_,senza_morti}')::int + 1 else 0 end));
  s.partita := capodanno.togli(p, tutti);
  return capodanno.fase(s, 'esito', p_inizio, capodanno.dur(case when cardinality(tutti) > 0 then 'esito_morti' else 'esito' end));
end $$;

-- Chiude il duello: p_vince null = si guardano gli spari ricevuti.
create or replace function capodanno.decidi(s capodanno.tavolo, p_vince text, p_caso boolean, p_inizio bigint) returns capodanno.tavolo
language plpgsql volatile set search_path = '' as $$
declare
  d jsonb := s.partita -> 'duello'; x jsonb := s.partita -> '_';
  a text := d ->> 'a'; b text := d ->> 'b';
  v_segnale bigint := (x ->> 'segnale')::bigint; v_primo text; v_t bigint; v_anticipo text; v_perde text;
begin
  if p_vince is null then
    -- il tempo minore; a parita' chi e' arrivato prima
    select e.key, e.value::bigint into v_primo, v_t from jsonb_each_text(x -> 'spari') e
      order by e.value::bigint, (e.key = x ->> 'primo_colpo') desc limit 1;
    if v_segnale is null or v_t < v_segnale then
      v_anticipo := v_primo; p_vince := case when v_primo = a then b else a end;
    else
      p_vince := v_primo;
      s.partita := jsonb_set(s.partita, array['stato', p_vince, 'kill'], to_jsonb((s.partita #>> array['stato', p_vince, 'kill'])::int + 1));
    end if;
  end if;
  v_perde := case when p_vince = a then b else a end;
  s.partita := capodanno.togli(s.partita, array[v_perde]);
  s.partita := s.partita || jsonb_build_object('duello', d || jsonb_build_object('segnale_at', v_segnale, 'spari', x -> 'spari',
    'anticipo', v_anticipo, 'vincitore', p_vince, 'perdente', v_perde, 'per_caso', p_caso));
  return capodanno.fase(s, 'duello_esito', p_inizio, capodanno.dur('duello_esito'));
end $$;

-- ---------------------------------------------------------------- tiro alla fune
-- partita.squadre = {"a":[id],"b":[id]}; partita.fune = {manche, vinte:{a,b}, brano, seme, pos, tiri:{id:[punti,scivoli]}, vince}
-- _.tiri = {id:{p punti, t tocchi, s scivoli}} della manche; _.somma = {id: punti di tutta la partita}. pos: +1 = vince a, -1 = vince b.
-- La posizione e' una funzione dei totali di ciascuno (media della squadra), quindi messaggi doppi o in ritardo non fanno danni.

create or replace function capodanno.fune_pos(s capodanno.tavolo, p_adesso bigint) returns numeric language plpgsql volatile set search_path = '' as $$
declare a numeric; b numeric; v_min int; v_soglia numeric; v_t bigint := p_adesso - s.fase_inizio; v_giro bigint := capodanno.dur('fune_giro'); v_max bigint := capodanno.dur('fune_max'); r numeric;
begin
  -- chi e' scollegato o non ha mai toccato non pesa sulla media dei suoi
  select avg((s.partita #>> array['_', 'tiri', x.id, 'p'])::numeric) filter (where s.partita #> '{squadre,a}' ? x.id),
         avg((s.partita #>> array['_', 'tiri', x.id, 'p'])::numeric) filter (where s.partita #> '{squadre,b}' ? x.id)
    into a, b
    from jsonb_object_keys(s.partita #> '{_,tiri}') x(id) join capodanno.giocatore g on g.id = x.id::uuid
    where g.online and s.partita -> 'cerchio' ? x.id and (s.partita #>> array['_', 'tiri', x.id, 't'])::int > 0;
  v_min := greatest(1, least(jsonb_array_length(s.partita #> '{squadre,a}'), jsonb_array_length(s.partita #> '{squadre,b}')));
  v_soglia := greatest(1.9, 5.5 / sqrt(v_min::numeric));
  -- dopo diciotto secondi la soglia si stringe: prima o poi qualcuno finisce in pentola
  if v_t > v_giro then v_soglia := v_soglia * greatest(0.05, 1 - 0.95 * (v_t - v_giro)::numeric / greatest(1, v_max - v_giro)); end if;
  r := (coalesce(a, 0) - coalesce(b, 0)) / v_soglia;
  r := sign(r) * power(least(1, abs(r)), 0.65);  -- curva: anche un piccolo vantaggio si vede bene sulla fune
  if v_t < capodanno.dur('fune_min') then return round(greatest(-0.9, least(0.9, r)), 3); end if;
  return round(greatest(-1, least(1, r)), 3);
end $$;

-- Conto alla rovescia di una manche, con una melodia a caso fra quelle non ancora suonate.
create or replace function capodanno.fune_via(s capodanno.tavolo, p_inizio bigint, p_manche int) returns capodanno.tavolo
language plpgsql volatile set search_path = '' as $$
declare v_fatti int[]; v_brano int;
begin
  select brani into v_fatti from capodanno.config where id = 1;
  if (select count(*) from generate_series(0, 9) x where x <> all (v_fatti)) = 0 then v_fatti := v_fatti[array_length(v_fatti, 1):]; end if;
  select x into v_brano from generate_series(0, 9) x where x <> all (v_fatti) order by random() limit 1;
  update capodanno.config set brani = v_fatti || v_brano where id = 1;
  s.partita := s.partita || jsonb_build_object(
    'fune', (s.partita -> 'fune') || jsonb_build_object('manche', p_manche, 'brano', v_brano, 'seme', floor(random() * 1000000000)::int, 'pos', 0, 'tiri', '{}'::jsonb, 'vince', null),
    '_', (s.partita -> '_') || jsonb_build_object('tiri', '{}'::jsonb, 'mostrato', 0));
  return capodanno.fase(s, 'fune_via', p_inizio, capodanno.dur('fune_via'));
end $$;

-- Partita finita: la squadra p_lato vince, il premio va al suo giocatore piu' preciso.
create or replace function capodanno.fune_fine(s capodanno.tavolo, p_lato text, p_inizio bigint) returns capodanno.tavolo
language plpgsql volatile set search_path = '' as $$
declare v_mvp text;
begin
  select x.id into v_mvp from jsonb_array_elements_text(s.partita -> 'squadre' -> p_lato) x(id) join capodanno.giocatore g on g.id = x.id::uuid
    where s.partita -> 'cerchio' ? x.id order by g.online desc, coalesce((s.partita #>> array['_', 'somma', x.id])::numeric, 0) desc, random() limit 1;
  if v_mvp is null then return capodanno.in_lobby(s, p_inizio); end if;
  s.partita := capodanno.togli(s.partita, capodanno.lista(s.partita -> 'squadre' -> case when p_lato = 'a' then 'b' else 'a' end));
  s.partita := jsonb_set(s.partita, '{fune,vince}', to_jsonb(p_lato));
  return capodanno.vince(s, v_mvp, p_inizio);
end $$;

-- Una manche e' decisa.
create or replace function capodanno.fune_manche(s capodanno.tavolo, p_pos numeric, p_inizio bigint) returns capodanno.tavolo
language plpgsql volatile set search_path = '' as $$
declare v_lato text; v_somma jsonb := s.partita #> '{_,somma}'; k text; t jsonb;
begin
  if not exists (select 1 from jsonb_each(s.partita #> '{_,tiri}') e where (e.value ->> 't')::int > 0) then
    return capodanno.in_lobby(s, p_inizio);  -- non ha tirato nessuno: annullata
  end if;
  v_lato := case when p_pos > 0 then 'a' when p_pos < 0 then 'b' when random() < 0.5 then 'a' else 'b' end;
  for k, t in select * from jsonb_each(s.partita #> '{_,tiri}') loop
    v_somma := v_somma || jsonb_build_object(k, coalesce((v_somma ->> k)::numeric, 0) + (t ->> 'p')::numeric);
  end loop;
  s.partita := jsonb_set(s.partita, '{_,somma}', v_somma);
  s.partita := jsonb_set(s.partita, '{fune}', (s.partita -> 'fune') || jsonb_build_object('pos', case v_lato when 'a' then 1 else -1 end, 'vince', v_lato,
    'vinte', jsonb_set(s.partita #> '{fune,vinte}', array[v_lato], to_jsonb((s.partita #>> array['fune', 'vinte', v_lato])::int + 1))));
  return capodanno.fase(s, 'fune_esito', p_inizio, capodanno.dur('fune_esito'));
end $$;

-- ---------------------------------------------------------------- sfide: bandiere, frecce, mestolo, ritmo
-- Quattro giochi con lo stesso motore: sfida_via (si annuncia) -> sfida (si gioca) -> sfida_esito -> un altro giro, finche' resta uno solo.
-- partita.sfida = {giro, dati, esito, ritmo}; il gioco e' partita.gioco.
--   bandiere  dati {colori 2..4}; segreto {at, mosse:[{t, f, piena}]}: finte e poi la bandierina vera, alzata a `at`
--   frecce    dati {da, frecce:[0 su 1 destra 2 giu 3 sinistra]}: giusta e' la direzione che manca
--   mestolo   dati {}; segreto {at}: quando cade
--   ritmo     dati {passo, note:[[passo, suono 0|1]], ascolta, ripeti, finale}; il voto lo da' il telefono (0..10000). Non si esce: dopo cinque giri vince la media migliore, ogni giro pesa il suo numero
-- scelte = {id:{v,t}}, t in ms dall'inizio della fase misurati dal telefono (ritmo: t = tocchi). Mestolo: v 1 testa fuori, 0 nascosto a t.
-- _.segreto e' la risposta: la vedono solo la TV e il server.

create or replace function capodanno.sfida_via(s capodanno.tavolo, p_inizio bigint) returns capodanno.tavolo
language plpgsql volatile set search_path = '' as $$
declare v_vivi int; v_giro int := coalesce((s.partita #>> '{sfida,giro}')::int, 0) + 1; v_ritmo jsonb := s.partita #> '{sfida,ritmo}'; v_suono int; v_ultimo int;
begin
  if s.partita ->> 'gioco' = 'ritmo' then
    if jsonb_typeof(v_ritmo) is distinct from 'array' then
      v_ritmo := '[[0,0]]';
      for i in 1..3 loop v_ritmo := v_ritmo || jsonb_build_array(jsonb_build_array((v_ritmo #>> '{-1,0}')::int + 1 + floor(random() * 2)::int, (random() < 0.4)::int)); end loop;
    else  -- un colpo lo sceglie il migliore, uno il caso
      v_suono := (s.scelte #>> array[s.partita #>> '{sfida,esito,migliore}', 'v'])::int;
      foreach v_ultimo in array array[coalesce(v_suono, (random() < 0.5)::int), (random() < 0.4)::int] loop
        v_ritmo := v_ritmo || jsonb_build_array(jsonb_build_array((v_ritmo #>> '{-1,0}')::int + 1 + floor(random() * 2)::int, v_ultimo));
      end loop;
    end if;
  end if;
  s.partita := capodanno.togli(s.partita, capodanno.lista(s.partita #> '{_,fuori}'));
  s.partita := jsonb_set(s.partita, '{_,fuori}', '[]');
  v_vivi := jsonb_array_length(s.partita -> 'cerchio');
  if v_vivi = 0 or (s.partita #>> '{_,vuote}')::int >= 3 then return capodanno.in_lobby(s, p_inizio); end if;  -- non gioca piu' nessuno: annullata
  if v_vivi = 1 then return capodanno.vince(s, s.partita #>> '{cerchio,0}', p_inizio); end if;
  s.partita := s.partita || jsonb_build_object('sfida', jsonb_build_object('giro', v_giro, 'dati', null, 'esito', null, 'ritmo', v_ritmo),
    '_', (s.partita -> '_') || jsonb_build_object('segreto', null));
  if s.partita ->> 'gioco' in ('quiz', 'disegno') and v_giro > 1 then return capodanno.sfida_parte(s, p_inizio); end if;
  return capodanno.fase(s, 'sfida_via', p_inizio, capodanno.dur(case when s.partita ->> 'gioco' in ('corsa', 'disegno') then 'corsa_via' when v_giro = 1 then 'sfida_via' else 'sfida_ancora' end));
end $$;

create or replace function capodanno.sfida_parte(s capodanno.tavolo, p_inizio bigint) returns capodanno.tavolo
language plpgsql volatile set search_path = '' as $$
declare v_gioco text := s.partita ->> 'gioco'; v_giro int := (s.partita #>> '{sfida,giro}')::int; v_u numeric := capodanno.dur('secondo') / 1000.0;  -- v_u < 1 solo nelle prove veloci
  d jsonb := '{}'; x jsonb := '{}'; g int; h int; k int; v_t numeric; v_max bigint; v_tempo numeric;
begin
  if v_gioco = 'quiz' then return capodanno.quiz_domanda(s, p_inizio); end if;
  if v_gioco = 'disegno' then return capodanno.disegno_tema(s, p_inizio); end if;
  if v_gioco = 'corsa' then
    s.partita := jsonb_set(jsonb_set(s.partita, '{sfida,dati}', jsonb_build_object('seme', floor(random() * 1000000000)::int, 'lunga', capodanno.dur('corsa_lunga'), 'da', capodanno.dur('corsa_da'))),
      '{_}', (s.partita -> '_') || '{"segreto":{},"gare":{},"mostrato":0}'::jsonb) || '{"corsa":{"gare":{},"tempi":{},"ordine":null}}'::jsonb;
    s := capodanno.fase(s, 'sfida', p_inizio, capodanno.dur('corsa_da') + capodanno.dur('corsa_max'));
    return s;
  end if;
  v_tempo := greatest(0.45, 1 - 0.07 * (v_giro - 1));  -- ogni giro un po' meno tempo
  if v_gioco = 'bandiere' then
    k := least(4, 2 + (v_giro - 1) / 2); g := floor(random() * k)::int;
    d := jsonb_build_object('colori', k); x := '[]'; v_t := 1600 + random() * 900; h := g;
    for i in 1..case when v_giro = 1 then 0 else floor(random() * least(4, v_giro + 1))::int end loop
      h := (h + 1 + floor(random() * (k - 1))::int) % k;
      if h <> g or k > 2 then
        if h = g then h := (h + 1) % k; end if;
        x := x || jsonb_build_object('t', round(v_t), 'f', h, 'piena', false); v_t := v_t + 700 + random() * 500;
      end if;
    end loop;
    x := x || jsonb_build_object('t', round(v_t), 'f', g, 'piena', true);
    x := jsonb_build_object('giusto', g, 'at', round(v_t * v_u), 'mosse', x);
    v_max := (9000 * v_u)::bigint;
    s := capodanno.fase(s, 'sfida', p_inizio, v_max);
    s.scadenza := p_inizio + ((v_t + 2600 * v_tempo) * v_u)::bigint + capodanno.dur('tolleranza');
  elsif v_gioco = 'frecce' then
    g := floor(random() * 4)::int; x := jsonb_build_object('giusto', g);
    d := jsonb_build_object('da', capodanno.dur('sfida_da'), 'frecce', (select jsonb_agg(q.f order by random()) from (
      select f from generate_series(0, 3) f where f <> g
      union all select (g + 1 + floor(random() * 3)::int) % 4 from generate_series(1, least(11, v_giro * 2 - 2))) q));
    s := capodanno.fase(s, 'sfida', p_inizio, capodanno.dur('sfida_da') + (4500 * v_tempo * v_u)::bigint);
    s.scadenza := s.fase_fine + capodanno.dur('tolleranza');
  elsif v_gioco = 'mestolo' then
    v_t := (4200 + random() * greatest(2500, 6300 - 300 * v_giro)) * v_u; x := jsonb_build_object('at', round(v_t));
    s := capodanno.fase(s, 'sfida', p_inizio, (10800 * v_u)::bigint);  -- il massimo possibile: quella vera direbbe ai telefoni quando cade
    s.scadenza := p_inizio + v_t::bigint + capodanno.dur('tolleranza');
  else
    k := (s.partita #>> '{sfida,ritmo,-1,0}')::int;
    v_t := (1300 + (k + 1) * 290 + 1900) * v_u;  -- fine dell'ascolto piu' il conto alla rovescia
    d := jsonb_build_object('passo', round(290 * v_u), 'note', s.partita #> '{sfida,ritmo}', 'ascolta', round(1300 * v_u), 'ripeti', round(v_t), 'finale', v_giro >= 5);
    s := capodanno.fase(s, 'sfida', p_inizio, (v_t + (k * 290 + 1100) * v_u)::bigint);
    s.scadenza := s.fase_fine + capodanno.dur('tolleranza') + (500 * v_u)::bigint;
  end if;
  s.partita := jsonb_set(jsonb_set(s.partita, '{sfida,dati}', d), '{_,segreto}', x);
  return s;
end $$;

-- Esce chi sbaglia; se non sbaglia nessuno, il piu' lento (mestolo: il primo che si nasconde, sempre). Se sbagliano tutti non esce nessuno.
create or replace function capodanno.sfida_risolvi(s capodanno.tavolo, p_inizio bigint) returns capodanno.tavolo
language plpgsql volatile set search_path = '' as $$
declare v_gioco text := s.partita ->> 'gioco'; x jsonb := s.partita #> '{_,segreto}'; g int := (x ->> 'giusto')::int; v_at numeric := (x ->> 'at')::numeric; v_scelte jsonb := s.scelte; v_vuota boolean;
  c text[]; n int; v_fuori text[] := '{}'; v_motivi jsonb := '{}'; v_primo text; v_migliore text; v_finale boolean := coalesce((s.partita #>> '{sfida,dati,finale}')::boolean, false);
  v_giro int := (s.partita #>> '{sfida,giro}')::int; v_punti jsonb; v_medie jsonb;
begin
  s.partita := capodanno.togli(s.partita, capodanno.lista(s.partita #> '{_,fuori}'));
  s.partita := jsonb_set(s.partita, '{_,fuori}', '[]');
  c := capodanno.lista(s.partita -> 'cerchio'); n := cardinality(c);
  if n < 2 then return capodanno.sfida_via(s, p_inizio); end if;
  if v_gioco = 'quiz' then return capodanno.quiz_esito(s, p_inizio); end if;
  if v_gioco = 'corsa' then return capodanno.corsa_podio(s, p_inizio); end if;
  if v_gioco = 'disegno' then return capodanno.disegno_voto(s, p_inizio); end if;
  select not exists (select 1 from unnest(c) q where v_scelte ? q) into v_vuota;
  if v_gioco = 'ritmo' then
    -- media pesata: il giro 5 conta cinque volte il primo; un giro saltato vale zero
    select coalesce(jsonb_object_agg(q, coalesce((s.partita #>> array['_', 'punti', q])::int, 0) + v_giro * coalesce((v_scelte #>> array[q, 'v'])::int, 0)), '{}') into v_punti
      from unnest(c) q where v_scelte ? q or coalesce(s.partita #> '{_,punti}' ? q, false);
    select coalesce(jsonb_object_agg(key, round(value::int / (v_giro * (v_giro + 1) / 2.0))), '{}') into v_medie from jsonb_each_text(v_punti);
    s.partita := jsonb_set(s.partita, '{_,punti}', v_punti);
    if v_finale then
      select key into v_migliore from jsonb_each_text(v_punti) order by value::int desc, (v_scelte #>> array[key, 'v'])::int desc nulls last, random() limit 1;
    else
      select q into v_migliore from unnest(c) q where v_scelte ? q order by (v_scelte #>> array[q, 'v'])::int desc, random() limit 1;
    end if;
  else
    if v_gioco = 'mestolo' then
      -- il primo che si e' nascosto, se non e' l'unico scampato
      select case when count(*) > 1 then (array_agg(q order by (v_scelte #>> array[q, 't'])::numeric, random()))[1] end into v_primo from unnest(c) q
        where (v_scelte #>> array[q, 'v'])::int = 0 and (v_scelte #>> array[q, 't'])::numeric < v_at;
    end if;
    select coalesce(array_agg(id), '{}'), coalesce(jsonb_object_agg(id, motivo), '{}') into v_fuori, v_motivi from (
      select q as id, case when not v_scelte ? q then 'niente'
          when v_gioco = 'mestolo' then case when (v_scelte #>> array[q, 'v'])::int = 1 or (v_scelte #>> array[q, 't'])::numeric >= v_at then 'colpito' when q = v_primo then 'primo' end
          when v_gioco = 'bandiere' and (v_scelte #>> array[q, 't'])::numeric < v_at then 'presto'
          when (v_scelte #>> array[q, 'v'])::int <> g then 'sbaglio' end as motivo
        from unnest(c) q) m where motivo is not null;
    if cardinality(v_fuori) = n then v_fuori := '{}';
    elsif cardinality(v_fuori) = 0 then
      select array[q], jsonb_build_object(q, 'lento') into v_fuori, v_motivi from unnest(c) q order by (v_scelte #>> array[q, 't'])::numeric desc, random() limit 1;
    end if;
    s.partita := capodanno.togli(s.partita, v_fuori);
  end if;
  s.partita := jsonb_set(s.partita, '{sfida,esito}', jsonb_build_object('fuori', to_jsonb(v_fuori), 'motivi', v_motivi, 'segreto', x, 'scelte', v_scelte, 'prima', to_jsonb(c), 'migliore', v_migliore, 'medie', v_medie));
  s.partita := jsonb_set(s.partita, '{_,vuote}', to_jsonb(case when v_vuota then coalesce((s.partita #>> '{_,vuote}')::int, 0) + 1 else 0 end));
  return capodanno.fase(s, 'sfida_esito', p_inizio, capodanno.dur(case when v_gioco = 'ritmo' then 'ritmo_esito' else 'sfida_esito' end));
end $$;

-- Dopo l'esito: un altro giro, o il vincitore del ritmo.
create or replace function capodanno.sfida_dopo(s capodanno.tavolo, p_inizio bigint) returns capodanno.tavolo
language plpgsql volatile set search_path = '' as $$
declare v_id text := s.partita #>> '{sfida,esito,migliore}';
begin
  if s.partita ->> 'gioco' = 'ritmo' and (s.partita #>> '{sfida,dati,finale}')::boolean then
    if v_id is null then return capodanno.in_lobby(s, p_inizio); end if;
    if s.partita -> 'cerchio' ? v_id and not s.partita #> '{_,fuori}' ? v_id then
      s.partita := capodanno.togli(s.partita, array(select q from unnest(capodanno.lista(s.partita -> 'cerchio')) q where q <> v_id));
      return capodanno.vince(s, v_id, p_inizio);
    end if;
  end if;
  if s.partita ->> 'gioco' = 'quiz' and (s.partita #>> '{sfida,giro}')::int >= 6 then return capodanno.quiz_podio(s, p_inizio); end if;
  if s.partita ->> 'gioco' = 'disegno' and (s.partita #>> '{sfida,giro}')::int >= 2 then return capodanno.disegno_podio(s, p_inizio); end if;
  return capodanno.sfida_via(s, p_inizio);
end $$;

-- ---------------------------------------------------------------- quiz: usa il motore delle sfide, sei domande
-- sfida_via (tutorial) -> [sfida_voto -> 3 x (sfida -> sfida_esito)] x 2 -> sfida_podio -> vincitore.
-- partita.quiz = {topics:[i due al voto], topic, votato: giro dell'ultimo voto, fatti:[topic gia' giocati], punti:{id}, giuste:{id}, ordine:[id]}

create or replace function capodanno.quiz_voto(s capodanno.tavolo, p_inizio bigint) returns capodanno.tavolo
language plpgsql volatile set search_path = '' as $$
declare v_topics text[];
begin
  -- prima i topic con almeno tre domande mai uscite
  select array_agg(topic) into v_topics from (
    select topic from capodanno.quiz where not coalesce(s.partita #> '{quiz,fatti}' ? topic, false) group by topic having count(*) >= 3
      order by count(*) filter (where usata = 0) >= 3 desc, random() limit 2) q;
  if v_topics is null then return capodanno.in_lobby(s, p_inizio); end if;
  s.partita := jsonb_set(s.partita, '{quiz,topics}', to_jsonb(v_topics));
  return capodanno.fase(s, 'sfida_voto', p_inizio, capodanno.dur('quiz_voto'));
end $$;

-- Fine del voto: vince il topic piu' votato, a pari voti decide il caso.
create or replace function capodanno.quiz_scegli(s capodanno.tavolo, p_inizio bigint) returns capodanno.tavolo
language plpgsql volatile set search_path = '' as $$
declare v_topic text;
begin
  select t.x into v_topic from jsonb_array_elements_text(s.partita #> '{quiz,topics}') with ordinality t(x, o)
    order by (select count(*) from jsonb_each(s.scelte) e where (e.value ->> 'v')::int = t.o - 1) desc, random() limit 1;
  s.partita := jsonb_set(s.partita, '{quiz}', (s.partita -> 'quiz') || jsonb_build_object('topic', v_topic, 'votato', s.partita #> '{sfida,giro}',
    'fatti', (s.partita #> '{quiz,fatti}') || to_jsonb(v_topic)));
  return capodanno.sfida_parte(s, p_inizio);
end $$;

create or replace function capodanno.quiz_domanda(s capodanno.tavolo, p_inizio bigint) returns capodanno.tavolo
language plpgsql volatile set search_path = '' as $$
declare v_giro int := (s.partita #>> '{sfida,giro}')::int; q capodanno.quiz; v_da bigint; v_risposte text[];
begin
  if (v_giro - 1) % 3 = 0 and (s.partita #>> '{quiz,votato}')::int is distinct from v_giro then return capodanno.quiz_voto(s, p_inizio); end if;
  select * into q from capodanno.quiz where topic = s.partita #>> '{quiz,topic}' order by usata, random() limit 1;
  if not found then return capodanno.in_lobby(s, p_inizio); end if;
  update capodanno.quiz set usata = usata + 1 where id = q.id;
  select array_agg(x order by random()) into v_risposte from unnest(q.sbagliate || q.giusta) x;
  -- prima si legge la domanda, le risposte arrivano dopo `da`
  v_da := capodanno.dur('quiz_da') + case when (v_giro - 1) % 3 = 0 then capodanno.dur('quiz_topic') else 0 end;
  s.partita := jsonb_set(jsonb_set(s.partita, '{sfida,dati}', jsonb_build_object('da', v_da, 'tempo', capodanno.dur('quiz_tempo'), 'topic', q.topic, 'domanda', q.domanda, 'risposte', to_jsonb(v_risposte))),
    '{_,segreto}', jsonb_build_object('giusto', array_position(v_risposte, q.giusta) - 1));
  s := capodanno.fase(s, 'sfida', p_inizio, v_da + capodanno.dur('quiz_tempo'));
  s.scadenza := s.fase_fine + capodanno.dur('tolleranza');
  return s;
end $$;

-- Giusta: da 100 a 0 punti secondo il tempo; sbagliata: -25; passo (4) o niente: 0.
create or replace function capodanno.quiz_esito(s capodanno.tavolo, p_inizio bigint) returns capodanno.tavolo
language plpgsql volatile set search_path = '' as $$
declare x jsonb := s.partita #> '{_,segreto}'; d jsonb := s.partita #> '{sfida,dati}'; v_delta jsonb; v_punti jsonb; v_giuste jsonb;
begin
  select jsonb_object_agg(r.id, r.p), jsonb_object_agg(r.id, coalesce((s.partita #>> array['quiz', 'punti', r.id])::int, 0) + r.p),
      jsonb_object_agg(r.id, coalesce((s.partita #>> array['quiz', 'giuste', r.id])::int, 0) + case when r.ok then 1 else 0 end)
    into v_delta, v_punti, v_giuste
    from (select c.id, coalesce(c.v = (x ->> 'giusto')::int, false) as ok, case when c.v is null or c.v = 4 then 0 when c.v <> (x ->> 'giusto')::int then -25
        else greatest(0, least(100, round(100 - 100 * greatest(0, c.t - (d ->> 'da')::numeric) / (d ->> 'tempo')::numeric)))::int end as p
      from (select q as id, (s.scelte #>> array[q, 'v'])::int as v, (s.scelte #>> array[q, 't'])::numeric as t from unnest(capodanno.lista(s.partita -> 'cerchio')) q) c) r;
  s.partita := jsonb_set(jsonb_set(s.partita, '{quiz,punti}', v_punti), '{quiz,giuste}', v_giuste);
  s.partita := jsonb_set(s.partita, '{sfida,esito}', jsonb_build_object('fuori', '[]'::jsonb, 'motivi', '{}'::jsonb, 'segreto', x, 'scelte', s.scelte, 'prima', s.partita -> 'cerchio', 'migliore', null, 'delta', v_delta));
  s.partita := jsonb_set(s.partita, '{_,vuote}', to_jsonb(case when s.scelte = '{}' then coalesce((s.partita #>> '{_,vuote}')::int, 0) + 1 else 0 end));
  return capodanno.fase(s, 'sfida_esito', p_inizio, capodanno.dur('quiz_esito'));
end $$;

-- La classifica: punti, poi risposte giuste, poi il caso.
create or replace function capodanno.quiz_podio(s capodanno.tavolo, p_inizio bigint) returns capodanno.tavolo
language plpgsql volatile set search_path = '' as $$
declare v_ordine jsonb;
begin
  s.partita := capodanno.togli(s.partita, capodanno.lista(s.partita #> '{_,fuori}'));
  s.partita := jsonb_set(s.partita, '{_,fuori}', '[]');
  select jsonb_agg(q order by (s.partita #>> array['quiz', 'punti', q])::int desc nulls last, (s.partita #>> array['quiz', 'giuste', q])::int desc nulls last, random()) into v_ordine
    from unnest(capodanno.lista(s.partita -> 'cerchio')) q;
  if v_ordine is null then return capodanno.in_lobby(s, p_inizio); end if;
  s.partita := jsonb_set(jsonb_set(s.partita, '{quiz,ordine}', v_ordine), '{sfida,esito}', 'null');
  return capodanno.fase(s, 'sfida_podio', p_inizio, capodanno.dur('quiz_podio'));
end $$;

create or replace function capodanno.quiz_fine(s capodanno.tavolo, p_inizio bigint) returns capodanno.tavolo
language plpgsql volatile set search_path = '' as $$
declare v_id text;
begin
  select x into v_id from jsonb_array_elements_text(s.partita #> array[s.partita ->> 'gioco', 'ordine']) with ordinality t(x, o)
    where s.partita -> 'cerchio' ? x and not s.partita #> '{_,fuori}' ? x order by o limit 1;
  if v_id is null then return capodanno.in_lobby(s, p_inizio); end if;
  s.partita := capodanno.togli(s.partita, array(select q from unnest(capodanno.lista(s.partita -> 'cerchio')) q where q <> v_id));
  return capodanno.vince(s, v_id, p_inizio);
end $$;

-- ---------------------------------------------------------------- corsa dei cavalli: un giro solo, sfida_via -> sfida -> sfida_podio -> vincitore
-- sfida.dati = {seme, lunga (metri), da: ms dal via della fase al VIA}; gli ostacoli nascono dal seme (comune/corsa.js).
-- partita.corsa = {gare:{id:[t, x, v, saltoX, urtoX, segni]}, tempi:{id: ms}, ordine:[id]}; il cavallo lo fa correre il telefono, qui arrivano i risultati.
-- All'arrivo del primo restano `corsa_coda` ms per gli altri; arrivati tutti quelli in linea si chiude.

-- Ordine d'arrivo: prima chi ha tagliato il traguardo, poi chi e' andato piu' lontano.
create or replace function capodanno.corsa_podio(s capodanno.tavolo, p_inizio bigint) returns capodanno.tavolo
language plpgsql volatile set search_path = '' as $$
declare v_ordine jsonb; v_lontano numeric;
begin
  select jsonb_agg(q.id order by q.tempo nulls last, q.x desc, random()), max(q.x) into v_ordine, v_lontano
    from (select c as id, (s.partita #>> array['corsa', 'tempi', c])::bigint as tempo, coalesce((s.partita #>> array['_', 'gare', c, '1'])::numeric, 0) as x
      from unnest(capodanno.lista(s.partita -> 'cerchio')) c) q;
  if coalesce(v_lontano, 0) < 5 then return capodanno.in_lobby(s, p_inizio); end if;  -- non ha corso nessuno: annullata
  s.partita := jsonb_set(s.partita, '{corsa}', (s.partita -> 'corsa') || jsonb_build_object('ordine', v_ordine, 'gare', s.partita #> '{_,gare}'));
  return capodanno.fase(s, 'sfida_podio', p_inizio, capodanno.dur('corsa_podio'));
end $$;

-- ---------------------------------------------------------------- il capolavoro: due giri di sfida_tema -> sfida -> sfida_voto -> sfida_esito, poi sfida_podio
-- sfida_tema: uno a caso decide cosa si disegna (se non scrive niente vale la prima idea) -> sfida: tutti disegnano -> sfida_voto: galleria senza nomi, scelte = {id:{v: numero}}.
-- partita.disegno = {sceglie, scelti:[chi ha gia' scelto], tema, quanti, punti:{id}, meglio:{id: voti nel giro migliore}, ordine:[id]}; `_`.idee = [{g, t}], `_`.mostra = [id secondo il numero].

create or replace function capodanno.disegno_tema(s capodanno.tavolo, p_inizio bigint) returns capodanno.tavolo
language plpgsql volatile set search_path = '' as $$
declare v_chi text; v_idee jsonb;
begin
  select c into v_chi from unnest(capodanno.lista(s.partita -> 'cerchio')) c join capodanno.giocatore g on g.id = c::uuid
    order by g.online desc, s.partita #> '{disegno,scelti}' ? c, random() limit 1;
  with q as (select id from capodanno.idee order by usata, random() limit 3),
    u as (update capodanno.idee i set usata = usata + 1 from q where i.id = q.id returning i.gruppo, i.testo)
    select jsonb_agg(jsonb_build_object('g', gruppo, 't', testo)) into v_idee from u;
  s.partita := jsonb_set(s.partita, '{disegno}', (s.partita -> 'disegno') || jsonb_build_object('sceglie', v_chi, 'scelti', (s.partita #> '{disegno,scelti}') || to_jsonb(v_chi), 'tema', null, 'quanti', 0));
  s.partita := jsonb_set(s.partita, '{_}', (s.partita -> '_') || jsonb_build_object('idee', coalesce(v_idee, '[{"g":"","t":"Quello che ti pare"}]'), 'mostra', '[]'::jsonb));
  s := capodanno.fase(s, 'sfida_tema', p_inizio, capodanno.dur('disegno_tema'));
  s.scadenza := s.fase_fine + capodanno.dur('tolleranza');
  return s;
end $$;

-- Si disegna. I telefoni mandano il disegno ogni tanto e alla fine: `disegno_coda` e' il tempo per l'ultimo invio.
create or replace function capodanno.disegno_parte(s capodanno.tavolo, p_tema text, p_inizio bigint) returns capodanno.tavolo
language plpgsql volatile set search_path = '' as $$
declare v_tema text := coalesce(p_tema, s.partita #>> '{_,idee,0,t}');
begin
  s.partita := jsonb_set(jsonb_set(s.partita, '{disegno,tema}', to_jsonb(v_tema)), '{sfida,dati}', jsonb_build_object('tema', v_tema));
  s := capodanno.fase(s, 'sfida', p_inizio, capodanno.dur('disegno_tempo'));
  s.scadenza := s.fase_fine + capodanno.dur('disegno_coda');
  return s;
end $$;

-- Tempo scaduto (o hanno finito tutti): i disegni consegnati si mescolano e si appendono.
create or replace function capodanno.disegno_voto(s capodanno.tavolo, p_inizio bigint) returns capodanno.tavolo
language plpgsql volatile set search_path = '' as $$
declare v_giro int := (s.partita #>> '{sfida,giro}')::int; v_mostra jsonb;
begin
  with q as (select id, row_number() over (order by random()) - 1 as k from capodanno.disegni where giro = v_giro and s.partita -> 'cerchio' ? id::text),
    u as (update capodanno.disegni d set numero = q.k from q where d.giro = v_giro and d.id = q.id returning d.id, d.numero)
    select jsonb_agg(id order by numero) into v_mostra from u;
  if v_mostra is null then return capodanno.in_lobby(s, p_inizio); end if;  -- non ha disegnato nessuno: annullata
  s.partita := jsonb_set(jsonb_set(s.partita, '{_,mostra}', v_mostra), '{disegno,quanti}', to_jsonb(jsonb_array_length(v_mostra)));
  s := capodanno.fase(s, 'sfida_voto', p_inizio, capodanno.dur('disegno_voto'));
  s.scadenza := s.fase_fine + capodanno.dur('tolleranza');
  return s;
end $$;

-- Si contano i voti. vince = il piu' votato; deriso = il meno votato, prima chi non ha consegnato; a pari voti decide il caso. Se sono tutti pari non si deride nessuno.
create or replace function capodanno.disegno_esito(s capodanno.tavolo, p_inizio bigint) returns capodanno.tavolo
language plpgsql volatile set search_path = '' as $$
declare v_mostra text[]; v_voti jsonb; v_punti jsonb; v_meglio jsonb; v_vince text; v_deriso text;
begin
  s.partita := capodanno.togli(s.partita, capodanno.lista(s.partita #> '{_,fuori}'));
  s.partita := jsonb_set(s.partita, '{_,fuori}', '[]');
  if jsonb_array_length(s.partita -> 'cerchio') < 2 then return capodanno.sfida_via(s, p_inizio); end if;
  v_mostra := capodanno.lista(s.partita #> '{_,mostra}');
  select jsonb_object_agg(q.id, q.n), jsonb_object_agg(q.id, coalesce((s.partita #>> array['disegno', 'punti', q.id])::int, 0) + q.n), jsonb_object_agg(q.id, greatest(coalesce((s.partita #>> array['disegno', 'meglio', q.id])::int, 0), q.n)),
      (array_agg(q.id order by q.n desc, q.c desc, random()) filter (where q.n > 0))[1]
    into v_voti, v_punti, v_meglio, v_vince
    from (select c as id, c = any (v_mostra) as c, (select count(*) from jsonb_each(s.scelte) e where v_mostra[(e.value ->> 'v')::int + 1] = c)::int as n from unnest(capodanno.lista(s.partita -> 'cerchio')) c) q;
  if v_vince is not null then
    select c into v_deriso from unnest(capodanno.lista(s.partita -> 'cerchio')) c where c <> v_vince and ((v_voti ->> c)::int < (v_voti ->> v_vince)::int or not c = any (v_mostra))
      order by c = any (v_mostra), (v_voti ->> c)::int, random() limit 1;
  end if;
  s.partita := jsonb_set(s.partita, '{disegno}', (s.partita -> 'disegno') || jsonb_build_object('punti', v_punti, 'meglio', v_meglio));
  s.partita := jsonb_set(s.partita, '{sfida,esito}', jsonb_build_object('fuori', '[]'::jsonb, 'prima', s.partita -> 'cerchio', 'mostra', to_jsonb(v_mostra), 'voti', v_voti, 'vince', v_vince, 'deriso', v_deriso));
  return capodanno.fase(s, 'sfida_esito', p_inizio, capodanno.dur(case when v_vince is null then 'disegno_nulla' else 'disegno_esito' end));
end $$;

-- Dopo due giri vince la somma dei voti; a pari somma il giro migliore, poi il caso.
create or replace function capodanno.disegno_podio(s capodanno.tavolo, p_inizio bigint) returns capodanno.tavolo
language plpgsql volatile set search_path = '' as $$
declare v_ordine jsonb; v_cima int;
begin
  s.partita := capodanno.togli(s.partita, capodanno.lista(s.partita #> '{_,fuori}'));
  s.partita := jsonb_set(s.partita, '{_,fuori}', '[]');
  select jsonb_agg(q order by (s.partita #>> array['disegno', 'punti', q])::int desc nulls last, (s.partita #>> array['disegno', 'meglio', q])::int desc nulls last, random()), max((s.partita #>> array['disegno', 'punti', q])::int) into v_ordine, v_cima
    from unnest(capodanno.lista(s.partita -> 'cerchio')) q;
  if coalesce(v_cima, 0) = 0 then return capodanno.in_lobby(s, p_inizio); end if;  -- non ha votato nessuno: annullata
  s.partita := jsonb_set(jsonb_set(s.partita, '{disegno,ordine}', v_ordine), '{sfida,esito}', 'null');
  return capodanno.fase(s, 'sfida_podio', p_inizio, capodanno.dur('quiz_podio'));
end $$;

-- Applica il premio e fa partire la scena.
create or replace function capodanno.scena(s capodanno.tavolo, p_tipo text, p_bersaglio uuid, p_inizio bigint) returns capodanno.tavolo
language plpgsql volatile set search_path = '' as $$
begin
  if p_tipo = 'acqua' then
    update capodanno.giocatore set cuori = cuori + 1 where id = (s.partita ->> 'vincitore')::uuid and cuori < 3;
  elsif p_tipo = 'ruba' then
    update capodanno.giocatore set cuori = cuori - 1 where id = p_bersaglio and cuori > 0;
  end if;
  s.partita := s.partita || jsonb_build_object('premio', jsonb_build_object('tipo', p_tipo, 'bersaglio', p_bersaglio));
  return capodanno.fase(s, 'premio_scena', p_inizio, capodanno.dur(case when p_tipo = 'nessuno' then 'scena_nessuno' else 'scena' end));
end $$;

-- La prima fase vera di ogni gioco.
create or replace function capodanno.comincia(s capodanno.tavolo, p_inizio bigint) returns capodanno.tavolo
language plpgsql volatile set search_path = '' as $$
begin
  case s.partita ->> 'gioco'
    when 'fune' then return capodanno.fase(s, 'squadre', p_inizio, capodanno.dur('squadre'));
    when '007' then return capodanno.fase(s, 'raduno', p_inizio, capodanno.dur('raduno'));
    else return capodanno.sfida_via(s, p_inizio);
  end case;
end $$;

-- La fase in corso e' scaduta: passa alla successiva.
create or replace function capodanno.passo(s capodanno.tavolo, p_inizio bigint) returns capodanno.tavolo
language plpgsql volatile set search_path = '' as $$
declare v_id uuid; v_cuori int; v_pos numeric; v_segnale bigint; v_spari boolean; v_giro int; v_min bigint; v_max bigint;
begin
  v_spari := coalesce(s.partita #> '{_,spari}', '{}') <> '{}';
  case s.fase
    when 'benvenuto' then return capodanno.comincia(s, p_inizio);
    when 'raduno', 'esito' then return capodanno.prossimo(s, p_inizio);
    when 'scelta' then return capodanno.risolvi(s, p_inizio);
    when 'duello_passi' then
      if v_spari then return capodanno.decidi(s, null, false, p_inizio); end if;
      v_min := capodanno.dur('segnale_min'); v_max := capodanno.dur('segnale_max');
      v_segnale := p_inizio + v_min + floor(random() * (v_max - v_min + 1))::bigint;
      s.partita := jsonb_set(s.partita, '{_,segnale}', to_jsonb(v_segnale));
      -- fase_fine e' il massimo possibile, uguale per tutti: quella vera farebbe capire ai telefoni quando arriva il segnale
      s := capodanno.fase(s, 'duello_attesa', p_inizio, v_max + capodanno.dur('reazione'));
      s.scadenza := v_segnale + capodanno.dur('reazione');
      return s;
    when 'duello_attesa' then
      if v_spari then return capodanno.decidi(s, null, false, p_inizio); end if;
      v_giro := (s.partita #>> '{duello,giro}')::int;
      if v_giro >= 3 then
        return capodanno.decidi(s, s.partita #>> array['duello', case when random() < 0.5 then 'a' else 'b' end], true, p_inizio);
      end if;
      return capodanno.duello(s, p_inizio, v_giro + 1);
    when 'squadre' then return capodanno.fune_via(s, p_inizio, 1);
    when 'fune_via' then return capodanno.fase(s, 'fune', p_inizio, capodanno.dur('fune_max'));
    when 'fune' then return capodanno.fune_manche(s, capodanno.fune_pos(s, p_inizio), p_inizio);
    when 'fune_esito' then
      if greatest((s.partita #>> '{fune,vinte,a}')::int, (s.partita #>> '{fune,vinte,b}')::int) >= 2 then
        return capodanno.fune_fine(s, s.partita #>> '{fune,vince}', p_inizio);
      end if;
      return capodanno.fune_via(s, p_inizio, (s.partita #>> '{fune,manche}')::int + 1);
    when 'sfida_via' then return capodanno.sfida_parte(s, p_inizio);
    when 'sfida' then return capodanno.sfida_risolvi(s, p_inizio);
    when 'sfida_esito' then return capodanno.sfida_dopo(s, p_inizio);
    when 'sfida_tema' then return capodanno.disegno_parte(s, null, p_inizio);
    when 'sfida_voto' then
      if s.partita ->> 'gioco' = 'disegno' then return capodanno.disegno_esito(s, p_inizio); end if;
      return capodanno.quiz_scegli(s, p_inizio);
    when 'sfida_podio' then return capodanno.quiz_fine(s, p_inizio);
    when 'duello_esito' then return capodanno.vince(s, s.partita #>> '{duello,vincitore}', p_inizio);
    when 'vincitore', 'premio' then
      v_id := (s.partita ->> 'vincitore')::uuid;
      select cuori into v_cuori from capodanno.giocatore where id = v_id and dentro;
      if s.fase = 'vincitore' and v_cuori is not null
         and (v_cuori < 3 or exists (select 1 from capodanno.giocatore where dentro and id <> v_id and cuori > 0
           and (s.partita ->> 'gioco' <> 'fune' or s.partita -> 'perdenti' ? id::text))) then
        return capodanno.fase(s, 'premio', p_inizio, capodanno.dur('premio'));
      end if;
      -- tempo scaduto, vincitore sparito o niente da scegliere
      return capodanno.scena(s, case when s.fase = 'premio' and v_cuori < 3 then 'acqua' else 'nessuno' end, null, p_inizio);
    when 'premio_scena' then return capodanno.in_lobby(s, p_inizio);
    else return capodanno.in_lobby(s, p_inizio);
  end case;
end $$;

-- Recupera tutte le scadenze passate. Un piccolo ritardo non sposta l'orologio della partita; dopo un buco la fase nuova parte da adesso.
create or replace function capodanno.avanza(s capodanno.tavolo, p_adesso bigint) returns capodanno.tavolo
language plpgsql volatile set search_path = '' as $$
declare v_prima capodanno.tavolo := s;
begin
  for i in 1..12 loop
    exit when s.pausa or s.scadenza is null or s.scadenza > p_adesso;
    s := capodanno.passo(s, case when p_adesso - s.scadenza <= 400 then s.scadenza else p_adesso end);
  end loop;
  return s;
exception when others then  -- uno stato rovinato non deve bloccare la serata: si torna in lobby
  perform capodanno.guasto('avanza ' || v_prima.fase, sqlerrm || ' ' || coalesce(v_prima.partita::text, ''));
  return capodanno.in_lobby(v_prima, p_adesso);
end $$;

-- Presenze + avanzamento. Da chiamare con il lock preso, prima di ogni azione. p_io = chi sta chiamando (null = TV o host).
create or replace function capodanno.vivi(s capodanno.tavolo, p_io uuid, p_adesso bigint) returns capodanno.tavolo
language plpgsql volatile set search_path = '' as $$
declare v_off bigint := capodanno.dur('offline'); v_cambi int; v_n int;
begin
  if s.fase <> 'lobby' and exists (select 1 from capodanno.giocatore where online and visto < p_adesso - v_off - 3000) then
    -- nessuno interrogava da un pezzo (e' caduta la rete di casa): tutti hanno di nuovo qualche secondo per tornare
    update capodanno.giocatore set visto = p_adesso where online;
  end if;
  update capodanno.giocatore set online = false where online and visto < p_adesso - v_off and id is distinct from p_io;
  get diagnostics v_cambi = row_count;
  if p_io is not null then
    if exists (select 1 from capodanno.giocatore where id = p_io and not online) then v_cambi := v_cambi + 1; end if;
    update capodanno.giocatore set online = true, visto = p_adesso, token_usato = true where id = p_io;
  end if;
  if v_cambi > 0 then
    s.ver := s.ver + 1;
    s := capodanno.ricalcola(s, p_adesso);
  end if;
  return capodanno.salva(capodanno.avanza(s, p_adesso));
end $$;

-- Un giocatore lascia la partita (esce, cacciato, eliminato dall'host).
create or replace function capodanno.fuori(s capodanno.tavolo, p_id uuid, p_adesso bigint) returns capodanno.tavolo
language plpgsql volatile set search_path = '' as $$
declare v text := p_id::text; v_altro text; v_lato text;
begin
  if s.fase in ('squadre', 'fune_via', 'fune', 'fune_esito') or (s.fase = 'benvenuto' and s.partita ->> 'gioco' = 'fune') then
    if s.partita -> 'cerchio' ? v then
      v_lato := case when s.partita #> '{squadre,a}' ? v then 'a' else 'b' end;
      s.partita := capodanno.togli(s.partita, array[v]);
      s.partita := jsonb_set(s.partita, array['squadre', v_lato], (s.partita -> 'squadre' -> v_lato) - v);
      if jsonb_array_length(s.partita -> 'squadre' -> v_lato) = 0 then  -- squadra vuota: vincono gli altri
        s := capodanno.fune_fine(s, case when v_lato = 'a' then 'b' else 'a' end, p_adesso);
      end if;
    end if;
    return s;
  end if;
  if s.fase in ('benvenuto', 'raduno', 'scelta', 'esito', 'sfida_via', 'sfida_tema', 'sfida', 'sfida_esito', 'sfida_voto', 'sfida_podio') then
    -- durante la scelta i vicini non devono cambiare: esce alla fine del turno
    if s.partita -> 'cerchio' ? v and not s.partita #> '{_,fuori}' ? v then
      s.partita := jsonb_set(s.partita, '{_,fuori}', (s.partita #> '{_,fuori}') || to_jsonb(v));
      s := capodanno.ricalcola(s, p_adesso);
    end if;
  elsif s.fase in ('duello_passi', 'duello_attesa') and s.partita -> 'cerchio' ? v then
    v_altro := case when s.partita #>> '{duello,a}' = v then s.partita #>> '{duello,b}' else s.partita #>> '{duello,a}' end;
    s.partita := capodanno.togli(s.partita, array[v]);
    s.partita := jsonb_set(s.partita, '{duello}', (s.partita -> 'duello') || jsonb_build_object('vincitore', v_altro, 'perdente', v));
    s := capodanno.vince(s, v_altro, p_adesso);
  elsif s.fase = 'premio' and s.partita ->> 'vincitore' = v then
    s := capodanno.scena(s, 'nessuno', null, p_adesso);
  end if;
  return s;
end $$;

-- Fuori dalla lobby: libera l'avatar, cuori e shot restano segnati.
create or replace function capodanno.congeda(s capodanno.tavolo, p_id uuid, p_adesso bigint) returns capodanno.tavolo
language plpgsql volatile set search_path = '' as $$
begin
  if s.fase <> 'lobby' then s := capodanno.fuori(s, p_id, p_adesso); end if;
  update capodanno.giocatore set dentro = false, token = null, token_usato = false, online = false, visto = 0 where id = p_id;
  s.ver := s.ver + 1;
  return s;
end $$;

-- ---------------------------------------------------------------- vista (un'unica query: tutto dalla stessa fotografia del database)

create or replace function capodanno.vista(p_io uuid, p_ver text) returns jsonb language plpgsql volatile set search_path = '' as $$
declare r jsonb;
begin
  select case when t.ver::text = p_ver then
    jsonb_build_object('ok', true, 'ora', capodanno.adesso(), 'ver', t.ver, 'uguale', true)
  else jsonb_build_object(
    'ok', true, 'ora', capodanno.adesso(), 'ver', t.ver, 'fase', t.fase, 'fase_inizio', t.fase_inizio, 'fase_fine', t.fase_fine,
    'pausa', t.pausa, 'pausa_da', case when t.pausa then t.pausa_da end, 'bloccata', t.bloccata,
    'impostazioni', jsonb_build_object('perde', t.perde, 'secondi_turno', t.secondi_turno),
    'io', p_io,
    'giocatori', coalesce((
      select jsonb_agg(jsonb_build_object('id', g.id, 'nick', a.nick, 'sesso', a.sesso, 'foto_ver', a.foto_ver,
          'cuori', g.cuori, 'shot', g.shot, 'online', g.online, 'deve_bere', g.cuori = 0,
          'in_gioco', coalesce(t.partita -> 'stato' ? g.id::text, false), 'uscito', not g.dentro) order by g.ordine, g.id)
      from capodanno.giocatore g join capodanno.avatar a on a.id = g.id
      where (g.dentro and (t.fase <> 'lobby' or g.online or g.id = p_io))  -- in lobby chi e' scollegato sparisce; se torna, ricompare da solo
        or t.partita -> 'stato' ? g.id::text or t.partita #>> '{premio,bersaglio}' = g.id::text), '[]'),
    'partita', (t.partita - '_')
      || jsonb_build_object('mia_scelta', case when t.fase in ('scelta', 'sfida', 'sfida_voto') then t.scelte -> p_io::text end)
      || case when t.fase = 'fune' then jsonb_build_object('mio_tiro', t.partita #> array['_', 'tiri', p_io::text]) else '{}' end
      || case when t.fase = 'sfida' and p_io is null then jsonb_build_object('scelte', t.scelte, 'segreto', t.partita #> '{_,segreto}') else '{}' end
      || case when t.fase = 'sfida_voto' and p_io is null then jsonb_build_object('scelte', t.scelte) else '{}' end
      || case when t.fase = 'sfida_tema' and t.partita #>> '{disegno,sceglie}' = p_io::text then jsonb_build_object('idee', t.partita #> '{_,idee}') else '{}' end
      || case when t.fase = 'sfida_voto' and t.partita ->> 'gioco' = 'disegno' then jsonb_build_object('mio_numero', (select x.o - 1 from jsonb_array_elements_text(t.partita #> '{_,mostra}') with ordinality x(v, o) where x.v = p_io::text)) else '{}' end
      || case when t.fase = 'duello_attesa' and p_io is null then jsonb_build_object('duello',
           (t.partita -> 'duello') || jsonb_build_object('segnale_at', t.partita #> '{_,segnale}')) else '{}' end)
  end into strict r from capodanno.tavolo t where t.id = 1;
  return r;
end $$;

-- ================================================================ RPC pubbliche
-- Tutti i parametri sono text (o jsonb): un valore strampalato non deve far fallire la chiamata prima di entrare qui.

create or replace function public.stato(p_festa text default null, p_token text default null, p_ver text default null)
returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare v_io uuid; v_adesso bigint := capodanno.adesso(); v_serve boolean; v_batti boolean := false; c record; g capodanno.giocatore;
begin
  select k.codice, (k.durate ->> 'offline')::bigint as offline, (k.durate ->> 'battito')::bigint as battito,
      not t.pausa and t.scadenza <= v_adesso as scaduta,
      exists (select 1 from capodanno.giocatore x where x.online and x.visto < v_adesso - (k.durate ->> 'offline')::bigint) as spariti
    into strict c from capodanno.config k, capodanno.tavolo t where k.id = 1 and t.id = 1;
  if upper(btrim(p_festa)) is distinct from upper(c.codice) then
    return capodanno.errore('festa', 'Il codice della festa non è giusto') || jsonb_build_object('ora', v_adesso);
  end if;
  if p_token is not null then
    select x.* into g from capodanno.giocatore x where x.token = capodanno.in_uuid(p_token) and x.dentro;
    if not found then
      return capodanno.errore('token', 'Scegli di nuovo il tuo avatar') || jsonb_build_object('ora', v_adesso);
    end if;
    v_io := g.id;
    v_batti := g.visto < v_adesso - c.battito or not g.token_usato;
  end if;
  v_serve := coalesce(c.scaduta, false) or c.spariti or (v_io is not null and not g.online);
  if v_serve then
    declare s capodanno.tavolo;
    begin
      s := capodanno.apri();
      if v_io is not null then
        v_io := capodanno.chi(p_token);  -- mentre si aspettava il lock l'avatar puo' essere passato a un altro telefono
        if v_io is null then
          return capodanno.errore('token', 'Scegli di nuovo il tuo avatar') || jsonb_build_object('ora', capodanno.adesso());
        end if;
      end if;
      s := capodanno.vivi(s, v_io, capodanno.adesso());
    end;
  elsif v_batti then
    -- solo la propria riga, senza lock di stato: non puo' incrociarsi con chi ha lo stato in mano
    update capodanno.giocatore set visto = greatest(visto, v_adesso), token_usato = true where id = v_io and token = capodanno.in_uuid(p_token);
  end if;
  return capodanno.vista(v_io, p_ver);
exception when others then return capodanno.guasto('stato', sqlerrm);
end $$;

create or replace function public.crea_avatar(p_festa text default null, p_nick text default null, p_sesso text default null,
  p_normale text default null, p_triste text default null, p_felice text default null, p_id text default null, p_segreto text default null)
returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare s capodanno.tavolo; a record; v_nick text; v_id uuid; v_nuovo boolean := p_id is null;
begin
  if not capodanno.festa_ok(p_festa) then return capodanno.errore('festa', 'Il codice della festa non è giusto'); end if;
  v_nick := capodanno.nick_pulito(p_nick);
  if v_nick is null and (v_nuovo or p_nick is not null) then return capodanno.errore('nick', 'Il nome deve avere da 1 a 16 caratteri'); end if;
  if (v_nuovo or p_sesso is not null) and coalesce(p_sesso, '') not in ('m', 'f') then return capodanno.errore('dati', 'Scegli maschio o femmina'); end if;
  if ((v_nuovo or p_normale is not null) and not capodanno.foto_ok(p_normale))
     or ((v_nuovo or p_triste is not null) and not capodanno.foto_ok(p_triste))
     or ((v_nuovo or p_felice is not null) and not capodanno.foto_ok(p_felice)) then
    return capodanno.errore('foto', 'Servono tre foto valide: rifalle e riprova');
  end if;
  s := capodanno.apri();
  if v_nuovo then
    -- il telefono propone il segreto: se la prima risposta si e' persa, la ripetizione ritrova lo stesso avatar e lo aggiorna
    select x.id, x.segreto into a from capodanno.avatar x where x.segreto = capodanno.in_uuid(p_segreto) and not x.cancellato limit 1;
    if found then v_id := a.id; v_nuovo := false; end if;
  else
    select x.id, x.segreto into a from capodanno.avatar x
      where x.id = capodanno.in_uuid(p_id) and x.segreto = capodanno.in_uuid(p_segreto) and not x.cancellato;
    if not found then return capodanno.errore('dati', 'Questo avatar non si può modificare da questo telefono'); end if;
    v_id := a.id;
  end if;
  if v_nick is not null and exists (select 1 from capodanno.avatar x
      where lower(x.nick) = lower(v_nick) and not x.cancellato and x.id is distinct from v_id) then
    return capodanno.errore('nick', 'Questo nome è già preso, scegline un altro');
  end if;
  if v_nuovo then
    if (select count(*) from capodanno.avatar where not cancellato) >= 60 then
      return capodanno.errore('dati', 'Siamo già in troppi: chiedi a chi organizza');
    end if;
    insert into capodanno.avatar (nick, sesso, normale, triste, felice, segreto)
      values (v_nick, p_sesso, p_normale, p_triste, p_felice, coalesce(capodanno.in_uuid(p_segreto), gen_random_uuid()))
      returning id, segreto into a;
    insert into capodanno.giocatore (id) values (a.id);
  else
    update capodanno.avatar set nick = coalesce(v_nick, nick), sesso = coalesce(p_sesso, sesso),
      normale = coalesce(p_normale, normale), triste = coalesce(p_triste, triste), felice = coalesce(p_felice, felice),
      foto_ver = foto_ver + case when coalesce(p_normale, p_triste, p_felice) is null then 0 else 1 end
      where id = v_id;
    s.ver := s.ver + 1;
    s := capodanno.salva(s);
  end if;
  return jsonb_build_object('ok', true, 'id', a.id, 'segreto', a.segreto);
exception when others then return capodanno.guasto('crea_avatar', sqlerrm);
end $$;

create or replace function public.lista_avatar(p_festa text default null)
returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare v_adesso bigint := capodanno.adesso(); v_attivo bigint := capodanno.dur('attivo');
begin
  if not capodanno.festa_ok(p_festa) then return capodanno.errore('festa', 'Il codice della festa non è giusto'); end if;
  return jsonb_build_object('ok', true, 'avatar', coalesce((
    select jsonb_agg(jsonb_build_object('id', a.id, 'nick', a.nick, 'sesso', a.sesso, 'foto_ver', a.foto_ver,
        'occupato', capodanno.occupato(g, v_adesso, v_attivo)) order by lower(a.nick), a.id)
      from capodanno.avatar a join capodanno.giocatore g on g.id = a.id where not a.nascosto and not a.cancellato), '[]'));
exception when others then return capodanno.guasto('lista_avatar', sqlerrm);
end $$;

create or replace function public.foto(p_festa text default null, p_id text default null)
returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare r jsonb;
begin
  if not capodanno.festa_ok(p_festa) then return capodanno.errore('festa', 'Il codice della festa non è giusto'); end if;
  select jsonb_build_object('ok', true, 'foto_ver', foto_ver, 'normale', normale, 'triste', triste, 'felice', felice)
    into r from capodanno.avatar where id = capodanno.in_uuid(p_id);
  return coalesce(r, capodanno.errore('dati', 'Avatar non trovato'));
exception when others then return capodanno.guasto('foto', sqlerrm);
end $$;

create or replace function public.entra(p_festa text default null, p_id text default null, p_segreto text default null)
returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare s capodanno.tavolo; g capodanno.giocatore; a record; v_adesso bigint; v_token uuid := gen_random_uuid();
begin
  if not capodanno.festa_ok(p_festa) then return capodanno.errore('festa', 'Il codice della festa non è giusto'); end if;
  s := capodanno.apri();
  v_adesso := capodanno.adesso();
  select x.id, x.nascosto, coalesce(x.segreto = capodanno.in_uuid(p_segreto), false) as mio into a
    from capodanno.avatar x where x.id = capodanno.in_uuid(p_id) and not x.cancellato;
  if not found then return capodanno.errore('dati', 'Avatar non trovato'); end if;
  select * into strict g from capodanno.giocatore where id = a.id;
  if a.nascosto and not g.dentro then return capodanno.errore('dati', 'Avatar non trovato'); end if;
  if s.bloccata and not g.dentro then return capodanno.errore('chiusa', 'La lobby è chiusa: chiedi a chi organizza'); end if;
  if not a.mio and capodanno.occupato(g, v_adesso, capodanno.dur('attivo')) then
    return capodanno.errore('occupato', 'Questo avatar è già su un altro telefono');
  end if;
  update capodanno.giocatore set dentro = true, token = v_token, token_usato = false, entrato = v_adesso, visto = v_adesso, online = true,
    ordine = case when dentro then ordine else nextval('capodanno.ordine') end where id = a.id;
  s.ver := s.ver + 1;
  s := capodanno.vivi(capodanno.ricalcola(s, v_adesso), null, v_adesso);
  return jsonb_build_object('ok', true, 'token', v_token);
exception when others then return capodanno.guasto('entra', sqlerrm);
end $$;

create or replace function public.esci(p_token text default null)
returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare s capodanno.tavolo; v_io uuid; v_adesso bigint;
begin
  s := capodanno.apri();
  v_io := capodanno.chi(p_token);
  if v_io is null then return jsonb_build_object('ok', true); end if;  -- gia' fuori: va bene lo stesso
  v_adesso := capodanno.adesso();
  s := capodanno.vivi(s, v_io, v_adesso);
  s := capodanno.congeda(s, v_io, v_adesso);
  s := capodanno.salva(capodanno.avanza(s, v_adesso));
  return jsonb_build_object('ok', true);
exception when others then return capodanno.guasto('esci', sqlerrm);
end $$;

create or replace function public.scegli(p_token text default null, p_turno text default null, p_azione text default null, p_lato text default null)
returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare s capodanno.tavolo; v_io uuid; v text; v_adesso bigint; v_scelta jsonb; v_colpi int; v_turno int := capodanno.in_intero(p_turno);
begin
  s := capodanno.apri();
  v_io := capodanno.chi(p_token);
  if v_io is null then return capodanno.errore('token', 'Scegli di nuovo il tuo avatar'); end if;
  v := v_io::text;
  v_adesso := capodanno.adesso();
  s := capodanno.vivi(s, v_io, v_adesso);
  if coalesce(p_azione, '') not in ('ricarica', 'scudo', 'spara') then return capodanno.errore('dati', 'Mossa non valida'); end if;
  if p_azione = 'spara' and coalesce(p_lato, '') not in ('sx', 'dx') then return capodanno.errore('dati', 'Scegli a chi sparare'); end if;
  v_scelta := jsonb_build_object('azione', p_azione, 'lato', case when p_azione = 'spara' then p_lato end);
  if s.fase = 'esito' and (s.partita ->> 'turno')::int = v_turno and s.partita #>> array['esito', 'azioni', v, 'azione'] = p_azione then
    return jsonb_build_object('ok', true);  -- doppio tocco: la stessa mossa era gia' arrivata
  end if;
  if s.fase <> 'scelta' or s.pausa or (s.partita ->> 'turno')::int is distinct from v_turno then
    return capodanno.errore('fase', case when s.pausa then 'Il gioco è in pausa' else 'Troppo tardi!' end);
  end if;
  if not s.partita -> 'cerchio' ? v or s.partita #> '{_,fuori}' ? v then return capodanno.errore('fase', 'Non sei in gioco'); end if;
  v_colpi := (s.partita #>> array['stato', v, 'colpi'])::int;
  if p_azione = 'spara' and v_colpi < 1 then return capodanno.errore('colpi', 'Non hai colpi: ricarica!'); end if;
  if p_azione = 'scudo' and coalesce((s.partita #>> array['stato', v, 'scudi'])::int, 0) >= 2 then return capodanno.errore('scudi', 'Scudo: massimo due volte di fila'); end if;
  if p_azione = 'ricarica' and v_colpi >= 6 then return capodanno.errore('colpi', 'Hai già sei colpi'); end if;
  s.scelte := s.scelte || jsonb_build_object(v, v_scelta);
  s.partita := jsonb_set(s.partita, array['stato', v, 'scelto'], 'true');
  s := capodanno.salva(capodanno.avanza(capodanno.ricalcola(s, v_adesso), v_adesso));
  return jsonb_build_object('ok', true);
exception when others then return capodanno.guasto('scegli', sqlerrm);
end $$;

create or replace function public.spara_duello(p_token text default null, p_t text default null)
returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare s capodanno.tavolo; v_io uuid; v text; v_adesso bigint; v_t bigint; v_inizio bigint;
begin
  s := capodanno.apri();
  v_io := capodanno.chi(p_token);
  if v_io is null then return capodanno.errore('token', 'Scegli di nuovo il tuo avatar'); end if;
  v := v_io::text;
  v_adesso := capodanno.adesso();
  s := capodanno.vivi(s, v_io, v_adesso);
  if s.fase in ('duello_passi', 'duello_attesa') and s.partita #> '{_,spari}' ? v
     or s.fase = 'duello_esito' and s.partita #> '{duello,spari}' ? v then
    return jsonb_build_object('ok', true);  -- vale il primo colpo
  end if;
  if s.fase not in ('duello_passi', 'duello_attesa') or s.pausa then
    return capodanno.errore('fase', case when s.pausa then 'Il gioco è in pausa' else 'Troppo tardi!' end);
  end if;
  if not s.partita -> 'cerchio' ? v then return capodanno.errore('fase', 'Non sei nel duello'); end if;
  v_t := case when p_t ~ '^[0-9]{1,15}(\.[0-9]{1,20})?$' then floor(p_t::numeric)::bigint else v_adesso end;
  v_t := greatest(v_adesso - capodanno.dur('indietro'), least(v_t, v_adesso));
  v_inizio := (s.partita #>> '{_,inizio}')::bigint;
  if v_t < v_inizio and (s.partita #>> '{duello,giro}')::int > 1 then
    return capodanno.errore('fase', 'Troppo tardi!');  -- colpo del giro precedente arrivato in ritardo: non e' un anticipo
  end if;
  v_t := greatest(v_t, v_inizio);
  if s.partita #> '{_,spari}' = '{}' then
    s.partita := jsonb_set(s.partita, '{_,primo_colpo}', to_jsonb(v));
    s.fase_fine := v_adesso + capodanno.dur('attesa_altro');  -- si aspetta l'altro, che puo' aver premuto prima con la rete lenta
  else
    s.fase_fine := v_adesso;
  end if;
  s.scadenza := s.fase_fine;
  s.partita := jsonb_set(s.partita, array['_', 'spari', v], to_jsonb(v_t));
  s := capodanno.salva(capodanno.avanza(s, v_adesso));
  return jsonb_build_object('ok', true);
exception when others then return capodanno.guasto('spara_duello', sqlerrm);
end $$;

-- Tiro alla fune: totali della manche visti dal telefono (punti, tocchi, scivoli). Si puo' ripetere: vale il messaggio con piu' tocchi.
create or replace function public.tira(p_token text default null, p_manche text default null, p_punti text default null, p_tocchi text default null, p_scivoli text default null)
returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare s capodanno.tavolo; v_io uuid; v text; v_adesso bigint; v_punti numeric; v_tocchi int := capodanno.in_intero(p_tocchi); v_scivoli int := capodanno.in_intero(p_scivoli); v_t numeric; v_pos numeric; v_chiave text;
begin
  s := capodanno.apri();
  v_io := capodanno.chi(p_token);
  if v_io is null then return capodanno.errore('token', 'Scegli di nuovo il tuo avatar'); end if;
  v := v_io::text;
  v_adesso := capodanno.adesso();
  s := capodanno.vivi(s, v_io, v_adesso);
  if p_punti ~ '^-?[0-9]{1,6}(\.[0-9]{1,6})?$' then v_punti := p_punti::numeric; end if;
  if v_punti is null or v_tocchi is null or v_tocchi < 0 or v_scivoli is null or v_scivoli < 0 then return capodanno.errore('dati', 'Tiro non valido'); end if;
  -- la chiave della manche e' "partita.manche": un messaggio in ritardo non finisce nella manche dopo
  v_chiave := (s.partita ->> 'n') || '.' || (s.partita #>> '{fune,manche}') || '.' || (s.partita #>> '{fune,seme}');
  if s.fase <> 'fune' or s.pausa or v_chiave is distinct from p_manche then return capodanno.errore('fase', case when s.pausa then 'Il gioco è in pausa' else 'Troppo tardi!' end); end if;
  if not s.partita -> 'cerchio' ? v then return capodanno.errore('fase', 'Non sei in gioco'); end if;
  if v_tocchi >= coalesce((s.partita #>> array['_', 'tiri', v, 't'])::int, 0) then
    v_t := (v_adesso - s.fase_inizio) / 1000.0;
    v_punti := greatest(-4 * v_t, least(v_punti, 4 * v_t + 1));  -- nessuno fa piu' di 4 colpi buoni al secondo
    s.partita := jsonb_set(s.partita, array['_', 'tiri', v], jsonb_build_object('p', v_punti, 't', v_tocchi, 's', v_scivoli));
  end if;
  v_pos := capodanno.fune_pos(s, v_adesso);
  if abs(v_pos) >= 1 then
    s := capodanno.fune_manche(s, v_pos, v_adesso);
  elsif v_adesso - (s.partita #>> '{_,mostrato}')::bigint >= 350 then
    s.partita := s.partita || jsonb_build_object(
      'fune', (s.partita -> 'fune') || jsonb_build_object('pos', v_pos, 'tiri', (select jsonb_object_agg(key, jsonb_build_array(value -> 'p', value -> 's')) from jsonb_each(s.partita #> '{_,tiri}'))),
      '_', (s.partita -> '_') || jsonb_build_object('mostrato', v_adesso));
  else
    -- niente di nuovo da mostrare: si annota senza alzare `ver`, i telefoni non riscaricano la vista a ogni tiro
    update capodanno.tavolo set partita = s.partita where id = 1;
    return jsonb_build_object('ok', true);
  end if;
  s := capodanno.salva(s);
  return jsonb_build_object('ok', true);
exception when others then return capodanno.guasto('tira', sqlerrm);
end $$;

-- La mossa di una sfida. Si puo' ripetere: vale la prima (mestolo: testa fuori, poi nascosto, e non si torna su).
-- Nel ritmo, durante l'esito, il migliore sceglie qui il suono del colpo in piu'.
create or replace function public.sfida(p_token text default null, p_giro text default null, p_valore text default null, p_t text default null)
returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare s capodanno.tavolo; v_io uuid; v text; v_adesso bigint; v_valore int := capodanno.in_intero(p_valore); v_t int := capodanno.in_intero(p_t); v_ora int; v_gioco text; v_max int; v_prima jsonb;
begin
  s := capodanno.apri();
  v_io := capodanno.chi(p_token);
  if v_io is null then return capodanno.errore('token', 'Scegli di nuovo il tuo avatar'); end if;
  v := v_io::text;
  v_adesso := capodanno.adesso();
  s := capodanno.vivi(s, v_io, v_adesso);
  v_gioco := s.partita ->> 'gioco';
  if s.pausa or p_giro is distinct from (s.partita ->> 'n') || '.' || (s.partita #>> '{sfida,giro}')
     or not (s.fase in ('sfida', 'sfida_voto') or (s.fase = 'sfida_esito' and v_gioco = 'ritmo' and s.partita #>> '{sfida,esito,migliore}' = v)) then
    return capodanno.errore('fase', case when s.pausa then 'Il gioco è in pausa' else 'Troppo tardi!' end);
  end if;
  if s.fase = 'sfida_voto' then null;  -- al voto partecipa tutta la lobby, anche chi guarda
  elsif not s.partita -> 'cerchio' ? v or s.partita #> '{_,fuori}' ? v then return capodanno.errore('fase', 'Non sei in gioco'); end if;
  if s.fase = 'sfida_voto' and v_gioco = 'disegno' and v_valore is not null and s.partita #>> array['_', 'mostra', v_valore::text] = v then return capodanno.errore('dati', 'Il tuo non vale!'); end if;
  v_max := case when s.fase = 'sfida_voto' and v_gioco = 'disegno' then (s.partita #>> '{disegno,quanti}')::int - 1 when s.fase in ('sfida_esito', 'sfida_voto') then 1 when v_gioco = 'quiz' then 4 when v_gioco = 'bandiere' then (s.partita #>> '{sfida,dati,colori}')::int - 1 when v_gioco = 'frecce' then 3 when v_gioco = 'ritmo' then 10000 else 1 end;
  if v_valore is null or v_valore not between 0 and v_max then return capodanno.errore('dati', 'Mossa non valida'); end if;
  if v_gioco <> 'ritmo' then  -- il momento lo dice il telefono, ma al massimo un secondo e mezzo prima dell'arrivo
    v_ora := v_adesso - s.fase_inizio;
    v_t := greatest(0, v_ora - 1500, least(coalesce(v_t, v_ora), v_ora));
  end if;
  v_prima := s.scelte -> v;
  if v_prima is null or (v_gioco = 'mestolo' and (v_prima ->> 'v')::int = 1 and v_valore = 0) then
    s.scelte := s.scelte || jsonb_build_object(v, jsonb_build_object('v', v_valore, 't', coalesce(v_t, 0)));
    s := capodanno.salva(capodanno.avanza(capodanno.ricalcola(s, v_adesso), v_adesso));
  end if;
  return jsonb_build_object('ok', true);
exception when others then return capodanno.guasto('sfida', sqlerrm);
end $$;

-- Corsa: dove sta il cavallo secondo il telefono, p_gara = [t, x, v, saltoX, urtoX, segni, arrivo o null], t in ms dal VIA. Si puo' ripetere.
create or replace function public.corri(p_token text default null, p_giro text default null, p_gara jsonb default null)
returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare s capodanno.tavolo; v_io uuid; v text; v_adesso bigint; v_ora numeric; v_t numeric; v_x numeric; v_lunga numeric; v_arrivo numeric; v_gara jsonb; v_nuovo boolean := false; v_mancano int;
begin
  s := capodanno.apri();
  v_io := capodanno.chi(p_token);
  if v_io is null then return capodanno.errore('token', 'Scegli di nuovo il tuo avatar'); end if;
  v := v_io::text;
  v_adesso := capodanno.adesso();
  s := capodanno.vivi(s, v_io, v_adesso);
  if s.pausa or s.fase <> 'sfida' or s.partita ->> 'gioco' <> 'corsa' or p_giro is distinct from (s.partita ->> 'n') || '.' || (s.partita #>> '{sfida,dati,seme}') then
    return capodanno.errore('fase', case when s.pausa then 'Il gioco è in pausa' else 'Troppo tardi!' end);
  end if;
  if not s.partita -> 'cerchio' ? v or s.partita #> '{_,fuori}' ? v then return capodanno.errore('fase', 'Non sei in gioco'); end if;
  if jsonb_typeof(p_gara) is distinct from 'array' or jsonb_array_length(p_gara) <> 7
     or exists (select 1 from jsonb_array_elements(p_gara) with ordinality e(x, o) where (jsonb_typeof(x) <> 'number' and not (o = 7 and jsonb_typeof(x) = 'null')) or length(x::text) > 24) then
    return capodanno.errore('dati', 'Corsa non valida');
  end if;
  v_lunga := (s.partita #>> '{sfida,dati,lunga}')::numeric;
  v_ora := v_adesso - s.fase_inizio - (s.partita #>> '{sfida,dati,da}')::numeric;
  -- il telefono dice dove sta, ma nessun cavallo fa piu' di 21 metri al secondo
  v_t := least(greatest((p_gara ->> 0)::numeric, v_ora - 6000), v_ora);
  v_x := round(greatest(0, least((p_gara ->> 1)::numeric, v_lunga, 21 * greatest(0, v_t) / 1000 + 1)), 2);
  if v_t >= coalesce((s.partita #>> array['_', 'gare', v, '0'])::numeric, -1e9) and v_x >= coalesce((s.partita #>> array['_', 'gare', v, '1'])::numeric, 0) then
    v_gara := jsonb_build_array(round(v_t), v_x, round(greatest(0, least(21, (p_gara ->> 2)::numeric)), 2), round(greatest(-99, least(9999, (p_gara ->> 3)::numeric)), 2),
      round(greatest(-99, least(9999, (p_gara ->> 4)::numeric)), 2), round(greatest(0, least(15, (p_gara ->> 5)::numeric)))::int);
    s.partita := jsonb_set(s.partita, array['_', 'gare', v], v_gara);
  end if;
  if jsonb_typeof(p_gara -> 6) = 'number' and v_x >= v_lunga - 0.5 and not s.partita #> '{corsa,tempi}' ? v then
    v_arrivo := round(least(v_ora, greatest((p_gara ->> 6)::numeric, v_ora - 6000, v_lunga / 21 * 1000)));
    s.partita := jsonb_set(s.partita, array['corsa', 'tempi', v], to_jsonb(v_arrivo)); v_nuovo := true;
    select count(*) into v_mancano from unnest(capodanno.lista(s.partita -> 'cerchio')) c(id) join capodanno.giocatore g on g.id = c.id::uuid
      where g.online and not s.partita #> '{corsa,tempi}' ? c.id and not s.partita #> '{_,fuori}' ? c.id;
    s.fase_fine := least(s.fase_fine, v_adesso + capodanno.dur(case when v_mancano = 0 then 'corsa_fine' else 'corsa_coda' end));
    s.scadenza := s.fase_fine;
  end if;
  if v_nuovo or v_adesso - (s.partita #>> '{_,mostrato}')::bigint >= 300 then
    s.partita := jsonb_set(jsonb_set(s.partita, '{corsa,gare}', s.partita #> '{_,gare}'), '{_,mostrato}', to_jsonb(v_adesso));
    s := capodanno.salva(s);
  else  -- si annota senza alzare `ver`
    update capodanno.tavolo set partita = s.partita where id = 1;
  end if;
  return jsonb_build_object('ok', true);
exception when others then return capodanno.guasto('corri', sqlerrm);
end $$;

-- Il capolavoro: p_cosa 'tema' (chi sceglie, p_dato = testo; vuoto = l'idea proposta), 'disegno' (p_dato = immagine, si puo' rimandare), 'finito', 'riapri'.
create or replace function public.disegna(p_token text default null, p_giro text default null, p_cosa text default null, p_dato text default null)
returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare s capodanno.tavolo; v_io uuid; v text; v_adesso bigint; v_tema text;
begin
  if p_cosa is null or p_cosa not in ('tema', 'disegno', 'finito', 'riapri') then return capodanno.errore('dati', 'Comando sconosciuto'); end if;
  if p_cosa = 'disegno' and not coalesce(length(p_dato) <= 700000 and substr(p_dato, 1, 40) ~ '^data:image/(png|jpeg);base64,' and substr(p_dato, position(',' in p_dato) + 1) ~ '^[A-Za-z0-9+/]+={0,2}$', false) then
    return capodanno.errore('dati', 'Disegno non valido');
  end if;
  s := capodanno.apri();
  v_io := capodanno.chi(p_token);
  if v_io is null then return capodanno.errore('token', 'Scegli di nuovo il tuo avatar'); end if;
  v := v_io::text;
  v_adesso := capodanno.adesso();
  s := capodanno.vivi(s, v_io, v_adesso);
  if s.partita ->> 'gioco' is distinct from 'disegno' or s.fase <> (case when p_cosa = 'tema' then 'sfida_tema' else 'sfida' end) or (s.pausa and p_cosa <> 'disegno')
     or p_giro is distinct from (s.partita ->> 'n') || '.' || (s.partita #>> '{sfida,giro}') then
    return capodanno.errore('fase', case when s.pausa then 'Il gioco è in pausa' else 'Troppo tardi!' end);
  end if;
  if not s.partita -> 'cerchio' ? v or s.partita #> '{_,fuori}' ? v then return capodanno.errore('fase', 'Non sei in gioco'); end if;
  if p_cosa = 'tema' then
    if s.partita #>> '{disegno,sceglie}' is distinct from v then return capodanno.errore('fase', 'Non tocca a te'); end if;
    v_tema := btrim(regexp_replace(regexp_replace(normalize(left(p_dato, 200), NFC), '[\s\u00A0\u2000-\u200A\u2028\u2029\u202F\u3000]+', ' ', 'g'), '[\u0001-\u001F\u007F-\u009F\u00AD\u200B\u200E\u200F\u202A-\u202E\u2060-\u206F\uFEFF]', '', 'g'));
    s := capodanno.salva(capodanno.avanza(capodanno.disegno_parte(s, nullif(btrim(left(v_tema, 60)), ''), v_adesso), v_adesso));
  elsif p_cosa = 'disegno' then
    insert into capodanno.disegni (giro, id, immagine) values ((s.partita #>> '{sfida,giro}')::int, v_io, p_dato) on conflict (giro, id) do update set immagine = excluded.immagine;
  else
    s.scelte := case when p_cosa = 'finito' then s.scelte || jsonb_build_object(v, '{"v":1}'::jsonb) else s.scelte - v end;
    s := capodanno.salva(capodanno.avanza(capodanno.ricalcola(s, v_adesso), v_adesso));
  end if;
  return jsonb_build_object('ok', true);
exception when others then return capodanno.guasto('disegna', sqlerrm);
end $$;

-- Un disegno della galleria, dal voto in poi. Chi l'ha fatto si scopre solo nell'esito.
create or replace function public.disegno(p_festa text default null, p_giro text default null, p_numero text default null)
returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare v text;
begin
  if not capodanno.festa_ok(p_festa) then return capodanno.errore('festa', 'Il codice della festa non è giusto'); end if;
  select d.immagine into v from capodanno.disegni d, capodanno.tavolo t
    where t.partita ->> 'n' = split_part(p_giro, '.', 1) and d.giro = capodanno.in_intero(split_part(p_giro, '.', 2)) and d.numero = capodanno.in_intero(p_numero);
  if v is null then return capodanno.errore('dati', 'Disegno non trovato'); end if;
  return jsonb_build_object('ok', true, 'immagine', v);
exception when others then return capodanno.guasto('disegno', sqlerrm);
end $$;

create or replace function public.premio(p_token text default null, p_tipo text default null, p_bersaglio text default null)
returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare s capodanno.tavolo; v_io uuid; v_adesso bigint; v_b uuid := capodanno.in_uuid(p_bersaglio);
begin
  s := capodanno.apri();
  v_io := capodanno.chi(p_token);
  if v_io is null then return capodanno.errore('token', 'Scegli di nuovo il tuo avatar'); end if;
  v_adesso := capodanno.adesso();
  s := capodanno.vivi(s, v_io, v_adesso);
  if coalesce(p_tipo, '') not in ('acqua', 'ruba') then return capodanno.errore('dati', 'Scegli il premio'); end if;
  if s.fase = 'premio_scena' and s.partita ->> 'vincitore' = v_io::text and s.partita #>> '{premio,tipo}' = p_tipo then
    return jsonb_build_object('ok', true);  -- doppio tocco
  end if;
  if s.pausa then return capodanno.errore('fase', 'Il gioco è in pausa'); end if;
  if s.fase <> 'premio' or s.partita ->> 'vincitore' is distinct from v_io::text then
    return capodanno.errore('fase', 'Non è il momento di scegliere il premio');
  end if;
  if p_tipo = 'acqua' then
    if (select cuori from capodanno.giocatore where id = v_io) >= 3 then return capodanno.errore('cuori', 'Hai già tre cuori'); end if;
    v_b := null;
  elsif v_b is null or v_b = v_io or not exists (select 1 from capodanno.giocatore where id = v_b and dentro and cuori > 0)
      or (s.partita ->> 'gioco' = 'fune' and not s.partita -> 'perdenti' ? v_b::text) then
    return capodanno.errore('bersaglio', 'Scegli qualcuno che ha almeno un cuore');
  end if;
  s := capodanno.salva(capodanno.scena(s, p_tipo, v_b, v_adesso));
  return jsonb_build_object('ok', true);
exception when others then return capodanno.guasto('premio', sqlerrm);
end $$;

create or replace function public.bevuto(p_token text default null)
returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare s capodanno.tavolo; v_io uuid;
begin
  s := capodanno.apri();
  v_io := capodanno.chi(p_token);
  if v_io is null then return capodanno.errore('token', 'Scegli di nuovo il tuo avatar'); end if;
  s := capodanno.vivi(s, v_io, capodanno.adesso());
  update capodanno.giocatore set cuori = 3, shot = shot + 1 where id = v_io and cuori = 0;
  if not found then return capodanno.errore('cuori', 'Non devi bere: hai ancora dei cuori'); end if;
  s.ver := s.ver + 1;
  s := capodanno.salva(s);
  return jsonb_build_object('ok', true);
exception when others then return capodanno.guasto('bevuto', sqlerrm);
end $$;

create or replace function public.host(p_chiave text default null, p_azione text default null, p_dati jsonb default null)
returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare
  s capodanno.tavolo; v_adesso bigint; v_id uuid; v_int int; v_bool boolean; v_n int; v_ids text[]; v_perde text; v_gioco text; v_meta int;
  d jsonb := case when jsonb_typeof(p_dati) = 'object' then p_dati else '{}'::jsonb end;
  fatto constant jsonb := '{"ok":true}';
begin
  if not coalesce((select chiave_hash = encode(sha256(convert_to(p_chiave, 'UTF8')), 'hex') from capodanno.config where id = 1), false) then
    return capodanno.errore('host', 'Chiave host sbagliata');
  end if;
  if p_azione = 'verifica' then return fatto; end if;
  if p_azione = 'elenco' then
    v_adesso := capodanno.adesso();
    return jsonb_build_object('ok', true, 'avatar', coalesce((
      select jsonb_agg(jsonb_build_object('id', a.id, 'nick', a.nick, 'sesso', a.sesso, 'foto_ver', a.foto_ver,
          'occupato', capodanno.occupato(g, v_adesso, capodanno.dur('attivo')), 'nascosto', a.nascosto, 'in_lobby', g.dentro,
          'online', g.online, 'cuori', g.cuori, 'shot', g.shot) order by lower(a.nick), a.id)
        from capodanno.avatar a join capodanno.giocatore g on g.id = a.id where not a.cancellato), '[]'));
  end if;
  if p_azione is null or p_azione not in ('avvia', 'annulla', 'pausa', 'riprendi', 'salta', 'elimina', 'caccia', 'libera', 'nascondi',
      'cancella', 'cuori', 'shot', 'bevuto', 'bevuto_tutti', 'blocca', 'impostazioni', 'nuova_serata', 'rispiega') then
    return capodanno.errore('dati', 'Comando sconosciuto');
  end if;

  s := capodanno.apri();
  v_adesso := capodanno.adesso();

  -- le due vie d'uscita non passano dall'avanzamento: funzionano anche se qualcosa si e' incastrato
  if p_azione = 'annulla' then
    if s.fase in ('vincitore', 'premio') then  -- i cuori erano gia' stati tolti: si restituiscono
      update capodanno.giocatore set cuori = cuori + 1 where cuori < 3 and id = any (capodanno.lista(s.partita #> '{_,tolti}')::uuid[]);
    end if;
    if s.fase <> 'lobby' then s := capodanno.salva(capodanno.in_lobby(s, v_adesso)); end if;
    return fatto;
  elsif p_azione = 'nuova_serata' then
    s := capodanno.in_lobby(s, v_adesso);
    update capodanno.giocatore set dentro = false, token = null, token_usato = false, online = false, visto = 0, cuori = 3, shot = 0;
    update capodanno.config set regole_dette = false where id = 1;
    s.bloccata := false; s.ver := s.ver + 1;
    s := capodanno.salva(s);
    return fatto;
  end if;

  s := capodanno.vivi(s, null, v_adesso);

  if p_azione in ('elimina', 'caccia', 'libera', 'nascondi', 'cancella', 'cuori', 'shot', 'bevuto') then
    select a.id into v_id from capodanno.avatar a where a.id = capodanno.in_uuid(d ->> 'id') and not a.cancellato;
    if not found and p_azione = 'elimina' then  -- un avatar appena cancellato puo' essere ancora nel cerchio
      return capodanno.errore('bersaglio', 'Non è in gioco');
    elsif not found then return capodanno.errore('dati', 'Avatar non trovato'); end if;
  end if;
  v_int := capodanno.in_intero(d ->> 'valore');
  v_bool := case d ->> 'valore' when 'true' then true when 'false' then false end;

  case p_azione
    when 'avvia' then
      if s.fase <> 'lobby' then return capodanno.errore('fase', 'C''è già una partita in corso'); end if;
      v_gioco := coalesce(d ->> 'gioco', '007');
      if v_gioco not in ('007', 'fune', 'bandiere', 'frecce', 'mestolo', 'ritmo', 'quiz', 'corsa', 'disegno') then return capodanno.errore('dati', 'Gioco sconosciuto'); end if;
      if coalesce(d ->> 'forza', '') <> 'true' and exists (select 1 from capodanno.giocatore where dentro and online and cuori = 0) then
        return capodanno.errore('shot', 'Qualcuno deve ancora bere lo shot');
      end if;
      -- gioca chi si vede in lobby: chi e' andato via col telefono spento resta spettatore
      select array_agg(g.id::text order by random()) into v_ids from capodanno.giocatore g
        where g.dentro and g.cuori > 0 and g.token is not null and g.online;
      if coalesce(cardinality(v_ids), 0) < 2 then return capodanno.errore('pochi', 'Servono almeno due giocatori collegati'); end if;
      if v_gioco = 'disegno' and cardinality(v_ids) < 3 then return capodanno.errore('pochi', 'Per disegnare servono almeno tre giocatori'); end if;
      if v_gioco = 'quiz' and (select count(*) from (select 1 from capodanno.quiz group by topic having count(*) >= 3) q) < 2 then return capodanno.errore('dati', 'Mancano le domande del quiz'); end if;
      s.n := s.n + 1;
      s.partita := jsonb_build_object('n', s.n, 'gioco', v_gioco, 'turno', 0, 'scudi_rotti', false, 'cerchio', to_jsonb(v_ids),
        'stato', (select jsonb_object_agg(x, '{"vivo":true,"colpi":0,"kill":0,"scelto":false}'::jsonb) from unnest(v_ids) x),
        'esito', null, 'duello', null, 'vincitore', null, 'perdenti', null, 'premio', null,
        '_', '{"sonno":{},"senza_morti":0,"fuori":[],"eliminati":[],"primi":[]}'::jsonb);
      if v_gioco = 'fune' then
        -- v_ids e' gia' mescolato: meta' di qua e meta' di la'; se sono dispari, chi ha uno in piu' lo decide il caso
        v_meta := (cardinality(v_ids) + case when random() < 0.5 then 0 else 1 end) / 2;
        s.partita := s.partita || jsonb_build_object('squadre', jsonb_build_object('a', to_jsonb(v_ids[1:v_meta]), 'b', to_jsonb(v_ids[v_meta + 1:])),
          'fune', '{"manche":0,"vinte":{"a":0,"b":0},"brano":null,"seme":null,"pos":0,"tiri":{},"vince":null}'::jsonb,
          '_', (s.partita -> '_') || '{"tiri":{},"somma":{},"mostrato":0}'::jsonb);
      elsif v_gioco <> '007' then
        s.partita := s.partita || jsonb_build_object('sfida', null, '_', (s.partita -> '_') || '{"vuote":0,"segreto":null}'::jsonb);
        if v_gioco = 'quiz' then s.partita := s.partita || '{"quiz":{"topics":[],"topic":null,"votato":null,"fatti":[],"punti":{},"giuste":{},"ordine":null}}'::jsonb; end if;
        if v_gioco = 'disegno' then
          s.partita := s.partita || '{"disegno":{"sceglie":null,"scelti":[],"tema":null,"quanti":0,"punti":{},"meglio":{},"ordine":null}}'::jsonb;
          delete from capodanno.disegni where true;
        end if;
      end if;
      -- al primo gioco della serata si spiegano cuori e shot
      update capodanno.config set regole_dette = true where id = 1 and not regole_dette;
      if found then s := capodanno.fase(s, 'benvenuto', v_adesso, capodanno.dur('benvenuto'));
      else s := capodanno.comincia(s, v_adesso); end if;

    when 'pausa' then
      if s.fase = 'lobby' then return capodanno.errore('fase', 'Non c''è nessuna partita'); end if;
      if not s.pausa then s.pausa := true; s.pausa_da := v_adesso; end if;
    when 'riprendi' then
      if s.fase = 'lobby' then return capodanno.errore('fase', 'Non c''è nessuna partita'); end if;
      if s.pausa then
        s.pausa := false;
        if s.fase in ('duello_passi', 'duello_attesa') then
          s := capodanno.duello(s, v_adesso, (s.partita #>> '{duello,giro}')::int);
        elsif s.fase = 'fune' then  -- la musica non si riprende a meta': la manche ricomincia da capo
          s := capodanno.fune_via(s, v_adesso, (s.partita #>> '{fune,manche}')::int);
        elsif s.fase = 'sfida' and s.partita ->> 'gioco' <> 'disegno' then  -- il giro ricomincia, con una domanda nuova
          s := capodanno.sfida_parte(s, v_adesso);
        else
          s.fase_inizio := s.fase_inizio + v_adesso - s.pausa_da;
          s.fase_fine := s.fase_fine + v_adesso - s.pausa_da;
          s.scadenza := s.scadenza + v_adesso - s.pausa_da;
          s := capodanno.ricalcola(s, v_adesso);
        end if;
        s.pausa_da := null;
      end if;
    when 'salta' then
      if s.fase = 'lobby' then return capodanno.errore('fase', 'Non c''è nessuna partita'); end if;
      s := capodanno.passo(s, v_adesso);

    when 'elimina' then
      if s.fase not in ('benvenuto', 'raduno', 'scelta', 'esito', 'duello_passi', 'duello_attesa', 'squadre', 'fune_via', 'fune', 'fune_esito', 'sfida_via', 'sfida_tema', 'sfida', 'sfida_esito', 'sfida_voto', 'sfida_podio') then
        return capodanno.errore('fase', 'Adesso non si può eliminare nessuno');
      end if;
      if not s.partita -> 'cerchio' ? v_id::text then return capodanno.errore('bersaglio', 'Non è in gioco'); end if;
      s := capodanno.fuori(s, v_id, v_adesso);
    when 'caccia' then
      if exists (select 1 from capodanno.giocatore where id = v_id and dentro) then s := capodanno.congeda(s, v_id, v_adesso); end if;
    when 'libera' then
      update capodanno.giocatore set token = null, token_usato = false, online = false, visto = 0 where id = v_id and token is not null;
      if found then s.ver := s.ver + 1; s := capodanno.ricalcola(s, v_adesso); end if;
    when 'cancella' then
      s := capodanno.congeda(s, v_id, v_adesso);
      update capodanno.avatar set cancellato = true where id = v_id;
      if s.fase = 'lobby' then delete from capodanno.avatar where cancellato; end if;
    when 'nascondi' then
      if v_bool is null then return capodanno.errore('dati', 'Valore non valido'); end if;
      update capodanno.avatar set nascosto = v_bool where id = v_id;

    when 'cuori' then
      if v_int is null or v_int not between 0 and 3 then return capodanno.errore('dati', 'I cuori vanno da 0 a 3'); end if;
      update capodanno.giocatore set cuori = v_int where id = v_id;
      s.ver := s.ver + 1;
    when 'shot' then
      if v_int is null or v_int not between 0 and 999 then return capodanno.errore('dati', 'Numero di shot non valido'); end if;
      update capodanno.giocatore set shot = v_int where id = v_id;
      s.ver := s.ver + 1;
    when 'bevuto' then
      update capodanno.giocatore set cuori = 3, shot = shot + 1 where id = v_id and cuori = 0;
      if not found then return capodanno.errore('cuori', 'Non deve bere: ha ancora dei cuori'); end if;
      s.ver := s.ver + 1;
    when 'bevuto_tutti' then
      update capodanno.giocatore set cuori = 3, shot = shot + 1 where dentro and cuori = 0;
      if found then s.ver := s.ver + 1; end if;

    when 'blocca' then
      if v_bool is null then return capodanno.errore('dati', 'Valore non valido'); end if;
      s.bloccata := v_bool;
    when 'rispiega' then
      update capodanno.config set regole_dette = false where id = 1;
    when 'impostazioni' then
      v_perde := d ->> 'perde'; v_n := capodanno.in_intero(d ->> 'secondi_turno');
      if (d ? 'perde' and coalesce(v_perde, '') not in ('tutti', 'primo'))
         or (d ? 'secondi_turno' and (v_n is null or v_n not between 3 and 15)) then
        return capodanno.errore('dati', 'Impostazione non valida');
      end if;
      s.perde := coalesce(v_perde, s.perde); s.secondi_turno := coalesce(v_n, s.secondi_turno);
  end case;

  s := capodanno.salva(capodanno.avanza(s, v_adesso));
  return fatto;
exception when others then return capodanno.guasto('host ' || coalesce(left(p_azione, 40), ''), sqlerrm);
end $$;

-- ---------------------------------------------------------------- permessi: ai telefoni solo le RPC

revoke all on all tables in schema capodanno from public, anon, authenticated;
revoke all on all sequences in schema capodanno from public, anon, authenticated;
revoke all on all functions in schema capodanno from public, anon, authenticated;
revoke all on schema capodanno from public, anon, authenticated;

do $$
declare f text;
begin
  foreach f in array array['stato(text,text,text)', 'crea_avatar(text,text,text,text,text,text,text,text)', 'lista_avatar(text)',
    'foto(text,text)', 'entra(text,text,text)', 'esci(text)', 'scegli(text,text,text,text)', 'spara_duello(text,text)', 'tira(text,text,text,text,text)', 'sfida(text,text,text,text)', 'corri(text,text,jsonb)', 'disegna(text,text,text,text)', 'disegno(text,text,text)',
    'premio(text,text,text)', 'bevuto(text)', 'host(text,text,jsonb)'] loop
    execute 'revoke all on function public.' || f || ' from public';
    execute 'grant execute on function public.' || f || ' to anon, authenticated';
  end loop;
end $$;

notify pgrst, 'reload schema';
