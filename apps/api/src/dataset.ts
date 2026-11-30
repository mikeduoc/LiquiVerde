import { Database } from './database';

interface Row {
  id: string; name: string; brand: string | null; group: string; quantity: number;
  unit: string; clp: number; source: string; classification: 'simulado';
  environment: number | null; social: number | null;
}
const text = (v: unknown): v is string => typeof v === 'string' && v.trim().length > 0;
const signal = (v: unknown) => v === null || (typeof v === 'number' && v >= 0 && v <= 1);
function valid(row: unknown): row is Row {
  if (!row || typeof row !== 'object') return false;
  const r = row as Record<string, unknown>;
  return text(r.id) && /^demo-[a-z0-9-]+$/.test(r.id) && text(r.name) && (r.brand === null || text(r.brand)) &&
    text(r.group) && typeof r.quantity === 'number' && Number.isFinite(r.quantity) && r.quantity > 0 &&
    ['kg','L','unidad'].includes(String(r.unit)) && typeof r.unit === 'string' &&
    typeof r.clp === 'number' && Number.isInteger(r.clp) && r.clp >= 0 && r.clp <= 2147483647 &&
    signal(r.environment) && signal(r.social) && text(r.source) && r.classification === 'simulado';
}
export async function loadDataset(db: Database, input: unknown) {
  if (!Array.isArray(input) || !input.length || !input.every(valid)) throw new Error('Fila inválida en dataset');
  const ids = new Set<string>();
  const units = new Map<string,string>();
  for (const row of input) {
    if (ids.has(row.id)) throw new Error('ID duplicado: ' + row.id);
    if (units.has(row.group) && units.get(row.group) !== row.unit) throw new Error('Unidades incompatibles: ' + row.group);
    ids.add(row.id);
    units.set(row.group, row.unit);
  }
  await db.$transaction(async tx => {
    for (const {id, name, brand, group, quantity, unit, source, classification, clp, environment, social} of input) {
      const product = {id, name, brand, group, quantity, unit, source, classification};
      await tx.product.upsert({ where: { id }, create: product, update: product });
      const origin = {classification, source, productId: id};
      const price = { ...origin, id: id + '-price', clp };
      await tx.priceObservation.upsert({ where: { id: price.id }, create: price, update: price });
      for (const [dimension, value] of Object.entries({ environment, social })) {
        const evidence = { ...origin, dimension, value, id: id + '-' + dimension };
        await tx.sustainabilityEvidence.upsert({ where: { id: evidence.id }, create: evidence, update: evidence });
      }
    }
  });
}
