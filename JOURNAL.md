# Journal — mattiabestiaccia.github.io

Registro append-only delle decisioni di questo repository: le voci non si riscrivono né si cancellano. Le modifiche sostanziali (scope, architettura, capability, processo) richiedono una voce nello stesso commit.

## 2026-10-25 — Journal aperto

Journal aperto il 2026-10-25 (agent-setup#522): da qui le decisioni del repo si registrano in questo file, una voce datata per decisione, aggiunta in fondo.

## 2026-12-24 — Sito rifatto da zero e spostato su GitHub Pages

Il sito racconta un agentic engineer, in una pagina sola con timeline, tema chiaro e scuro, sei lingue e otto dialetti. Escono Tailwind, i componenti e i progetti del sito precedente; entrano CSS semplice, testi in `src/i18n` e fatti in `src/data/site.json`. La pubblicazione passa da Vercel a GitHub Pages, con un workflow che pubblica a ogni push su `main`.

Il repository riparte da qui con una storia nuova: contiene solo il sito attuale.

## 2026-12-24 — Notizie di sicurezza da Notion

GitHub Actions interroga ogni ora il database Notion con una chiave di sola lettura. Il sito pubblica nella sezione Cyber news tutte le voci, tranne quelle con la spunta «Non pubblicare», dopo aver filtrato il testo e copiato le immagini.

Le notizie restano fuori da git. Mettere la spunta le ritira alla ricostruzione successiva. Se Notion non risponde, resta online l'ultima versione pubblicata.

## 2026-12-24 — Approfondimenti e notizie «Falle e toppe»

L'indice ha due rami, Mattia e Approfondimenti, in una cornice comune. Nella pagina principale la timeline termina a Studi. Approfondimenti raccoglie le pagine delle notizie per tema e la pagina Guide e tutorial.

«Falle e toppe» mostra le notizie dell'ultimo giorno disponibile con titolo e riassunto lungo la timeline. Ogni giorno precedente si apre dalla propria riga. La ricerca tollera errori di battitura, non usa nuove dipendenze e carica al bisogno un indice del testo già pubblico.

Gli indirizzi delle singole notizie restano `/posts/cyber-news/<id>/`. Il vecchio indirizzo della raccolta rimanda a `/it/news/cybersecurity/`.
