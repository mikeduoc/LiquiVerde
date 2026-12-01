import { afterEach, expect, it, vi } from 'vitest';
import { substitutes, validSubstitution } from './substitution-api';
import { chooseSubstitute, groupKey, type Draft } from './shopping-draft';
afterEach(() => vi.unstubAllGlobals());

const weights = {economic:.5,environmental:.35,social:.15};
const group = groupKey('arroz','arroz','g');
const choice = {productId:'demo-02',name:'Arroz integral',groupKey:group,quantity:'1',unit:'kg'};
const draft: Draft = {...choice,productId:'demo-01',name:'Arroz largo',required:false,priority:'8',allowAlternatives:false};
const empty = {product:{id:draft.productId,name:draft.name,group:'arroz',category:'arroz'},original:null,
  requested:{quantity:1,unit:'kg'},weights,limit:10,threshold:.7,methodology:'liquiverde-substitution-v1',limitations:[],
  reason:'missing-reference',evaluated:0,eligibleCount:0,baselineScore:null,range:null,recommended:[],insufficient:[],
  highlights:{cheapest:null,environmental:null,social:null,preferences:null},hasImprovement:false};

it('valida respuesta vacía y transmite cantidad, unidad y pesos', async () => {
  const fetch = vi.fn().mockResolvedValue(Response.json(empty));
  vi.stubGlobal('fetch',fetch);
  await expect(substitutes('demo-01','1','kg',weights)).resolves.toEqual(empty);
  expect(fetch.mock.calls[0][0]).toBe('/api/products/demo-01/substitutes?quantity=1&unit=kg&economic=0.5000&environmental=0.3500&social=0.1500');
});
it.each([{threshold:.8},{eligibleCount:1},{reason:'evaluated'},{recommended:[null]},{highlights:{}},{range:{lower:100,upper:0}}])
('rechaza formato inesperado %#', invalid => expect(validSubstitution({...empty,...invalid})).toBe(false));
it('rechaza HTTP de error y respuesta con otro identificador', async () => {
  const fetch=vi.fn().mockResolvedValueOnce(Response.json({message:'Producto local inexistente'},{status:404}))
    .mockResolvedValueOnce(Response.json(empty));
  vi.stubGlobal('fetch',fetch);
  await expect(substitutes('no-existe','1','kg',weights)).rejects.toThrow('inexistente');
  await expect(substitutes('otro','1','kg',weights)).rejects.toThrow('formato');
});
it('incorpora una alternativa con la cantidad solicitada y no con el excedente', () => {
  expect(chooseSubstitute([],draft.productId,choice)).toEqual([{...choice,required:true,priority:'1',allowAlternatives:true}]);
});
it('reemplazo explícito conserva las opciones de la necesidad sin mutar la lista', () => {
  const current=[draft];
  const result=chooseSubstitute(current,draft.productId,choice);
  expect(result).toEqual([{...draft,productId:choice.productId,name:choice.name}]);
  expect(current[0].productId).toBe('demo-01');
});
it('rechaza duplicados, grupos solapados y cantidades obsoletas', () => {
  expect(groupKey('arroz','arroz','kg')).toBe(group);
  expect(() => chooseSubstitute([draft,{...draft,productId:'otro'}],draft.productId,choice)).toThrow('grupo');
  expect(() => chooseSubstitute([{...draft,...choice}],draft.productId,choice)).toThrow('grupo');
  expect(() => chooseSubstitute([{...draft,quantity:'2'}],draft.productId,choice)).toThrow('cantidad');
});
