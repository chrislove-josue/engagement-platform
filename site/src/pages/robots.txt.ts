import type { APIRoute } from 'astro';

/** robots.txt généré à partir de l'URL du site configurée (PUBLIC_SITE_URL). */
export const GET: APIRoute = ({ site }) => {
  const base = site ?? new URL('https://engagement-platform.web.app');
  const sitemap = new URL('sitemap-index.xml', base).toString();
  const body = `User-agent: *\nAllow: /\n\nSitemap: ${sitemap}\n`;

  return new Response(body, {
    headers: { 'Content-Type': 'text/plain; charset=utf-8' },
  });
};
