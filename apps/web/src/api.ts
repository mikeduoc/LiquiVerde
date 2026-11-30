export interface Product {
  id: string; name: string; quantity: number; unit: string; classification: string;
  brand: string | null; category: string | null; description: string | null; barcode: string | null;
  source: string; group: string;
  prices: { clp: number; classification: string; source: string; observedOn: string | null;
    comparable: { clp: number; unit: string } | null }[];
  evidence: { dimension: string; value: number | null; source: string; classification: string }[];
}
interface Category { id: string; name: string }
interface Page { items: Product[]; page: number; pageSize: number; total: number }
const record = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null;
const text = (v: unknown) => typeof v === 'string' && v.trim().length > 0;
const optional = (v: unknown) => v === null || text(v);
const nonnegative = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v) && v >= 0;
const count = (v: unknown): v is number => nonnegative(v) && Number.isSafeInteger(v);
function product(v: unknown): v is Product {
  return record(v) && text(v.id) && text(v.name) && nonnegative(v.quantity) && v.quantity > 0 &&
    text(v.unit) && text(v.source) && text(v.group) && text(v.classification) &&
    optional(v.brand) && optional(v.category) && optional(v.description) && optional(v.barcode) &&
    Array.isArray(v.prices) && v.prices.every(p => record(p) && count(p.clp) && text(p.classification) &&
      text(p.source) && optional(p.observedOn) && (p.comparable === null ||
        (record(p.comparable) && nonnegative(p.comparable.clp) && text(p.comparable.unit)))) &&
    Array.isArray(v.evidence) && v.evidence.every(e => record(e) && text(e.dimension) &&
      text(e.source) && text(e.classification) && (e.value === null || (nonnegative(e.value) && e.value <= 1)));
}
async function read(path: string, signal?: AbortSignal): Promise<unknown> {
  const res = await fetch('/api/' + path, { signal });
  if (res.status === 404 && path.startsWith('products/')) throw new Error('Producto o código inexistente.');
  if (!res.ok) throw new Error('Error HTTP ' + res.status);
  return res.json();
}
export async function catalog(signal?: AbortSignal, params = new URLSearchParams()): Promise<Page> {
  const health = await read('health', signal);
  if (!record(health) || health.process !== 'up') throw new Error('Proceso no disponible');
  const result = await read('products' + (params.size ? '?' + params : ''), signal);
  if (!record(result) || !Array.isArray(result.items) || !result.items.every(product) ||
      !count(result.page) || result.page < 1 || !count(result.pageSize) || result.pageSize < 1 || !count(result.total))
    throw new Error('Formato de catálogo inválido');
  return { items: result.items, page: result.page, pageSize: result.pageSize, total: result.total };
}
export async function detail(kind: 'id' | 'barcode', value: string, signal?: AbortSignal) {
  const result = await read('products/' + (kind === 'barcode' ? 'barcode/' : '') + encodeURIComponent(value), signal);
  if (!product(result)) throw new Error('Formato de catálogo inválido');
  return result;
}
export async function categories(signal?: AbortSignal): Promise<Category[]> {
  const result = await read('categories', signal);
  if (!Array.isArray(result) || !result.every(row => record(row) && text(row.id) && text(row.name)))
    throw new Error('Formato de categorías inválido');
  return result;
}
