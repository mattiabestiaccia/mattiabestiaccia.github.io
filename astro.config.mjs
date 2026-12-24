// @ts-check
import { defineConfig, passthroughImageService } from 'astro/config';
import sitemap from '@astrojs/sitemap';

export default defineConfig({
  site: 'https://mattiabestiaccia.github.io',
  // Il sito non elabora immagini in build: senza questo servizio Astro richiede sharp.
  image: { service: passthroughImageService() },
  // I dialetti sono un gioco: restano raggiungibili dal menu, fuori dai motori di ricerca.
  // Il primo indirizzo della raccolta, già pubblico prima che le notizie avessero la loro pagina.
  redirects: { '/posts/cyber-news': '/it/news/cybersecurity/' },
  integrations: [sitemap({ filter: (page) => !/\.io\/(romano|napoletano|siciliano|pugliese|trentino|toscano|veneto|sardo)\//.test(page) })],
});
