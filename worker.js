// Adaptateur : fait tourner le code serveur existant (functions/api/[[path]].js)
// dans un Worker Cloudflare. Les autres demandes servent les fichiers du site.
import { onRequest, runReminders } from './functions/api/[[path]].js';

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    if (url.pathname === '/api' || url.pathname.startsWith('/api/')) {
      const path = url.pathname.replace(/^\/api\/?/, '').split('/').filter(Boolean);
      return onRequest({ request, env, params: { path }, waitUntil: (p) => ctx.waitUntil(p), data: {} });
    }
    if (url.pathname.startsWith('/_m/')) return new Response('Not found', { status: 404 });
    return env.ASSETS.fetch(request);
  },
  async scheduled(event, env, ctx) {
    ctx.waitUntil(runReminders(env));
  },
};
