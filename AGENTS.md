# AGENTS.md

Guida per gli agenti che lavorano su questo repository: il sito personale di Mattia Bruscia, <https://mattiabestiaccia.github.io>.

## Comandi

```bash
npm ci                  # dipendenze dal lockfile
npm run dev             # http://localhost:4321, bozze visibili
npm run build           # sito statico in dist/
npm run preview         # serve dist/
npm test                # prove dello script di Notion
```

Le prove automatiche coprono solo lo script di Notion (`npm test`). Per il resto la prova è `npm run build`, poi la pagina guardata nel browser (computer e telefono, tema chiaro e scuro).

## Pubblicazione

`.github/workflows/site.yml` costruisce il sito a ogni PR senza le notizie e lo pubblica su GitHub Pages dopo una build riuscita su `main`. Il repository è pubblico e **unire in `main` avvia la pubblicazione**.

## Com'è fatto

Astro 5 statico, CSS semplice, nessun framework per l'interfaccia.

| Che cosa | Dove |
|---|---|
| La pagina, uguale in tutte le lingue | `src/components/Home.astro` |
| Fatti: link, date, ruoli, progetti, pubblicazioni, letture | `src/data/site.json` |
| Testi, un file per lingua con le stesse chiavi | `src/i18n/*.json` |
| Elenco delle lingue e indirizzi | `src/lib/languages.ts` |
| Immagini a pixel delle lingue, lettere dei titoli | `src/data/emblems.json`, `src/data/letters.json` |
| Colori dei due temi e tutto lo stile | `src/styles/global.css` |
| Post manuali, video, riferimenti | `src/content/posts/*.md` |
| Nota sulla privacy | `src/pages/privacy.astro` |

Script nel browser, in `src/lib/`: `fish.ts` (il pesce palla), `glitch.ts` (il nome e i titoli: un effetto diverso a ogni visita), `portrait.ts` (il ritratto che si spaventa), `gaze.ts` (il ritratto che segue il mouse, batte le palpebre, muove le sopracciglia, ogni tanto si addormenta e si agita quando il puntatore è vicino), `typing.ts` (la scrittura da terminale), `controls.ts` (tema, lingua, modulo). `rail.ts` disegna la timeline in build.

## Regole

- **Un testo nuovo dell'interfaccia comune** entra in tutti i file di `src/i18n/`. Nei dialetti le descrizioni di lavori e progetti restano in italiano.
- **Una riga nuova** nella pagina chiede una voce in `track`, in `Home.astro`, nello stesso ordine: una corsia (`w`, `r`, `p`) disegna un nodo, `null` nessuno.
- **I dialetti** hanno `noindex` e stanno fuori dalla sitemap: il filtro è in `astro.config.mjs`.
- **Movimento**: ogni animazione rispetta `prefers-reduced-motion`.
- **Senza JavaScript** la pagina si legge per intero.

## Aggiungere un post

Un file Markdown in `src/content/posts/`; i campi sono in `src/content.config.ts`. Con `url` la voce rimanda fuori (video, articolo); senza, ha la sua pagina. Gli `example-*.md` sono modelli con `draft: true` e non vengono pubblicati.

## Notizie da Notion

Ogni ora `site.yml` lancia `scripts/notion.mjs`, che scarica tutte le voci tranne quelle con la casella «Non pubblicare» e ne fa post in `src/content/posts/<sezione>/`, fuori da git. Mettere la spunta toglie la notizia al giro dopo. Nessuno approva le notizie prima che escano: il filtro è l'unico controllo.

- **Una sezione nuova** è una voce in `src/data/notion.json`; la connessione Notion «Sito Brus» deve poter leggere quel database.
- **Escono le sezioni di `keep` e i sottotitoli datati al loro interno.** Il filtro accetta titoli, paragrafi, elenchi semplici, immagini isolate e codice. Un formato sconosciuto nel testo da pubblicare o un termine di `hold` nel titolo, nell'ID o nel testo da pubblicare ferma la voce. Il registro riporta l'ID della pagina e il motivo, senza testo della voce.
- **Per anticipare il ritiro di una notizia**, metti la spunta e avvia il workflow Site dalla scheda Actions sul ramo `main`.
- **La chiave** `NOTION_TOKEN` sta nei segreti di Actions, è di sola lettura e arriva solo al passo che scarica le notizie.
- GitHub spegne le corse a orario dopo 60 giorni senza attività nel repository: si riaccendono dalla scheda Actions.

## Messaggi

Il modulo invia a Formspree (indirizzo in `site.json`), che inoltra per email. Il piano gratuito accetta 50 invii al mese.
