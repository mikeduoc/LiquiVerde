import { runInNewContext } from 'node:vm';
import { expect, test, vi } from 'vitest';
import worker from '../pwa/worker.js?raw';
import manifest from '../pwa/manifest.webmanifest?raw';
import { registerPwa } from './pwa';

test('el manifiesto inicia en LiquiVerde, tiene alcance propio e iconos instalables', () => {
  expect(JSON.parse(manifest)).toMatchObject({ name:'LiquiVerde', id:'/', scope:'/', start_url:'/#/', display:'standalone',
    icons:[{ sizes:'192x192', type:'image/png' }, { sizes:'512x512', type:'image/png' }] });
});

test('registra el worker exclusivamente en producción y contexto seguro', async () => {
  const register = vi.fn(async () => ({} as ServiceWorkerRegistration));
  expect(registerPwa(false,true,{register})).toBeUndefined();
  expect(registerPwa(true,false,{register})).toBeUndefined();
  expect(registerPwa(true,true)).toBeUndefined();
  await registerPwa(true,true,{register});
  expect(register).toHaveBeenCalledExactlyOnceWith('/sw.js',{scope:'/',updateViaCache:'none'});
});

type Event = { request?: { url: string; method: string; mode: string };
  respondWith?: (result: Promise<unknown>) => void; waitUntil?: (result: Promise<unknown>) => void };
function harness() {
  const events = new Map<string,(event: Event) => void>();
  const cache = { match:vi.fn(async () => new Response('shell')), addAll:vi.fn(async () => {}) };
  const claim = vi.fn(), skipWaiting = vi.fn(), remove = vi.fn();
  const lookup = { open:vi.fn(async () => cache), keys:vi.fn(async () => ['liquiverde-static-old','liquiverde-static-new','other']), delete:remove };
  const origin = 'https://liquiverde.test';
  runInNewContext(worker, {
    precache:{version:'new',assets:[{path:'/index.html',integrity:'sha256-example'},{path:'/assets/app.js',integrity:'sha256-example'}]},
    self:{ location:{origin}, clients:{claim}, skipWaiting, addEventListener:(key:string,fn:(event:Event)=>void) => events.set(key,fn) },
    caches:lookup, URL, Request, fetch:vi.fn()
  });
  const run = (name: string) => {
    const waitUntil = vi.fn<(result: Promise<unknown>) => void>();
    events.get(name)!({waitUntil});
    return waitUntil.mock.calls[0][0] as Promise<void>;
  };
  const request = (path: string, method = 'GET', mode = 'cors') => {
    const respondWith = vi.fn<(result: Promise<unknown>) => void>();
    events.get('fetch')!({ request:{url:new URL(path,origin).href,method,mode}, respondWith });
    return respondWith;
  };
  return { cache, claim, skipWaiting, remove, lookup, request, run };
}

test('precarga la versión íntegra sin reemplazar un worker que aún tiene pestañas abiertas', async () => {
  const h = harness();
  await h.run('install');
  const assets = (h.cache.addAll.mock.calls as unknown as [Request[]][])[0][0];
  expect(assets.map(req => [new URL(req.url).pathname,req.cache,req.credentials,req.integrity]))
    .toEqual([['/index.html','reload','omit','sha256-example'],['/assets/app.js','reload','omit','sha256-example']]);
  expect(h.skipWaiting).not.toHaveBeenCalled();
  await h.run('activate');
  expect(h.remove).toHaveBeenCalledExactlyOnceWith('liquiverde-static-old');
  expect(h.claim).toHaveBeenCalledOnce();
});

test('una precarga incompleta elimina solo su caché candidata y mantiene la versión anterior', async () => {
  const h = harness();
  h.cache.addAll.mockRejectedValueOnce(new Error('incompleto'));
  await expect(h.run('install')).rejects.toThrow('incompleto');
  expect(h.remove).toHaveBeenCalledExactlyOnceWith('liquiverde-static-new');
  expect(h.claim).not.toHaveBeenCalled();
});

test('sirve la aplicación e ignora solicitudes dinámicas, privadas y externas', async () => {
  const h = harness();
  for (const [path,method] of [['/api/health','GET'], ['/api/shopping-lists/optimize','POST'], ['/.env','GET'],
    ['/assets/app.js?other=1','GET'], ['https://other.test/assets/app.js','GET'], ['/assets/app.js','POST']]) {
    expect(h.request(path,method)).not.toHaveBeenCalled();
  }
  expect(await h.request('/#/lista','GET','navigate').mock.calls[0][0]).toBeInstanceOf(Response);
  expect(h.cache.match).toHaveBeenCalledWith(new URL('https://liquiverde.test/index.html'));
  await h.request('/assets/app.js').mock.calls[0][0];
  expect(h.lookup.open).toHaveBeenCalledWith('liquiverde-static-new');
});
