import { afterEach, expect, it, vi } from 'vitest';
import { optimize, validShoppingResult, type ShoppingRequest } from './shopping-api';
afterEach(() => vi.unstubAllGlobals());
const input: ShoppingRequest = {budget:1,weights:{economic:1,environmental:0,social:0},needs:[
  {productId:'demo-01',quantity:1,unit:'kg',required:true,priority:1,allowAlternatives:true}
]};
const lines = [{...input.needs[0],name:'Arroz',original:null,selected:null}];
const infeasible = {status:'infeasible',budget:1,weights:input.weights,classification:'simulado',methodology:'liquiverde-mckp-v1',
  explanation:'Faltan precios',limitations:[],lines,missing:['demo-01'],originalCost:null,minimumBudget:null};

it('envía solo la solicitud y permite un resultado inviable',async () => {
  const fetch = vi.fn().mockResolvedValue(Response.json(infeasible));
  vi.stubGlobal('fetch',fetch);
  expect(await optimize(input)).toEqual(infeasible);
  expect(fetch.mock.calls[0][0]).toBe('/api/shopping-lists/optimize');
  expect(JSON.parse(fetch.mock.calls[0][1].body)).toEqual(input);
});
it('valida errores HTTP de límites',async () => {
  vi.stubGlobal('fetch',vi.fn().mockResolvedValue(Response.json({message:'Demasiadas alternativas'},{status:422})));
  await expect(optimize(input)).rejects.toThrow('Demasiadas alternativas');
});
it.each([{lines:[]},{lines:[{...lines[0],selected:{cost:-5}}]},{budget:'1'},{missing:null},{weights:{}}])('rechaza una respuesta inválida %#',async bad => {
  vi.stubGlobal('fetch',vi.fn().mockResolvedValue(Response.json({...infeasible,...bad})));
  await expect(optimize(input)).rejects.toThrow('formato');
});
it('admite ahorros negativos y valida el presupuesto restante', () => {
  const comparison = {originalPoints:null,optimizedPoints:null,differencePoints:null,originalCoverage:0,optimizedCoverage:0,pairedCoverage:0};
  const feasible = {...infeasible,status:'feasible',covered:[],omitted:['demo-01'],optimizedCost:1,remainingBudget:0,
    comparableOriginalCost:0,saving:-1,savingPercent:null,omittedOriginalCost:0,optionalPriority:0,objective:input.weights,utility:0,
    impact:{environmental:comparison,social:comparison},evidenceCoverage:{environmental:0,social:0},
    diagnostics:{transitions:1,peakStates:1,retained:2}};
  expect(validShoppingResult(feasible)).toBe(true);
  expect(validShoppingResult({...feasible,remainingBudget:2})).toBe(false);
});
