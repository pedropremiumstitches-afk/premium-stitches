export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname === '/api/product-viewers') {
      const product = (url.searchParams.get('product') || '').trim().slice(0, 180);
      if (!product) return Response.json({ error: 'Missing product' }, { status: 400 });
      const id = env.PRODUCT_VIEWERS.idFromName(product);
      return env.PRODUCT_VIEWERS.get(id).fetch(request);
    }
    return env.ASSETS.fetch(request);
  }
};

export class ProductViewers {
  constructor(state) {
    this.state = state;
  }
  async fetch(request) {
    const now = Date.now();
    if (request.method === 'POST') {
      let body;
      try { body = await request.json(); } catch { return Response.json({ error: 'Invalid JSON' }, { status: 400 }); }
      const visitorId = String(body.visitorId || '').slice(0, 100);
      if (!/^[a-zA-Z0-9_-]{8,100}$/.test(visitorId)) return Response.json({ error: 'Invalid visitor ID' }, { status: 400 });
      await this.state.storage.put(`v:${visitorId}`, now);
    } else if (request.method !== 'GET') {
      return new Response('Method not allowed', { status: 405 });
    }
    const visitors = await this.state.storage.list({ prefix: 'v:' });
    const cutoff = now - 45000;
    let count = 0;
    const expired = [];
    for (const [key, seenAt] of visitors) {
      if (Number(seenAt) < cutoff) expired.push(key);
      else count++;
    }
    if (expired.length) await this.state.storage.delete(expired);
    return Response.json({ count }, { headers: { 'Cache-Control': 'no-store' } });
  }
}
