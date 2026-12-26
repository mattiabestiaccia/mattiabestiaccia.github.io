# AGENTS.md

Guida per gli agenti che lavorano su questo repository: il sito personale di Mattia Bruscia, <https://p1-10841.github.io>.

## Comandi

```bash
npm ci                  # dipendenze dal lockfile
npm run dev             # http://localhost:4321, bozze visibili
npm run build           # sito statico in dist/
npm run preview         # serve dist/
npm test                # prove dello script di Notion, della ricerca e dei tasti
```

Le prove automatiche coprono lo script di Notion, la ricerca nelle notizie e i tasti (`npm test`). Per il resto la prova è `npm run build`, poi la pagina guardata nel browser (computer e telefono, tema chiaro e scuro).

## Pubblicazione

`.github/workflows/site.yml` costruisce il sito a ogni PR senza le notizie e lo pubblica su GitHub Pages dopo una build riuscita su `main`. Il repository è pubblico e **unire in `main` avvia la pubblicazione**.

## Com'è fatto

Astro 5 statico, CSS semplice, nessun framework per l'interfaccia.

| Che cosa | Dove |
|---|---|
| La cornice della pagina principale e degli approfondimenti | `src/components/Shell.astro` |
| La pagina principale, uguale in tutte le lingue | `src/components/Home.astro` |
| Gli approfondimenti: notizie di un tema, guide | `src/components/News.astro`, `Guides.astro` |
| Fatti: link, date, ruoli, progetti, pubblicazioni, letture | `src/data/site.json` |
| Testi, un file per lingua con le stesse chiavi | `src/i18n/*.json` |
| Elenco delle lingue e indirizzi | `src/lib/languages.ts` |
| Immagini a pixel delle lingue, lettere dei titoli | `src/data/emblems.json`, `src/data/letters.json` |
| Archivio delle immagini a pixel dei temi (`ThemeImage.astro` le disegna) | `src/data/themes.json` |
| Colori dei due temi e tutto lo stile | `src/styles/global.css` |
| Post manuali, video, riferimenti | `src/content/posts/*.md` |
| CV scaricabile: italiano per l'italiano e i dialetti, inglese per il resto | `public/CV-Mattia-Bruscia-IT.pdf`, `-EN.pdf` |
| Nota sulla privacy | `src/pages/privacy.astro` |

Script nel browser, in `src/lib/`: `page.ts` (indice, frecce, timeline), `fish.ts` (il pesce palla), `glitch.ts` (il nome e i titoli: un effetto diverso a ogni visita), `portrait.ts` (il ritratto che si spaventa), `gaze.ts` (il ritratto che segue il mouse, batte le palpebre, muove le sopracciglia, ogni tanto si addormenta e si agita quando il puntatore è vicino), `typing.ts` (la scrittura da terminale), `controls.ts` (tema, lingua, modulo), `news.ts` e `search.js` (la ricerca nelle notizie, che tollera errori di battitura), `keys.ts` e `keymap.js` (i tasti in stile Neovim: un tasto nuovo entra in `keymap.js`, con la sua prova, e nella guida `Keys.astro`). `rail.ts` disegna la timeline in build.

## Regole

- **Un testo nuovo dell'interfaccia comune** entra in tutti i file di `src/i18n/`. Nei dialetti le descrizioni di lavori e progetti restano in italiano.
- **Una riga nuova** nella timeline della pagina principale, che finisce agli studi, chiede una voce in `track`, in `Home.astro`, nello stesso ordine: una corsia (`w`, `r`, `p`) disegna un nodo, `null` nessuno.
- **I dialetti** hanno `noindex` e stanno fuori dalla sitemap: il filtro è in `astro.config.mjs`.
- **Movimento**: ogni animazione rispetta `prefers-reduced-motion`.
- **Senza JavaScript** la pagina si legge per intero.

## Aggiungere un post

Un file Markdown in `src/content/posts/`; i campi sono in `src/content.config.ts`. Con `kind: guide` va in Guide e tutorial. Con `url` la voce rimanda fuori (video, articolo); senza, ha la sua pagina. Gli `example-*.md` sono modelli con `draft: true` e non vengono pubblicati.

## Notizie da Notion

Ogni ora `site.yml` lancia `scripts/notion.mjs`, che scarica tutte le voci tranne quelle con la casella «Non pubblicare» e ne fa post in `src/content/posts/<sezione>/`, fuori da git. Mettere la spunta toglie la notizia al giro dopo. Nessuno approva le notizie prima che escano: il filtro è l'unico controllo.

- **La pagina di un tema con notizie** è `/<lingua>/news/<topic>/`, senza il prefisso per l'inglese. Ogni notizia ha il suo indirizzo in `/posts/<sezione>/<id>/`. La ricerca legge `/posts/<sezione>/index.json`, scaricato al bisogno.
- **Link delle notizie**: titolo e riassunto portano alla fonte ufficiale; la scheda locale resta disponibile come link secondario. `sourceUrl` deriva dal campo Fonte ufficiale quando presente, altrimenti dal primo bollettino o fonte pubblica nel corpo filtrato. Lo stesso vale per tutte le newsletter e i risultati di ricerca.
- **Fonti utilizzate**: la pagina News ricava in build i domini e le organizzazioni GitHub/GitLab dai link HTML dei soli post pubblici, raggruppati per newsletter. Il numero è il conteggio degli articoli distinti che citano quella fonte; clic sul dominio apre la fonte, «Ultima citazione» apre il riferimento originale più recente. Nessun accesso aggiuntivo a Notion o a fonti esterne.
- **Il riassunto** viene dalla colonna «Riassunto», soggetta al filtro `hold`. Se è vuota, si saltano i titoli iniziali e si cerca il primo blocco dopo le eventuali immagini. Da quel blocco si prendono le prime frasi solo se è un paragrafo.
- **Una sezione nuova** è una voce in `src/data/notion.json`, con titolo, `topic` (l'indirizzo) e `topicName` (la voce dell'indice), `image` (un nome di `themes.json`) e `byline`, la firma in fondo a ogni notizia; la connessione Notion «Sito Brus» deve poter leggere quel database.
- **Magi System (aka Big 3)** raggruppa tre fonti Notion che condividono il topic `magi-system`; restano cartelle separate per gli articoli, con un indice e una ricerca comuni. Le immagini brand in `public/magi/` sono emblemi a 16×16 pixel; `cover.png` è la copertina originale fornita dal proprietario, mostrata in un banner orizzontale a piena larghezza, senza bordi, con resa pixelata e link «Avanti» alla rassegna. Cybersecurity usa la sua copertina orizzontale in `public/cyber/cover.png`; entrambe hanno titolo sovrapposto e data sotto il banner. Fonte ufficiale obbligatoria e verificata contro i domini/organizzazioni configurati; se manca la data di pubblicazione, si usa la data di rilevamento. Gli ID sono stabili e non espongono l’UUID della pagina Notion. Un campo `onboarding` temporaneo consente di non bloccare il resto del sito se la connessione di sola lettura a una nuova fonte non è ancora concessa: va rimosso appena verificata la connessione.
- **Escono le sezioni di `keep` e i sottotitoli datati al loro interno.** Il filtro accetta titoli, paragrafi, elenchi semplici, immagini isolate e codice. Un formato sconosciuto nel testo da pubblicare o un termine di `hold` nel titolo, nell'ID o nel testo da pubblicare ferma la voce. Il registro riporta l'ID della pagina e il motivo, senza testo della voce.
- **Per anticipare il ritiro di una notizia**, metti la spunta e avvia il workflow Site dalla scheda Actions sul ramo `main`.
- **La chiave** `NOTION_TOKEN` sta nei segreti di Actions, è di sola lettura e arriva solo al passo che scarica le notizie.
- GitHub spegne le corse a orario dopo 60 giorni senza attività nel repository: si riaccendono dalla scheda Actions.

## Messaggi

Il modulo invia a Formspree (indirizzo in `site.json`), che inoltra per email. Il piano gratuito accetta 50 invii al mese.
