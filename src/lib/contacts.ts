import site from '../data/site.json';

const handle = (url: string) => url.split('/').pop()!;
export const platforms = [
  { icon: 'linkedin', name: 'LinkedIn', url: site.linkedin, text: handle(site.linkedin) },
  { icon: 'github', name: 'GitHub', url: site.github, text: handle(site.github) },
  { icon: 'x', name: 'X', url: site.x, text: `@${handle(site.x)}` },
  ...site.instagram.map((name) => ({ icon: 'instagram', name: 'Instagram', url: `https://www.instagram.com/${name}/`, text: `@${name}` } as const)),
] as const;
export const contacts = [
  { icon: 'mail', name: 'Email', url: `mailto:${site.email}`, text: site.email },
  ...platforms,
] as const;
