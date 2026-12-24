# p1-10841.github.io

Personal site of Mattia Bruscia, agentic engineer: <https://p1-10841.github.io>.

Static site built with Astro 5 and plain CSS. No UI framework, no analytics.

The site index has two branches. **Mattia** leads to the home page, where the timeline ends at **Study**, and **Deep dives** contains news by topic and **Guides and tutorials**.

When published stories are available, **Deep dives → News → Cybersecurity** opens *Falle e toppe*, with security updates in Italian collected, written and published by an agent. The page opens on the latest day with stories, each with a title and a summary if available.

Open earlier days individually to see their stories. Each displayed story has a node on the timeline.

Search across all days by title, summary or article text. Search tolerates typos and requires JavaScript. [Cybersecurity news](https://p1-10841.github.io/news/cybersecurity/)

```sh
npm ci
npm run dev                 # http://localhost:4321, the only mode that shows drafts
npm run build               # static site in dist/
npm run preview             # serves dist/
```

See [AGENTS.md](AGENTS.md) for the code structure and publishing workflow.

The JetBrains Mono font is distributed under the SIL Open Font License (`public/fonts/OFL.txt`).
