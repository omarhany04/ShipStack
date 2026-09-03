import { collectionHandlers, recordHandlers } from '@/lib/crud';
import { models } from '@/lib/models';

type Handler = (request: never, context: { params: { id: string } }) => Promise<Response>;

/** Answers the data API of the site inside the frame, with the handlers the generated project ships. */
export function serveApi() {
  const realFetch = window.fetch.bind(window);
  window.fetch = async (input, init) => {
    const address = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
    if (!address.startsWith('/api/')) {
      return realFetch(input, init);
    }

    const url = new URL(address, 'http://preview.local');
    const [, , slug, id] = url.pathname.split('/');
    const model = models.find((entry) => entry.slug === slug);
    if (!model) {
      return Response.json({ error: 'Not found.' }, { status: 404 });
    }
    const handlers = (id ? recordHandlers(model.name) : collectionHandlers(model.name)) as unknown as Record<string, Handler | undefined>;
    const handler = handlers[(init?.method ?? 'GET').toUpperCase()];
    if (!handler) {
      return Response.json({ error: 'Method not allowed.' }, { status: 405 });
    }
    const request = { nextUrl: url, json: async () => JSON.parse(String(init?.body)) };
    return handler(request as never, { params: { id: decodeURIComponent(id ?? '') } });
  };
}
