const { solve, OptimizationLimit } = require('../dist/knapsack');
const { prepareGroup, purchase, quantityTicks, shoppingResult } = require('../dist/shopping-model');
const weights = { economic: .5, environmental: .35, social: .15 };
const option = (id, cost, environmental = null, social = null) => ({ id, cost, environmental, social });
const group = (options, required = true, priority = 1) => ({ options, required, priority });

test('solución óptima conocida, presupuesto exacto y reconstrucción', () => {
  const groups = [group([option('a',3),option('b',5,1000)]),group([option('c',2),option('d',5,1000)])];
  const result = solve(groups, 7,{economic:0,environmental:1,social:0});
  expect(result.cost).toBe(7);
  expect(result.choices.map(item => item.id)).toEqual(['b','c']);
  expect(result.objective.environmental).toBe(.5);
});
test('presupuesto insuficiente, falta de alternativas y caso cero', () => {
  expect(solve([group([option('a',2)]),group([option('b',3)])],4,weights)).toEqual({ status:'infeasible', minimum:5, missing:[] });
  expect(solve([group([])],50,weights)).toEqual({status:'infeasible',minimum:null,missing:[0]});
  expect(solve([group([option('a',0,0)])],0,weights)).toMatchObject({status:'feasible',cost:0,objective:{economic:1,environmental:0}});
});
test('primero prioridad opcional, incluso con menor utilidad', () => {
  const groups = [group([option('a',1)]), group([option('b',2,1000)],false,1), group([option('c',3)],false,2)];
  const result = solve(groups,4,weights);
  expect(result.choices.map(x=>x?.id??null)).toEqual(['a',null,'c']);
  expect(result.priority).toBe(2);
});
test('evidencia ausente conserva factibilidad y no eleva utilidad', () => {
  const result = solve([group([option('unknown',5),option('known',5,500)]),group([option('other',1)])],10,weights);
  expect(result.choices[0].id).toBe('known');
  expect(result.objective.environmental).toBe(.25);
});
test('empates prefieren menor costo y luego primera alternativa', () => {
  const result = solve([group([option('expensive',2),option('first',1),option('second',1)])],2,
    {economic:0,environmental:1,social:0});
  expect(result.choices[0].id).toBe('first');
});
test('pesos y límites de entrada', () => {
  expect(() => solve([],1,weights)).toThrow(RangeError);
  expect(() => solve([group([])],500001,weights)).toThrow(RangeError);
  expect(() => solve([group([])],1,{economic:0,environmental:0,social:0})).toThrow(RangeError);
  expect(() => solve([group([])],1,{economic:.12345,environmental:.87655,social:0})).toThrow(RangeError);
  expect(() => solve([group(Array.from({length:11},(_,i)=>option(i,1)))],1,weights)).toThrow(OptimizationLimit);
});

function exhaustive(groups, budget, scaled) {
  let best;
  function visit(index, picks) {
    if (index < groups.length) {
      const size = groups[index].options.length;
      for (let i = groups[index].required ? 0 : -1; i < size; i++) visit(index+1, [...picks,i]);
      return;
    }
    let cost=0, priority=0, environmental=0, social=0;
    picks.forEach((pick, i) => {
      if (pick < 0) return;
      const candidate=groups[i].options[pick];
      cost+=candidate.cost;
      if (!groups[i].required) priority+=groups[i].priority;
      if (candidate.environmental !== null) environmental+=candidate.environmental;
      if (candidate.social !== null) social+=candidate.social;
    });
    if (cost > budget) return;
    const denominator=BigInt(groups.length*1000);
    const E = budget ? BigInt(budget-cost)*denominator*BigInt(scaled[0]) : denominator*BigInt(scaled[0]);
    const evidence=BigInt(environmental)*BigInt(scaled[1])+BigInt(social)*BigInt(scaled[2]);
    const rank=E+BigInt(budget || 1)*evidence;
    const tie=()=> {
      for (let i=picks.length-1;i>=0;i--) if (picks[i]!==best.picks[i]) return picks[i]<best.picks[i];
      return false;
    };
    if (!best || priority>best.priority || (priority===best.priority &&
      (rank>best.rank || (rank===best.rank && (cost<best.cost || (cost===best.cost && tie()))))))
      best={ picks,cost,priority,rank };
  }
  visit(0,[]);
  if (!best) return null;
  return {...best, utility:Number(best.rank)/(10000*groups.length*1000*(budget||1))};
}
test('referencia exhaustiva independiente en 300 escenarios reproducibles', () => {
  let seed=388401;
  const next=max=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)>>>8)%max;
  for (let trial=0;trial<300;trial++) {
    const instance=Array.from({length:1+next(5)},(_,i)=>group(
      Array.from({length:next(5)},(_,j)=>option(i+'-'+j,next(12),[null,0,500,1000][next(4)],[null,0,500,1000][next(4)])),
      next(3)!==0,1+next(3)));
    const scaled=[[10000,0,0],[0,10000,0],[5000,3500,1500],[2000,6000,2000]][next(4)];
    const w={economic:scaled[0]/10000,environmental:scaled[1]/10000,social:scaled[2]/10000};
    const budget=next(34);
    const expected=exhaustive(instance,budget,scaled);
    const actual=solve(instance,budget,w);
    if (!expected) { expect(actual.status).toBe('infeasible'); continue; }
    expect(actual.status).toBe('feasible');
    expect(actual.cost).toBe(expected.cost);
    expect(actual.priority).toBe(expected.priority);
    expect(actual.utility).toBeCloseTo(expected.utility,12);
    expect(actual.choices.map((x,i)=>x ? instance[i].options.indexOf(x) : -1)).toEqual(expected.picks);
  }
});

const price = (clp,source='Simulado') => ({clp,source,observedOn:'2026-11-30',classification:'simulado'});
function product(id,clp, env, {source='Caso 1', unit='g', quantity=500, priceSource='Simulado'}={}) {
  return {id,name:id,group:'grupo',category:'arroz',quantity,unit,source,classification:'simulado',
    prices:clp===null?[]:[price(clp,priceSource)],
    evidence:[{dimension:'environment',value:env,source,classification:'simulado'}]};
}
function need(productId, required=true) {
  return {productId,quantity:1,unit:'kg',required,priority:1,allowAlternatives:true};
}
test('varios envases, excedente y conversión incompatible', () => {
  expect(purchase(product('a',1300,0),quantityTicks(1100,'g'))).toMatchObject({packages:3,requested:1.1,acquired:1.5,excess:.4,unitPrice:2600,cost:3900});
  expect(purchase(product('a',1300,0),quantityTicks(1,'L'))).toBeNull();
});
test('filtro por escenario, unidad y procedencia del precio', () => {
  const a=product('a',1200,.5);
  const peers=[a,product('b',1000,1,{source:'Caso 2'}),product('c',500,1,{unit:'ml'}),product('d',1000,1,{priceSource:'Otro'})];
  expect(prepareGroup(need('a'),a,peers,quantityTicks(1,'kg')).group.options.map(x=>x.purchase.productId)).toEqual(['a']);
});
test('ahorro positivo y reducción por omisión separada', () => {
  const a=product('a',1200,.5), b=product('b',1000,.5), c=product('c',900,1);
  const measure=quantityTicks(1,'kg');
  const needs=[need('a'),need('c',false)];
  const result=shoppingResult({budget:2100,weights,needs},
    [prepareGroup(needs[0],a,[a,b],measure),prepareGroup(needs[1],c,[c],measure)]);
  expect(result).toMatchObject({originalCost:4200,comparableOriginalCost:2400,optimizedCost:2000,remainingBudget:100,
    saving:400,omittedOriginalCost:1800,omitted:['c'],impact:{environmental:{differencePoints:0,pairedCoverage:1}}});
});
test('ahorro negativo y comparación ambiental sobre evidencia compartida', () => {
  const a=product('a',100,.1), b=product('b',120,.9);
  const row=need('a');
  const result=shoppingResult({budget:1000,weights:{economic:0,environmental:1,social:0},needs:[row]},
    [prepareGroup(row,a,[a,b],quantityTicks(1,'kg'))]);
  expect(result.saving).toBe(-40);
  expect(result.impact.environmental.differencePoints).toBeCloseTo(80);
  expect(result.impact.social.differencePoints).toBeNull();
});
test('sin precio original no hay ahorro; original gratis sin porcentaje', () => {
  const measure=quantityTicks(1,'kg'), row=need('a'), b=product('b',50,null);
  for (const cost of [null,0]) {
    const a=product('a',cost,null);
    const result=shoppingResult({budget:100,weights,needs:[row]},[prepareGroup(row,a,[a,b],measure)]);
    expect(result.saving).toBe(cost===null?null:0);
    expect(result.savingPercent).toBeNull();
  }
});
test('rendimiento representativo al máximo de necesidades, alternativas y presupuesto', () => {
  const groups=Array.from({length:30},(_,i)=>group(Array.from({length:10},(_,j)=>option(
    i+'-'+j,1500+(i*31+j*307)%6000,(i*67+j*137)%1001,(i*79+j*111)%1001)),i%3!==0,1+i%5));
  const result=solve(groups,500000,weights);
  expect(result.status).toBe('feasible');
  expect(result.choices).toHaveLength(30);
  expect(result.cost).toBeLessThanOrEqual(500000);
  expect(result.diagnostics.transitions).toBeLessThan(3000000);
});
test('caso adverso detiene el cálculo exacto con error explícito', () => {
  const groups=Array.from({length:30},(_,i)=>group(Array.from({length:10},(_,j)=>{
    const value=(97+i%15)*j;
    return option(i+'-'+j,value,value);
  })));
  expect(()=>solve(groups,500000,{economic:0,environmental:1,social:0})).toThrow(OptimizationLimit);
},15000);
