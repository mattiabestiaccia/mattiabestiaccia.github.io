// @ts-check
import { defineConfig, passthroughImageService } from 'astro/config';
import sitemap from '@astrojs/sitemap';

export default defineConfig({
  site: 'https://mattiabestiaccia.github.io',
  // Il sito non elabora immagini in build: senza questo servizio Astro richiede sharp.
  image: { service: passthroughImageService() },
  // I dialetti sono un gioco: restano raggiungibili dal menu, fuori dai motori di ricerca.
  integrations: [sitemap({ filter: (page) => !/\/(romano|napoletano|siciliano|pugliese|trentino|toscano|veneto|sardo)\/$/.test(page) })],
});
