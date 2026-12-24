import { getCollection } from 'astro:content';

/** Le voci pubblicate, dalla più recente. Le bozze si vedono solo in sviluppo. */
export async function published() {
  const drafts = import.meta.env.DEV;
  const posts = await getCollection('posts', ({ data }) => drafts || !data.draft);
  return posts.sort((a, b) => b.data.date.getTime() - a.data.date.getTime());
}
