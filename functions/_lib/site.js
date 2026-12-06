// The site's public origin: the SITE_URL variable if set (e.g. https://nekohub.app), else the host asked for.
export const siteOrigin = (request, env) =>
  (env.SITE_URL || new URL(request.url).origin).replace(/\/+$/, '');

// Branch and commit previews (abc123.project.pages.dev) must not be indexed next to the real site.
export const isPreviewHost = (request) => {
  const host = new URL(request.url).hostname;
  return host.endsWith('.pages.dev') && host.split('.').length > 3;
};
