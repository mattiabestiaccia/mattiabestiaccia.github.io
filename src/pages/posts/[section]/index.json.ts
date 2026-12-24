import type { APIRoute } from 'astro';
import { dayOf, inSection, plainText, published, sections, type Post } from '../../../lib/posts';

export async function getStaticPaths() {
  const posts = await published();
  return sections
    .map((section) => ({ params: { section: section.slug }, props: { posts: inSection(posts, section.slug) } }))
    .filter(({ props }) => props.posts.length);
}

/** Ciò che serve alla ricerca: si scarica solo quando qualcuno tocca la casella. */
export const GET: APIRoute<{ posts: Post[] }> = ({ props }) => Response.json(props.posts.map((post) => ({
  url: `/posts/${post.id}/`, title: post.data.title, summary: post.data.summary, day: dayOf(post), text: plainText(post.body ?? ''),
})));
