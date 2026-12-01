import { barcodePattern, categoryExists, normalizeQuantity, searchKey } from './catalog-data';
import { Database } from './database';

interface Row {
  id: string; name: string; brand: string | null; group: string; quantity: number;
  unit: string; clp: number; source: string; classification: 'simulado';
  category: string; description: string; barcode: string | null; observedOn: string; priceSource: string;
  environment: number | null; social: number | null;
}
const text = (v: unknown): v is string => typeof v === 'string' && v.trim().length > 0;
const signal = (v: unknown) => v === null || (typeof v === 'number' && v >= 0 && v <= 1);
function date(value: unknown) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = new Date(value);
  return Number.isFinite(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}
function valid(row: unknown): row is Row {
  if (!row || typeof row !== 'object') return false;
  const r = row as Record<string, unknown>;
  return text(r.id) && /^demo-[a-z0-9-]+$/.test(r.id) && text(r.name) && (r.brand === null || text(r.brand)) &&
    text(r.group) && typeof r.category === 'string' && categoryExists(r.category) &&
    text(r.description) && text(r.priceSource) && date(r.observedOn) &&
    (r.barcode === null || (typeof r.barcode === 'string' && barcodePattern.test(r.barcode) && r.barcode.startsWith('TEST-'))) &&
    typeof r.quantity === 'number' && typeof r.unit === 'string' && normalizeQuantity(r.quantity, r.unit) !== null &&
    (r.unit !== 'unidad' || Number.isSafeInteger(r.quantity)) &&
    typeof r.clp === 'number' && Number.isInteger(r.clp) && r.clp >= 0 && r.clp <= 2147483647 &&
    signal(r.environment) && signal(r.social) && text(r.source) && r.classification === 'simulado';
}
export async function loadDataset(db: Database, input: unknown, preserveExisting = false) {
  if (!Array.isArray(input) || !input.length || !input.every(valid)) throw new Error('Fila inválida en dataset');
  const ids = new Set<string>();
  const codes = new Set<string>();
  const units = new Map<string,string>();
  for (const row of input) {
    if (ids.has(row.id)) throw new Error('ID duplicado: ' + row.id);
    const dimension = row.category + ':' + normalizeQuantity(row.quantity, row.unit)!.unit;
    if (row.barcode && codes.has(row.barcode)) throw new Error('Código duplicado: ' + row.barcode);
    if (row.barcode) codes.add(row.barcode);
    if (units.has(row.group) && units.get(row.group) !== dimension) throw new Error('Unidades incompatibles: ' + row.group);
    ids.add(row.id);
    units.set(row.group, dimension);
  }
  await db.$transaction(async tx => {
    const existingIds = new Set(preserveExisting
      ? (await tx.product.findMany({ where: { id: { in: [...ids] } }, select: { id: true } })).map(row => row.id)
      : []);
    for (const {id, name, brand, group, quantity, unit, source, classification, clp, environment, social, category, description, barcode, observedOn, priceSource} of input) {
      if (existingIds.has(id)) continue;
      const product = {id, name, brand, group, quantity, unit, source, classification, category, description, barcode,
        searchName: searchKey(name), searchBrand: brand ? searchKey(brand) : null};
      await tx.product.upsert({ where: { id }, create: product, update: product });
      const origin = {classification, source, productId: id};
      const price = { ...origin, id: id + '-price', clp, observedOn, source: priceSource };
      await tx.priceObservation.upsert({ where: { id: price.id }, create: price, update: price });
      for (const [dimension, value] of Object.entries({ environment, social })) {
        const evidence = { ...origin, dimension, value, id: id + '-' + dimension };
        await tx.sustainabilityEvidence.upsert({ where: { id: evidence.id }, create: evidence, update: evidence });
      }
    }
    if (preserveExisting && await tx.product.count({ where: { id: { in: [...ids] } } }) !== ids.size) {
      throw new Error('Faltan productos del dataset en SQLite.');
    }
  }, { timeout: 30000 });
}
