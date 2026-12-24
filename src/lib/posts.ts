import { getCollection, type CollectionEntry } from 'astro:content';
import { sections } from '../data/notion.json';

export { sections };

/** Le voci pubblicate, dalla più recente. Le bozze si vedono solo in sviluppo. */
export async function published() {
  const drafts = import.meta.env.DEV;
  const posts = await getCollection('posts', ({ data }) => drafts || !data.draft);
  return posts.sort((a, b) => b.data.date.getTime() - a.data.date.getTime() || a.id.localeCompare(b.id));
}

export type Post = CollectionEntry<'posts'>;
export type Section = (typeof sections)[number];

/** Le voci di una sezione che arriva da Notion: stanno in una cartella con il suo nome. */
export const inSection = (posts: Post[], slug: string) => posts.filter((post) => post.id.startsWith(`${slug}/`));
export const sectionOf = (post: Post) => sections.find((section) => post.id.startsWith(`${section.slug}/`));

export const dayOf = (post: Post) => post.data.date.toISOString().slice(0, 10);

/** Le voci raggruppate per giorno, dal più recente. */
export function byDay(posts: Post[]) {
  const days = new Map<string, Post[]>();
  for (const post of posts) days.set(dayOf(post), [...(days.get(dayOf(post)) ?? []), post]);
  return [...days].map(([day, posts]) => ({ day, posts }));
}

const entities: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', '#39': "'", '#10': ' ' };
/** Il testo di una voce senza tag, per la ricerca. */
export const plainText = (html: string) => html.replace(/<[^>]*>/g, ' ').replace(/&(amp|lt|gt|quot|#39|#10);/g, (_, name) => entities[name]).replace(/\s+/g, ' ').trim();
