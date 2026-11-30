import { afterEach, expect, it, vi } from 'vitest';
import { catalog } from './api';
afterEach(() => vi.unstubAllGlobals());
const row = {id:'demo-01', name:'Arroz',quantity:1, unit:'kg', prices:[{clp:100,classification:'simulado'}],evidence:[{dimension:'social',value:null}]};
function respond(res:Response) {
  const fetch = vi.fn().mockResolvedValueOnce(Response.json({process:'up'})).mockResolvedValueOnce(res);
  vi.stubGlobal('fetch',fetch);
  return fetch;
}
it('consulta salud y catálogo y admite evidencia ausente',async () => {
  const fetch = respond(Response.json([row]));
  expect(await catalog()).toEqual([row]);
  expect(fetch.mock.calls.map(call=>call[0])).toEqual(['/api/health','/api/products']);
});
it('propaga un error HTTP',async () => {
  respond(new Response(null,{status:503}));
  await expect(catalog()).rejects.toThrow('503');
});
it('rechaza JSON mal formado',async () => {
  respond(new Response('{'));
  await expect(catalog()).rejects.toThrow();
});
it.each([{}, [null], [{...row,name:null}], [{...row,prices:undefined}], [{...row,prices:[{clp:'100'}]}],
  [{...row,evidence:[{dimension:'social',value:'desconocido'}]}]].map(input => ({input})))('rechaza estructura inválida %#',async ({input}) => {
  respond(Response.json(input));
  await expect(catalog()).rejects.toThrow('Formato');
});
