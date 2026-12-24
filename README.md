# mattiabestiaccia.github.io

Personal site of Mattia Bruscia, agentic engineer: <https://mattiabestiaccia.github.io>.

Static site built with Astro 5 and plain CSS. No UI framework, no analytics.

```sh
npm ci
npm run dev                 # http://localhost:4321, the only mode that shows drafts
npm run build               # static site in dist/
npm run preview             # serves dist/
```

A push to `main` publishes the site through `.github/workflows/site.yml`.
How the code is organised: [AGENTS.md](AGENTS.md).

The JetBrains Mono font is distributed under the SIL Open Font License (`public/fonts/OFL.txt`).
