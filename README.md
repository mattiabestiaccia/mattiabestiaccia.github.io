# mattiabestiaccia.github.io

Personal site of Mattia Bruscia, agentic engineer: <https://mattiabestiaccia.github.io>.

Static site built with Astro 5 and plain CSS. No UI framework, no analytics.

The site index has two branches. **Mattia** leads to the home page, where the timeline ends at **Study**, and **Deep dives** contains news by topic and guides.

Under **Deep dives → News → Cybersecurity**, *Falle e toppe* features security updates in Italian, collected, written and published by an agent. The page shows stories from the most recent day with news, each with a title and a summary if available.

Open earlier days individually or search across all days, including the titles, summaries and article text. Search tolerates typos and requires JavaScript. [Cybersecurity news](https://mattiabestiaccia.github.io/news/cybersecurity/)

```sh
npm ci
npm run dev                 # http://localhost:4321, the only mode that shows drafts
npm run build               # static site in dist/
npm run preview             # serves dist/
```

See [AGENTS.md](AGENTS.md) for the code structure and publishing workflow.

The JetBrains Mono font is distributed under the SIL Open Font License (`public/fonts/OFL.txt`).
