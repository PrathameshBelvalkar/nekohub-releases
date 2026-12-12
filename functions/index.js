// GET /: serves index.html with the newest Android release written in, so every phone (and every search
// engine) sees the current version straight away, without waiting on a GitHub call from the browser.
import { getReleases } from './_lib/releases.js';
import { siteOrigin, isPreviewHost } from './_lib/site.js';

const setAttr = (name, value) => ({ element: (el) => el.setAttribute(name, value) });
const setText = (value) => ({ element: (el) => el.setInnerContent(value) });

const structuredData = (origin, latest) => ({
  '@context': 'https://schema.org',
  '@graph': [
    {
      '@type': 'WebSite',
      '@id': `${origin}/#website`,
      url: `${origin}/`,
      name: 'NekoHub',
      inLanguage: 'en',
    },
    {
      '@type': 'MobileApplication',
      '@id': `${origin}/#app`,
      name: 'NekoHub',
      url: `${origin}/`,
      description: 'A free Android app for ASMR, manga, hentai and JAV: the NekoMix reels feed, a background player, a manga reader and one library.',
      operatingSystem: 'Android 8.0+',
      applicationCategory: 'MultimediaApplication',
      contentRating: '18+',
      isAccessibleForFree: true,
      image: `${origin}/assets/img/icon-512.png`,
      screenshot: [
        `${origin}/assets/screens/11-player.webp`,
        `${origin}/assets/screens/15-nekomix-asmr.webp`,
        `${origin}/assets/screens/05-manga-reader.webp`,
        `${origin}/assets/screens/13-ask-answer.webp`,
        `${origin}/assets/screens/14-library.webp`,
      ],
      offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
      ...(latest && {
        softwareVersion: latest.version,
        downloadUrl: latest.apk,
        releaseNotes: latest.notes,
        datePublished: latest.published,
      }),
    },
  ],
});

export async function onRequestGet(context) {
  const { request, env, next } = context;
  // Ask for the whole file: a 304 would let the browser keep a copy with an older version in it.
  const plain = new Request(request);
  plain.headers.delete('If-None-Match');
  plain.headers.delete('If-Modified-Since');
  const [page, releases] = await Promise.all([next(plain), getReleases(context)]);
  if (!page.ok || !(page.headers.get('Content-Type') || '').includes('text/html')) return page;

  const origin = siteOrigin(request, env);
  const latest = releases[0];
  let rewriter = new HTMLRewriter()
    .on('link[rel="canonical"]', setAttr('href', `${origin}/`))
    .on('meta[property="og:url"]', setAttr('content', `${origin}/`))
    .on('meta[property="og:image"]', setAttr('content', `${origin}/assets/img/og-image.jpg`))
    .on('meta[name="twitter:image"]', setAttr('content', `${origin}/assets/img/og-image.jpg`))
    .on('script#structured-data', setText(JSON.stringify(structuredData(origin, latest))));

  if (latest) {
    rewriter = rewriter
      .on('[data-apk-link]', setAttr('href', latest.apk))
      .on('[data-notes-link]', setAttr('href', latest.notes))
      .on('[data-version]', setText(latest.version))
      .on('[data-apk-name]', {
        text(chunk) {
          const swapped = chunk.text.replace(/NekoHub-[\d.]+-android\.apk/, latest.name);
          if (swapped !== chunk.text) chunk.replace(swapped);
        },
      });
  }

  const res = rewriter.transform(page);
  const headers = new Headers(res.headers);
  // Always revalidate the page itself, so a new release shows up on the next visit, not after a cache expiry.
  headers.set('Cache-Control', 'public, max-age=0, must-revalidate');
  headers.delete('ETag'); // the body changes with each release; the static file's ETag no longer matches it
  if (isPreviewHost(request)) headers.set('X-Robots-Tag', 'noindex');
  return new Response(res.body, { status: res.status, headers });
}
