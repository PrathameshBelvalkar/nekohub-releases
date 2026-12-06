// GET /robots.txt: allow crawling of the page and its images, point at the sitemap, keep previews out.
import { siteOrigin, isPreviewHost } from './_lib/site.js';

export function onRequestGet({ request, env }) {
  const body = isPreviewHost(request)
    ? 'User-agent: *\nDisallow: /\n'
    : [
        'User-agent: *',
        'Allow: /',
        'Disallow: /api/',
        'Disallow: /src/',
        'Disallow: /node_modules/',
        '',
        `Sitemap: ${siteOrigin(request, env)}/sitemap.xml`,
        '',
      ].join('\n');
  return new Response(body, {
    headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'public, max-age=3600' },
  });
}
