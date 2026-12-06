// Latest Android releases from GitHub, fetched by Cloudflare (not by each visitor's phone) and cached.
// Phones on mobile data share IPs, so calling the GitHub API from the browser hit its 60-requests-an-hour
// limit and the page fell back to the version baked into the HTML. Set a GITHUB_TOKEN secret in the
// Pages project for a 5,000-an-hour limit; it works without one thanks to the cache.

export const REPO = 'PrathameshBelvalkar/nekohub-releases';
const FRESH_SECONDS = 300; // refetch from GitHub at most every 5 minutes
const CACHE_KEY = 'https://nekohub.internal/releases/v1';

let memo = null; // { at, releases } per isolate; also the stale fallback when GitHub is down

const parse = (list) => list
  .filter((r) => !r.draft && !r.prerelease && r.tag_name.startsWith('android-v'))
  .map((r) => {
    const apk = r.assets.find((a) => a.name.endsWith('.apk'));
    return apk && {
      version: r.tag_name.slice('android-v'.length),
      apk: apk.browser_download_url,
      name: apk.name,
      notes: r.html_url,
      published: r.published_at,
    };
  })
  .filter(Boolean)
  .sort((a, b) => b.version.localeCompare(a.version, undefined, { numeric: true }));

async function fromGitHub(env) {
  const headers = {
    Accept: 'application/vnd.github+json',
    'User-Agent': 'nekohub-site',
    'X-GitHub-Api-Version': '2022-11-28',
  };
  if (env.GITHUB_TOKEN) headers.Authorization = `Bearer ${env.GITHUB_TOKEN}`;
  const res = await fetch(`https://api.github.com/repos/${REPO}/releases?per_page=30`, { headers });
  if (!res.ok) throw new Error(`GitHub ${res.status}`);
  return parse(await res.json());
}

/** Newest first; [] only when GitHub has never answered. */
export async function getReleases({ env, waitUntil }) {
  if (memo && Date.now() - memo.at < FRESH_SECONDS * 1000) return memo.releases;

  const cache = typeof caches !== 'undefined' ? caches.default : null;
  const hit = await cache?.match(CACHE_KEY).catch(() => null);
  if (hit) {
    memo = { at: Date.now(), releases: await hit.json() };
    return memo.releases;
  }

  try {
    const releases = await fromGitHub(env);
    if (releases.length) {
      memo = { at: Date.now(), releases };
      const body = new Response(JSON.stringify(releases), {
        headers: { 'Content-Type': 'application/json', 'Cache-Control': `max-age=${FRESH_SECONDS}` },
      });
      waitUntil(cache?.put(CACHE_KEY, body).catch(() => {}) ?? Promise.resolve());
    }
    return releases.length ? releases : memo?.releases ?? [];
  } catch {
    return memo?.releases ?? [];
  }
}
