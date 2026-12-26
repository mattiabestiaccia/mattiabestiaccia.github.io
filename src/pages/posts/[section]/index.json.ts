import type { APIRoute } from 'astro';
import { dayOf, newsSource, inTopic, plainText, published, sectionOf, topics, type Post } from '../../../lib/posts';

export async function getStaticPaths() {
  const posts = await published();
  return topics
    .map((section) => ({ params: { section: section.slug }, props: { posts: inTopic(posts, section) }, showEmpty: section.showEmpty }))
    .filter(({ props, showEmpty }) => props.posts.length || showEmpty)
    .map(({ params, props }) => ({ params, props }));
}

/** In produzione si indicizzano solo le notizie pubblicate. */
export const GET: APIRoute<{ posts: Post[] }> = ({ props }) => Response.json(props.posts.map((post) => ({
  url: `/posts/${post.id}/`, sourceUrl: newsSource(post), title: post.data.title, summary: post.data.summary, day: dayOf(post), text: plainText(post.body ?? ''), provider: sectionOf(post)?.provider,
})));
