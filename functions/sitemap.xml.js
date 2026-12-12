// GET /sitemap.xml: the one page, with the newest Android release date as its last change.
import { getReleases } from './_lib/releases.js';
import { siteOrigin } from './_lib/site.js';

const SCREENS = ['01-asmr-home', '05-manga-reader', '11-player', '13-ask-answer', '14-library', '15-nekomix-asmr'];

export async function onRequestGet(context) {
  const origin = siteOrigin(context.request, context.env);
  const latest = (await getReleases(context))[0];
  const lastmod = latest ? `\n    <lastmod>${latest.published.slice(0, 10)}</lastmod>` : '';
  const images = SCREENS.map((file) =>
    `\n    <image:image><image:loc>${origin}/assets/screens/${file}.webp</image:loc></image:image>`).join('');
  const body = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">
  <url>
    <loc>${origin}/</loc>${lastmod}${images}
  </url>
</urlset>
`;
  return new Response(body, {
    headers: { 'Content-Type': 'application/xml; charset=utf-8', 'Cache-Control': 'public, max-age=3600' },
  });
}
