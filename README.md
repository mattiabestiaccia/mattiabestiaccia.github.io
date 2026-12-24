# mattiabestiaccia.github.io

Personal site of Mattia Bruscia, agentic engineer: <https://mattiabestiaccia.github.io>.

Static site built with Astro 5 and plain CSS. No UI framework, no analytics.

Cyber news features security updates written by an agent and selected by Mattia. When news is available, every language version of the home page shows the latest five entries (or fewer if available) in Italian and links to the [archive](https://mattiabestiaccia.github.io/posts/cyber-news/).

```sh
npm ci
npm run dev                 # http://localhost:4321, the only mode that shows drafts
npm run build               # static site in dist/
npm run preview             # serves dist/
```

See [AGENTS.md](AGENTS.md) for the code structure and publishing workflow.

The JetBrains Mono font is distributed under the SIL Open Font License (`public/fonts/OFL.txt`).
