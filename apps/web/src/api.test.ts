import { afterEach, expect, it, vi } from 'vitest';
import { catalog, detail, categories } from './api';
afterEach(() => vi.unstubAllGlobals());
const origin = {source:'Demo',classification:'simulado'};
const row = {id:'demo-01', name:'Arroz', ...origin, group:'arroz', brand:null, category:'arroz', description:null, barcode:'TEST-001', quantity:1, unit:'kg', prices:[{clp:100,...origin,observedOn:null,comparable:{clp:100,unit:'kg'}}],evidence:[{dimension:'social',value:null,...origin}]};
const page = (items: unknown) => ({items,page:1,pageSize:20,total:1});
function respond(res:Response) {
  const fetch = vi.fn().mockResolvedValueOnce(Response.json({process:'up'})).mockResolvedValueOnce(res);
  vi.stubGlobal('fetch',fetch);
  return fetch;
}
it('consulta salud y catálogo y admite evidencia ausente',async () => {
  const fetch = respond(Response.json(page([row])));
  expect(await catalog()).toEqual(page([row]));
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
  respond(Response.json(Array.isArray(input) ? page(input) : input));
  await expect(catalog()).rejects.toThrow('Formato');
});
it('envía filtros y página al servidor', async () => {
  const fetch = respond(Response.json(page([row])));
  await catalog(undefined, new URLSearchParams({q:'arroz',category:'arroz',page:'2'}));
  expect(fetch.mock.calls[1][0]).toBe('/api/products?q=arroz&category=arroz&page=2');
});
it('valida la paginación de respuesta', async () => {
  respond(Response.json({...page([row]), total:-1}));
  await expect(catalog()).rejects.toThrow('Formato');
});
it('consulta y valida un código y las categorías', async () => {
  const fetch = vi.fn().mockResolvedValueOnce(Response.json(row)).mockResolvedValueOnce(Response.json([{id:'arroz',name:'Arroz'}]));
  vi.stubGlobal('fetch',fetch);
  expect(await detail('barcode','TEST-001')).toEqual(row);
  expect(fetch.mock.calls[0][0]).toBe('/api/products/barcode/TEST-001');
  expect(await categories()).toEqual([{id:'arroz',name:'Arroz'}]);
});
it('rechaza un detalle inválido', async () => {
  vi.stubGlobal('fetch',vi.fn().mockResolvedValue(Response.json({id:'demo-01'})));
  await expect(detail('id','demo-01')).rejects.toThrow('Formato');
});
