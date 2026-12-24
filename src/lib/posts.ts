import { getCollection, type CollectionEntry } from 'astro:content';
import { sections } from '../data/notion.json';

export { sections };

/** Le voci pubblicate, dalla più recente. Le bozze si vedono solo in sviluppo. */
export async function published() {
  const drafts = import.meta.env.DEV;
  const posts = await getCollection('posts', ({ data }) => drafts || !data.draft);
  return posts.sort((a, b) => b.data.date.getTime() - a.data.date.getTime());
}

type Post = CollectionEntry<'posts'>;

/** Le voci di una sezione che arriva da Notion: stanno in una cartella con il suo nome. */
export const inSection = (posts: Post[], slug: string) => posts.filter((post) => post.id.startsWith(`${slug}/`));
export const sectionOf = (post: Post) => sections.find((section) => post.id.startsWith(`${section.slug}/`));
