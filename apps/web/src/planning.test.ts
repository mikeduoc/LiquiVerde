import { describe, expect, test } from 'vitest';
import { addComparison } from './comparison-selection';
import { summarizeHistory } from './dashboard';
import { appendHistory, emptyDraft, readLocal, requestFromDraft, sameRequest, stores, validSnapshot, writeLocal,
  type DraftState, type HistoryEntry } from './local-storage';
import type { Purchase, ShoppingResult } from './shopping-api';

const draft: DraftState = {
  budget: '8000', preferences: { economic:'20', environmental:'60', social:'20' },
  rows: [{ productId:'demo-01', name:'Arroz largo', unit:'kg', quantity:'1.1', groupKey:'["arroz","arroz","kg"]',
    required:false, priority:'5', allowAlternatives:false }]
};
const request = requestFromDraft(draft)!;
const price: Purchase['price'] = { source:'Prueba', observedOn:'2026-01-01', classification:'simulado', currency:'CLP', market:'CL' };
const purchase = (cost: number): Purchase => ({
  productId:'demo-01', name:'Arroz largo', packages:2, packageQuantity:1, packageUnit:'kg', unit:'kg',
  requested:1.1, acquired:2, excess:.9, packagePrice:cost / 2, unitPrice:cost / 2, cost, price,
  environmentalEvidence:null, socialEvidence:null
});
const unknown = { originalPoints:null, optimizedPoints:null, differencePoints:null,
  originalCoverage:0, optimizedCoverage:0, pairedCoverage:0 };
type Feasible = Extract<ShoppingResult, { status:'feasible' }>;
function snapshot(index: number, original = 2000, optimized = 1500, extra: Partial<Feasible> = {}): HistoryEntry {
  const result: Feasible = {
    budget:request.budget, weights:request.weights, lines:[{ ...request.needs[0], name:'Arroz largo',
      original:purchase(original), selected:purchase(optimized) }], classification:'simulado', methodology:'liquiverde-mckp-v1',
    minimumBudget:0, originalCost:original, explanation:'Fixture de prueba', limitations:['Simulado'], status:'feasible',
    covered:['demo-01'], omitted:[], optimizedCost:optimized, remainingBudget:request.budget - optimized,
    comparableOriginalCost:original, saving:original - optimized, savingPercent: original ? 100 * (original - optimized) / original : null,
    omittedOriginalCost:0, impact:{ environmental:unknown, social:unknown }, evidenceCoverage:{ environmental:0, social:0 },
    objective:{ economic:0, environmental:0, social:0 }, utility:0, optionalPriority:5, diagnostics:{ transitions:1, peakStates:1, retained:1 },
    ...extra
  };
  return { id:'00000000-0000-4000-8000-' + String(index).padStart(12,'0'), calculatedAt:'2026-01-01T00:00:00.000Z', draft, request, result };
}
const memory = (raw: string | null = null) => {
  const data = { raw };
  return () => ({ getItem: () => data.raw, setItem: (_: string, value: string) => { data.raw = value; } });
};
const envelope = (data: unknown) => JSON.stringify({ version:1, data });

describe('selección local', () => {
  test('agrega dos y cuatro, descarta duplicados y permite quitar y readmitir', () => {
    const two = ['demo-01','demo-02'].reduce(addComparison, []);
    expect(two).toHaveLength(2);
    expect(addComparison(two,'demo-02')).toBe(two);
    const four = ['demo-03','demo-04'].reduce(addComparison, two);
    expect(addComparison(four,'demo-05')).toBe(four);
    expect(addComparison(four.filter(id => id !== 'demo-01'),'demo-05')).toEqual(['demo-02','demo-03','demo-04','demo-05']);
    expect(readLocal(stores.comparison,memory(envelope([...four,'demo-05']))).value).toEqual(four);
  });
});

describe('borrador y persistencia', () => {
  test('recupera productos, presupuesto, prioridades y preferencias después de escribir', () => {
    const access = memory();
    expect(writeLocal(stores.draft,draft,access)).toBe('');
    expect(readLocal(stores.draft,access)).toEqual({ value:draft, error:'' });
    expect(request.needs[0]).toMatchObject({ quantity:1.1,required:false,allowAlternatives:false,priority:5 });
    writeLocal(stores.draft,emptyDraft,access);
    expect(readLocal(stores.draft,access).value).toEqual(emptyDraft);
  });
  test.each(['{',JSON.stringify({version:2,data:draft}),envelope({rows:null})])('se recupera de un documento inválido %s', raw => {
    expect(readLocal(stores.draft,memory(raw))).toEqual({ value:emptyDraft,error:expect.stringMatching(/dañada|versión/) });
  });
  test('rescata filas válidas y descarta duplicados, campos extraños y unidades incompatibles', () => {
    const row = draft.rows[0];
    const recovered = readLocal(stores.draft,memory(envelope({ ...draft, rows:[
      row,row,{...row, productId:'../mal'},{...row,productId:'demo-02',unit:'L'},
      {...row,productId:'demo-03',quantity:'NaN'}, {...row,productId:'demo-04',groupKey:'["otro","otro","kg"]',quantity:'2'}
    ] })));
    expect(recovered.value.rows.map(row => row.productId)).toEqual(['demo-01','demo-04']);
    expect(recovered.error).toContain('recuperaron');
  });
  test('conserva ediciones transitorias y bloquea solicitudes inválidas', () => {
    for (const quantity of ['', '0','0.0000001','1001']) {
      const value = { ...draft,rows:[{...draft.rows[0],quantity}] };
      expect(readLocal(stores.draft,memory(envelope(value))).value).toEqual(value);
      expect(requestFromDraft(value)).toBeUndefined();
    }
    expect(requestFromDraft({...draft,budget:'500001'})).toBeUndefined();
    expect(requestFromDraft({...draft,preferences:{...draft.preferences,economic:'29'}})).toBeUndefined();
    expect(requestFromDraft({...draft,rows:[{...draft.rows[0],priority:'1001'}]})).toBeUndefined();
  });
  test('distingue almacenamiento bloqueado y fallo de escritura', () => {
    expect(readLocal(stores.draft,() => { throw Error('SecurityError'); }).error).toContain('no está disponible');
    const full = () => ({ getItem:() => null, setItem:() => { throw Error('QuotaExceededError'); } });
    expect(writeLocal(stores.draft,draft,full)).toContain('lleno');
  });
});

describe('instantáneas', () => {
  test('guarda una sola vez y recupera los importes históricos, sin reemplazar el borrador actual', () => {
    const access = memory();
    const entry = snapshot(1);
    const first = appendHistory([],entry);
    expect(appendHistory(first.entries,entry).entries).toBe(first.entries);
    expect(writeLocal(stores.history,first.entries,access)).toBe('');
    expect(readLocal(stores.history,access).value).toEqual([entry]);
    expect(entry.draft).toEqual(draft);
    expect(entry.request).toEqual(requestFromDraft(entry.draft));
    expect(sameRequest(entry.request, requestFromDraft({...draft,budget:'7999'}))).toBe(false);
    expect(sameRequest(entry.request, requestFromDraft({...draft,rows:[{...draft.rows[0],quantity:'2'}]}))).toBe(false);
  });
  test('conserva los registros válidos si hay uno manipulado, y permite eliminar y vaciar', () => {
    const entry = snapshot(1);
    const next = snapshot(2);
    const access = memory(envelope([{...entry,id:'inválido'},entry,{...next, result:{...next.result, optimizedCost:7}},next]));
    expect(readLocal(stores.history,access)).toEqual({ value:[entry,next],error:expect.stringContaining('recuperaron') });
    expect(validSnapshot(request,{...entry.result, saving:42})).toBe(false);
    writeLocal(stores.history,[next],access);
    expect(readLocal(stores.history,access).value).toEqual([next]);
    writeLocal(stores.history,[],access);
    expect(readLocal(stores.history,access).value).toEqual([]);
  });
  test('admite 50 registros y rechaza el siguiente sin eliminar registros', () => {
    const items = Array.from({length:50},(_,i) => snapshot(i));
    const next = appendHistory(items,snapshot(51));
    expect(next.error).toContain('50');
    expect(next.entries).toBe(items);
  });
});

describe('dashboard', () => {
  test('historial vacío, cobertura desconocida y denominador cero', () => {
    expect(summarizeHistory([])).toMatchObject({ feasible:0,rate:null,avoided:null,environmental:{points:null},social:{points:null} });
    expect(summarizeHistory([snapshot(1,0,0)]).rate).toBeNull();
  });
  test('pondera por costo original y conserva aumentos y omisiones por separado', () => {
    const summary = summarizeHistory([snapshot(1,2000,1000),snapshot(2,8000,8200,{omittedOriginalCost:300})]);
    expect(summary).toMatchObject({ original:10000,optimized:9200,savings:800,rate:.08,increased:1,avoided:300 });
  });
  test('excluye metodologías incompatibles y usa solo pares conocidos en cada dimensión', () => {
    const incompatible = snapshot(3,2000,1000,{methodology:'otro'});
    const noPrice = snapshot(4,0,1000,{comparableOriginalCost:null,saving:null});
    const environmental = { ...unknown, originalPoints:50,optimizedPoints:60,differencePoints:10,pairedCoverage:.5 };
    const good = snapshot(1,2000,1000,{ impact:{environmental,social:unknown} });
    expect(summarizeHistory([good,noPrice,incompatible])).toMatchObject({ comparable:1,excluded:2,savings:1000,
      environmental:{count:1,points:10,coverage:.5},social:{count:0,points:null,coverage:null} });
  });
});
