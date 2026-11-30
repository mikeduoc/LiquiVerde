import { afterEach, expect, it, vi } from 'vitest';
import { catalog } from './api';
afterEach(() => vi.unstubAllGlobals());
it('consulta el catálogo tras confirmar salud', async () => {
  const fetch = vi.fn().mockResolvedValueOnce(Response.json({ process: 'up' })).mockResolvedValueOnce(Response.json([]));
  vi.stubGlobal('fetch', fetch);
  expect(await catalog()).toEqual([]);
  expect(fetch.mock.calls.map(c => c[0])).toEqual(['/api/health','/api/products']);
});
it('propaga un fallo HTTP', async () => {
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(null,{ status: 503 })));
  await expect(catalog()).rejects.toThrow('503');
});
