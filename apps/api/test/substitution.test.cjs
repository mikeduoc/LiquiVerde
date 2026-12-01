const { rankSubstitutes } = require('../dist/substitution-ranking');
const { compatibleAlternative: compatibleProduct, prepareGroup, purchase, quantityTicks } = require('../dist/shopping-model');
const balanced = {economic:.5,environmental:.35,social:.15};
const economical = {economic:.8,environmental:.15,social:.05};
const sustainable = {economic:.2,environmental:.6,social:.2};
function product(id,cost,opts={}) {
  const {name=id, category='arroz', group='grupo', unit='g', quantity=500, environmental=.4, social=.3,
    source='Escenario', priceSource='Precio', classification='simulado', date='2026-11-30'}=opts;
  return {id,name,category,group,unit,quantity,source,classification,description:null,
    prices:cost===null?[]:[{clp:cost,source:priceSource,observedOn:date,classification}],
    evidence:[{dimension:'environment',value:environmental,source,classification},
      {dimension:'social',value:social,source,classification}]};
}
const quote = (p, qty=1) => purchase(p,quantityTicks(qty,'kg'));

test('compatibilidad funcional por categoría, grupo y escenario, con exclusión del original',() => {
  const original=product('a',100);
  expect(compatibleProduct(original,original)).toBe(false);
  expect(compatibleProduct(original,product('b',100))).toBe(true);
  for (const fields of [{category:'harinas'},{group:'otro'},{source:'Otro escenario'},{classification:'reportado'}])
    expect(compatibleProduct(original,product('b',100,fields))).toBe(false);
  const milk=product('leche',100,{name:'Leche entera',category:'leche',group:'leche'});
  expect(compatibleProduct(milk,product('sin',100,{name:'Leche sin lactosa',category:'leche',group:'leche'}))).toBe(false);
});
test('excluye envases incompatibles, cantidad insuficiente y fechas o precios de otro escenario',() => {
  const original=quote(product('a',100));
  expect(quote(product('volumen',100,{unit:'L'}))).toBeNull();
  const candidate=quote(product('b',100));
  const result=rankSubstitutes(original,[original,{...candidate,unit:'L'},{...candidate,requested:2},
    {...candidate,acquired:.5},quote(product('otro',90,{priceSource:'Otro'})),
    quote(product('fecha',90,{date:'2026-12-01'}))],balanced);
  expect(result.ordered).toEqual([]);
  expect(result.highlights).toEqual({cheapest:null,environmental:null,social:null,preferences:null});
});
test('menor precio unitario puede costar más al cubrir envases y excedente',() => {
  const original=quote(product('a',100));
  const bulk=quote(product('b',260,{quantity:1500}));
  expect(original).toMatchObject({packages:2,cost:200,requested:1,excess:0});
  expect(bulk).toMatchObject({packages:1,cost:260,acquired:1.5,excess:.5});
  expect(bulk.unitPrice).toBeLessThan(original.unitPrice);
  const {ordered,highlights}=rankSubstitutes(original,[bulk],balanced);
  expect(ordered[0]).toMatchObject({saving:-60,savingPercent:-30,betterByPreferences:false});
  expect(highlights.cheapest).toBeNull();
  expect(highlights.preferences).toBeNull();
});
test('ahorro positivo con referencias de costo comunes y cobertura completa',() => {
  const {ordered,range,highlights}=rankSubstitutes(quote(product('a',100)),[
    quote(product('b',80,{environmental:.5,social:.6})),quote(product('c',120))
  ],balanced);
  expect(range).toEqual({lower:160,upper:240});
  expect(ordered[0]).toMatchObject({saving:40,savingPercent:20,coverage:1,scores:{economic:100},eligible:true});
  expect(Object.values(highlights).every(value=>value.productId==='b')).toBe(true);
});
test('costo original cero conserva el signo y deja porcentaje desconocido',() => {
  const {ordered}=rankSubstitutes(quote(product('a',0)),[quote(product('b',5))],balanced);
  expect(ordered[0]).toMatchObject({saving:-10,savingPercent:null});
});
test('preferencias personalizadas pueden cambiar el orden',() => {
  const a=quote(product('a',100)), b=quote(product('b',60,{environmental:0,social:0}));
  const c=quote(product('c',120,{environmental:1,social:1}));
  expect(rankSubstitutes(a,[b,c],economical).ordered[0].candidate.productId).toBe('b');
  expect(rankSubstitutes(a,[b,c],sustainable).ordered[0].candidate.productId).toBe('c');
  expect(() => rankSubstitutes(a,[b],{economic:1,environmental:1,social:0})).toThrow(RangeError);
});
test('ausencia o incompatibilidad permanece null sin renormalizar pesos',() => {
  const original=quote(product('a',100)), candidate=quote(product('b',100,{environmental:null}));
  candidate.socialEvidence.method='Otro método';
  const {ordered,baselineScore}=rankSubstitutes(original,[candidate],balanced);
  const row=ordered[0];
  expect(row).toMatchObject({environmental:null,social:null,coverage:.5,eligible:false,score:50,compared:['economic']});
  expect(baselineScore).toBeGreaterThan(row.score);
  const noActiveEvidence=rankSubstitutes(original,[candidate],{economic:0,environmental:1,social:0}).ordered[0];
  expect(noActiveEvidence).toMatchObject({coverage:0,score:0,eligible:false});
});
test('desempata por costo, cobertura, excedente y finalmente ID con orden determinista',() => {
  const original=quote(product('a',100,{environmental:0,social:0}));
  const a=quote(product('a1',100,{environmental:0,social:0}));
  const b=quote(product('b',100,{environmental:0,social:0}));
  const c=quote(product('c',100,{environmental:0,social:null}));
  const d=quote(product('d',200,{environmental:0,social:0,quantity:1200}));
  const e=quote(product('e',90,{environmental:0,social:0}));
  const w={economic:0,environmental:.8,social:.2};
  const first=rankSubstitutes(original,[d,b,c,a,e],w).ordered.map(row=>row.candidate.productId);
  expect(first).toEqual(['e','a1','b','d','c']);
  expect(rankSubstitutes(original,[c,e,a,b,d],w).ordered.map(row=>row.candidate.productId)).toEqual(first);
});
test('desempata por cobertura dentro del mismo costo con ambas opciones elegibles',() => {
  const base=quote(product('a',150,{environmental:0,social:0}));
  const partial=quote(product('b',150,{environmental:0,social:null}));
  const complete=quote(product('c',100,{environmental:0,social:0,quantity:400}));
  const opts=rankSubstitutes(base,[partial,complete],balanced).ordered;
  expect(opts.map(x=>x.candidate.productId)).toEqual(['c','b']);
});
test('sin precio original no puede formarse una referencia',() => {
  expect(quote(product('a',null))).toBeNull();
});

test('una declaración explícita de lactosa excluye el mismo candidato del ranking y de la mochila', () => {
  const original=product('original',100,{name:'Leche entera',category:'leche',group:'leche',unit:'L',quantity:1});
  const fake=product('otra',20,{name:'Leche sin lactosa',category:'leche',group:'leche',unit:'L',quantity:1});
  const demand=quantityTicks(1,'L');
  const need={ productId:'original',quantity:1,unit:'L',required:true,priority:1,allowAlternatives:true };
  expect(compatibleProduct(original,fake)).toBe(false);
  expect(prepareGroup(need,original,[original,fake],demand).group.options.map(row=>row.purchase.productId))
    .toEqual(['original']);
});
