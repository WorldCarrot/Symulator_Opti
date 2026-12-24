# Wspólne wyścigi (próba)

Trener zakłada wyścig na stronie `/trener`, dzieci wchodzą przez link i wybierają numer łódki, trener naciska „Start”.
Zwykła gra w głównym folderze nie korzysta z niczego, co jest tutaj.

- `serwer.js`: serwer w Cloudflare (Worker i Durable Object, jeden pokój = jeden obiekt). Ustawienia są w `../wrangler.jsonc`.
- `gra/`: kopia Symulatora V17 z małymi zmianami w `game.js`, `sim.js` i `index.html` oraz nowe pliki: `online.js` (gracz), `trener.*`, `lacze.js` (połączenie, wspólny wiatr), `flota.js` (łódki innych), `boty.js` (łódki programu), `akwen.js` (gdzie wolno postawić boję i start; tworzy go `testy/akwen.mjs`).
- `gra/mapa.js` (akwen z góry w panelu), `gra/analiza.js` (gdzie łódka straciła i zyskała czas), `gra/zapisy.js` (zapis wyścigów w przeglądarce trenera i ekran analizy). Serwer nie przechowuje tras.
- Szkwały (`Sim.szkwaly` w `sim.js`) zależą tylko od ziarna i czasu wyścigu, więc wszyscy widzą te same.
- `testy/analiza.mjs`: sprawdza analizę bez serwera.
- `testy/proba.mjs`: próba obciążenia, `node wyscigi/testy/proba.mjs ADRES 20 rumpel 1`, a z `wlasna` zamiast `rumpel` na trasie ułożonej przez trenera.
- `testy/zasady.mjs`: zasady lobby i hasła. Oba testy biorą hasło ze zmiennej `TRENER_HASLO`.

Hasło trenera to sekret `TRENER_HASLO` w Cloudflare (Worker, Settings, Variables and Secrets). Repozytorium jest publiczne, więc hasła nie wolno tu wpisywać.

Uruchomienie u siebie: wpisz `TRENER_HASLO=…` do pliku `.dev.vars` (git go pomija) i uruchom `npx wrangler dev`. Po połączeniu repozytorium z Cloudflare każda zmiana w `main` wdraża się sama (`npx wrangler deploy`).
