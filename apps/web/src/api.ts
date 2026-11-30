interface Product { id: string; name: string; quantity: number; unit: string; prices: { clp: number; classification: string }[] }
const record = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null;
const text = (v: unknown) => typeof v === 'string' && v.trim().length > 0;
function product(v: unknown): v is Product {
  return record(v) && text(v.id) && text(v.name) && typeof v.quantity === 'number' && Number.isFinite(v.quantity) && v.quantity > 0 &&
    text(v.unit) && Array.isArray(v.prices) && v.prices.every(p => record(p) && typeof p.clp === 'number' &&
      Number.isSafeInteger(p.clp) && p.clp >= 0 && text(p.classification)) &&
    Array.isArray(v.evidence) && v.evidence.every(e => record(e) && text(e.dimension) &&
      (e.value === null || (typeof e.value === 'number' && e.value >= 0 && e.value <= 1)));
}
async function read(path: string, signal?: AbortSignal): Promise<unknown> {
  const res = await fetch('/api/' + path, { signal });
  if (!res.ok) throw new Error('Error HTTP ' + res.status);
  return res.json();
}
export async function catalog(signal?: AbortSignal) {
  const health = await read('health', signal);
  if (!record(health) || health.process !== 'up') throw new Error('Proceso no disponible');
  const rows = await read('products', signal);
  if (!Array.isArray(rows) || !rows.every(product)) throw new Error('Formato de catálogo inválido');
  return rows;
}
