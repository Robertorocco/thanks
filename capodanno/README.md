# Gioco di Capodanno

- `avatar/`: pagina per creare il proprio avatar · `index.html` + `telefono/`: il telefono di chi gioca (e dell'host) · `tv/`: la schermata della TV
- `comune/`: collegamento al database, avatar, stile · `supabase/capodanno.sql`: tutto il server di gioco
- `test/`: `node test/server.mjs 8787 --avatar=15 --bot=14` per provare tutto in locale; `node --test test/regole.test.mjs`; `node test/carico.mjs`
- `SPEC.md`: regole e contratto tecnico

Il codice festa e la chiave host non stanno nel repo: arrivano dal link.
