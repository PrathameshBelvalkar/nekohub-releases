// GET /api/releases: the newest Android releases, for the "Other versions" menus in site.js.
import { getReleases } from '../_lib/releases.js';

export async function onRequestGet(context) {
  const releases = (await getReleases(context)).slice(0, 5);
  return new Response(JSON.stringify(releases), {
    status: releases.length ? 200 : 503,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'public, max-age=60',
    },
  });
}
