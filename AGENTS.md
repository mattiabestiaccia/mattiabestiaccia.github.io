# AGENTS.md

Guida per gli agenti che lavorano su questo repository: il sito personale di Mattia Bruscia, <https://mattiabestiaccia.github.io>.

## Comandi

```bash
npm ci                  # dipendenze dal lockfile
npm run dev             # http://localhost:4321, bozze visibili
npm run build           # sito statico in dist/
npm run preview         # serve dist/
```

Non ci sono test automatici: la prova è `npm run build`, poi la pagina guardata nel browser (computer e telefono, tema chiaro e scuro).

## Pubblicazione

`.github/workflows/site.yml` costruisce il sito a ogni PR e lo pubblica su GitHub Pages a ogni push su `main`. **Unire in `main` equivale a pubblicare**, e il repository è pubblico.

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
| Post, video, riferimenti | `src/content/posts/*.md` |
| Nota sulla privacy | `src/pages/privacy.astro` |

Script nel browser, in `src/lib/`: `fish.ts` (il pesce palla), `glitch.ts` (i titoli), `typing.ts` (la scrittura da terminale), `controls.ts` (tema, lingua, modulo). `rail.ts` disegna la timeline in build.

## Regole

- **Un testo nuovo** entra in tutti i file di `src/i18n/`. Nei dialetti le descrizioni di lavori e progetti restano in italiano.
- **Una riga nuova** nella pagina chiede una voce in `track`, in `Home.astro`, nello stesso ordine: una corsia (`w`, `r`, `p`) disegna un nodo, `null` nessuno.
- **I dialetti** hanno `noindex` e stanno fuori dalla sitemap: il filtro è in `astro.config.mjs`.
- **Movimento**: ogni animazione rispetta `prefers-reduced-motion`.
- **Senza JavaScript** la pagina si legge per intero.

## Aggiungere un post

Un file Markdown in `src/content/posts/`; i campi sono in `src/content.config.ts`. Con `url` la voce rimanda fuori (video, articolo); senza, ha la sua pagina. Gli `example-*.md` sono modelli con `draft: true` e non vengono pubblicati.

## Messaggi

Il modulo invia a Formspree (indirizzo in `site.json`), che inoltra per email. Il piano gratuito accetta 50 invii al mese.
