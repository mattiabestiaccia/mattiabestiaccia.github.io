// @ts-check
import { defineConfig, passthroughImageService } from 'astro/config';
import sitemap from '@astrojs/sitemap';

export default defineConfig({
  site: 'https://p1-10841.github.io',
  // Il sito non elabora immagini in build: senza questo servizio Astro richiede sharp.
  image: { service: passthroughImageService() },
  // Conserva i link pubblici al vecchio archivio Cyber news.
  redirects: { '/posts/cyber-news': '/it/news/cybersecurity/' },
  // I dialetti sono un gioco: restano raggiungibili dal menu, fuori dai motori di ricerca.
  integrations: [sitemap({ filter: (page) => !/\.io\/(romano|napoletano|siciliano|pugliese|trentino|toscano|veneto|sardo)\//.test(page) })],
});
