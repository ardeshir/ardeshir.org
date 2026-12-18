// Backup for the Cloudflare Redirect Rule: ardeshir.org has moved to orderinchaos.io for good.
// Every request, any host, path or method, gets a permanent redirect to the new site's root.
const TARGET = 'https://orderinchaos.io/';

export default {
  fetch() {
    return Response.redirect(TARGET, 301);
  },
};
