const { combine, economicScore, scaleEvidence } = require('../dist/scoring');
const values = { economic: 80, environmental: 60, social: 40 };

test('puntuación completa con los pesos predeterminados', () => {
  expect(combine(values)).toMatchObject({ score: 67, status: 'complete', coverage: 1, eligibleByCoverage: true });
});
test('puntuación parcial renormalizada con cobertura sobre el umbral', () => {
  const result = combine({ ...values, social: null });
  expect(result).toMatchObject({ status: 'partial', eligibleByCoverage: true });
  expect(result.coverage).toBeCloseTo(0.85);
  expect(result.score).toBeCloseTo(61 / 0.85);
});
test('cobertura insuficiente y cero válido', () => {
  expect(combine({ economic: null, environmental: 0, social: null })).toMatchObject({
    score: 0, coverage: 0.35, status: 'partial', eligibleByCoverage: false
  });
});
test('sin evidencia o sin dimensiones disponibles con peso positivo', () => {
  expect(combine({ economic: null, environmental: null, social: null })).toMatchObject({ score: null, coverage: 0, status: 'unavailable' });
  expect(combine({ ...values, economic: null }, { economic: 1, environmental: 0, social: 0 }).score).toBeNull();
});
test('pesos personalizados y cobertura al 70 por ciento', () => {
  expect(combine(values, { economic: 0.2, environmental: 0.3, social: 0.5 }).score).toBeCloseTo(54);
  expect(combine({ ...values, environmental: null }, { economic: 0.2, environmental: 0.3, social: 0.5 }).eligibleByCoverage).toBe(true);
});
test.each([
  { economic: 0, environmental: 0, social: 0 },
  { economic: -0.01, environmental: 1, social: 0.01 },
  { economic: NaN, environmental: 0, social: 0.15 },
  { economic: 0.5, environmental: 0.3, social: 0.15 },
  { economic: Infinity, environmental: 0, social: 0 }
])('rechaza pesos inválidos %#', weights => expect(() => combine(values, weights)).toThrow('Pesos'));

const price = { productId: 'target', clp: 1500, currency: 'CLP', unit: 'kg', category: 'arroz', group: 'arroz',
  market: 'CL', date: '2026-11-30', source: 'Escenario', classification: 'simulado' };
const range = [{ ...price, productId: 'low', clp: 1000 }, { ...price, productId: 'high', clp: 2000 }];
test('normalización económica y monotonía', () => {
  expect(economicScore(price, range)).toEqual({ value: 50, lower: 1000, upper: 2000, samples: 3 });
  expect(economicScore({ ...price, clp: 1750 }, range).value).toBe(25);
});
test('sin división por cero ni comparaciones con otras unidades, fechas, fuentes o mercados', () => {
  expect(economicScore(price, [{ ...price, productId: 'same' }])).toBeNull();
  for (const override of [{ unit:'L' }, { market:'FR' }, { source:'Otro' }, { date:'2026-11-29' },
    { currency:'USD' }, { classification:'reportado' }, { group:'leche' }]) {
    expect(economicScore(price, [{ ...range[0], ...override }])).toBeNull();
  }
});
test('evidencia incompatible o ausente queda desconocida', () => {
  expect(scaleEvidence(0.5, 'simulado', 'simulado', 1)).toBe(50);
  expect(scaleEvidence(0.5, 'simulado', 'green-score', 100)).toBeNull();
  expect(scaleEvidence(null, 'simulado', 'simulado', 1)).toBeNull();
  expect(scaleEvidence(110, 'green-score', 'green-score', 100)).toBeNull();
});
