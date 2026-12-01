const { OpenFoodFacts, commercialCode } = require('../dist/open-food-facts');
const code = '3274080005003';
function found(attrs = {}) {
  return Response.json({ status: 'success', result: { id: 'product_found' },
    product: { code, product_name: 'Dato de prueba', environmental_score_grade: 'b', environmental_score_score: 72, ...attrs } });
}
test('decodifica v3.6, preserva ceros, atribuye campos y separa Green-Score', async () => {
  const send = jest.fn().mockResolvedValue(found({ nutriscore_score: 20 }));
  const result = await new OpenFoodFacts(100, 'Test/1', send).lookup('0' + code);
  expect(send.mock.calls[0][0].pathname).toBe('/api/v3.6/product/0' + code + '.json');
  expect(send.mock.calls[0][0].searchParams.get('cc')).toBe('cl');
  expect(send.mock.calls[0][0].searchParams.get('product_type')).toBe('food');
  expect(send.mock.calls[0][1]).toMatchObject({ headers: { 'User-Agent': 'Test/1' } });
  expect(result.attributes).toMatchObject({ greenScore: 72, brand: null });
  expect(result.attributeSources.brand).toEqual({ available: false, field: 'brands' });
  expect(result.provenance.classification).toBe('reportado');
});
test('score no aplicable sigue ausente aunque venga Nutri-Score', async () => {
  const send = jest.fn().mockResolvedValue(found({ environmental_score_grade: 'not-applicable', nutriscore_score: 20 }));
  expect((await new OpenFoodFacts(100,'Test/1',send).lookup(code)).attributes.greenScore).toBeNull();
});
test.each([
  () => new Response('{'),
  () => Response.json({ status:'success', result: { id:'product_found' }, product: {} }),
  () => found({code:'3017620422003'}),
  () => new Response('x'.repeat(65537))
])('rechaza respuesta mal formada o incompatible %#', async response => {
  const off = new OpenFoodFacts(100,'Test/1',jest.fn().mockResolvedValue(response()));
  await expect(off.lookup(code)).rejects.toMatchObject({reason:'unavailable'});
});
test.each([[404,'not-found'],[429,'limited'],[503,'unavailable']])('interpreta HTTP %i y limita repetición',async (status,reason) => {
  const send = jest.fn().mockResolvedValue(new Response(null,{status}));
  const off = new OpenFoodFacts(100,'Test/1',send);
  await expect(off.lookup(code)).rejects.toMatchObject({reason});
  await expect(off.lookup(code)).rejects.toMatchObject({reason});
  expect(send).toHaveBeenCalledTimes(1);
});
test('timeout con la señal de aborto y error de red',async () => {
  const send = jest.fn((_, options) => new Promise((resolve,reject) => {
    options.signal.addEventListener('abort', () => reject(options.signal.reason), {once:true});
  })).mockRejectedValueOnce(new TypeError('red'));
  const off = new OpenFoodFacts(100,'Test/1',send);
  await expect(off.lookup(code)).rejects.toMatchObject({reason:'unavailable'});
  await expect(off.lookup(code)).rejects.toMatchObject({reason:'unavailable'});
  expect(send.mock.calls[1][1].signal.aborted).toBe(true);
});
test('caché, coalescencia y vencimiento',async () => {
  let now = 0;
  const send = jest.fn(async () => found());
  const off = new OpenFoodFacts(100,'Test/1',send,()=>now);
  const [first, second] = await Promise.all([off.lookup(code),off.lookup('0'+code)]);
  expect(first).toBe(second);
  expect(await off.lookup(code)).toBe(first);
  expect(send).toHaveBeenCalledTimes(1);
  now = 600001;
  await off.lookup(code);
  expect(send).toHaveBeenCalledTimes(2);
});
test('rechaza códigos de prueba y GTIN inválidos sin consultar',async () => {
  const send = jest.fn();
  const off = new OpenFoodFacts(100,'Test/1',send);
  expect(commercialCode(code)).toBe(true);
  expect(commercialCode('0'+code)).toBe(true);
  for (const bad of ['TEST-001', '3274080005004', '00000000', code+'\n'])
    await expect(off.lookup(bad)).rejects.toMatchObject({reason:'invalid'});
  expect(send).not.toHaveBeenCalled();
});

test('respeta el presupuesto de doce consultas por minuto', async () => {
  let now = 0;
  const send = jest.fn(async () => new Response(null,{status:404}));
  const off = new OpenFoodFacts(100,'Test/1',send,()=>now);
  const mockCode = i => {
    const base = String(9940000 + i);
    const sum = [...base].reverse().reduce((total,digit,index) => total + Number(digit) * (index % 2 ? 1 : 3),0);
    return base + ((10 - sum % 10) % 10);
  };
  for (let i=0;i<12;i++) await expect(off.lookup(mockCode(i))).rejects.toMatchObject({reason:'not-found'});
  await expect(off.lookup(mockCode(12))).rejects.toMatchObject({reason:'limited'});
  expect(send).toHaveBeenCalledTimes(12);
  now = 60001;
  await expect(off.lookup(mockCode(12))).rejects.toMatchObject({reason:'not-found'});
  expect(send).toHaveBeenCalledTimes(13);
});
