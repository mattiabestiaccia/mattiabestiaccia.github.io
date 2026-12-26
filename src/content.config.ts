import { defineCollection, z } from 'astro:content';
import { glob } from 'astro/loaders';

// Un file Markdown per voce. Con `url` la voce rimanda fuori (video, LinkedIn, articolo); senza, ha la sua pagina. `guide` va in Guide e tutorial.
const posts = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/posts' }),
  schema: z.object({
    title: z.string(),
    date: z.coerce.date(),
    kind: z.enum(['post', 'video', 'link', 'guide']).default('post'),
    summary: z.string().optional(),
    source: z.string().optional(),
    sourceUrl: z.string().url().optional(),
    url: z.string().url().optional(),
    lang: z.string().default('en'),
    draft: z.boolean().default(false),
  }),
});

export const collections = { posts };
