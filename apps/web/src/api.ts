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
export function product(v: unknown): v is Product {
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
  if (res.status === 429 && path.endsWith('/analysis')) throw new Error('Open Food Facts alcanzó su límite de consultas. Intenta más tarde.');
  if (res.status === 503 && path.endsWith('/analysis')) throw new Error('Open Food Facts no está disponible temporalmente. El catálogo local sigue disponible.');
  if (res.status === 400 && path.endsWith('/analysis')) throw new Error('El código o identificador ingresado no es válido.');
  if (!res.ok) throw new Error('Error HTTP ' + res.status);
  return res.json();
}
export async function catalog(signal?: AbortSignal, params = new URLSearchParams()): Promise<Page> {
  const health = await read('health', signal);
  if (!record(health) || health.process !== 'up') throw new Error('Proceso no disponible');
  return products(signal, params);
}
export async function products(signal?: AbortSignal, params = new URLSearchParams()): Promise<Page> {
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

export const dimensions = ['economic', 'environmental', 'social'] as const;
type Dimension = typeof dimensions[number];
interface Assessment { value: number | null; source: string | null; method: string; explanation: string }
interface Score {
  score: number | null;
  status: 'complete' | 'partial' | 'unavailable';
  coverage: number;
  eligibleByCoverage: boolean;
  evaluated: Dimension[];
  weights: Record<Dimension, number>;
  dimensions: Record<Dimension, Assessment>;
  limitations: string[];
}
interface ExternalProduct {
  code: string;
  attributionUrl: string;
  attributes: {
    name: string | null; brand: string | null; quantity: string | null; ingredients: string | null;
    greenGrade: string | null; greenScore: number | null; updatedAt: string | null;
    categoryTags: string[] | null; labelTags: string[] | null; countryTags: string[] | null;
  };
  provenance: { source: string; queriedAt: string; method: string; classification: 'reportado'; limitations: string };
}
type AnalysisResponse = { classification: string; analysis: Score } &
  ({ origin: 'local'; product: Product } | { origin: 'open-food-facts'; product: ExternalProduct });
const fraction = (v: unknown) => nonnegative(v) && v <= 1;
const points = (v: unknown) => v === null || (nonnegative(v) && v <= 100);
const strings = (v: unknown) => Array.isArray(v) && v.every(text);

function score(v: unknown): v is Score {
  if (!record(v) || !record(v.dimensions) || !record(v.weights)) return false;
  const { dimensions: values, weights } = v;
  return points(v.score) && fraction(v.coverage) && typeof v.eligibleByCoverage === 'boolean' &&
    ['complete', 'partial', 'unavailable'].some(status => status === v.status) &&
    Array.isArray(v.evaluated) && v.evaluated.every(item => dimensions.includes(item)) &&
    strings(v.limitations) && dimensions.every(key => {
      const entry = values[key];
      return fraction(weights[key]) && record(entry) && points(entry.value) &&
        optional(entry.source) && text(entry.method) && text(entry.explanation);
    });
}
function external(v: unknown): v is ExternalProduct {
  if (!record(v) || typeof v.code !== 'string' || !/^(?:[0-9]{8}|[0-9]{12,14})$/.test(v.code) ||
      v.attributionUrl !== 'https://world.openfoodfacts.org/product/' + v.code ||
      !record(v.attributes) || !record(v.provenance) || !record(v.attributeSources)) return false;
  const { attributes, provenance, attributeSources } = v;
  const names = ['name','brand','quantity','ingredients','updatedAt','greenGrade'];
  const lists = ['categoryTags','labelTags','countryTags'];
  return names.every(key => optional(attributes[key])) &&
    lists.every(key => attributes[key] === null || strings(attributes[key])) && points(attributes.greenScore) &&
    [...names, ...lists, 'greenScore'].every(key => {
      const meta = attributeSources[key];
      return record(meta) && text(meta.field) && meta.available === (attributes[key] !== null);
    }) &&
    provenance.source === 'Open Food Facts' && provenance.classification === 'reportado' &&
    text(provenance.queriedAt) && text(provenance.method) && text(provenance.limitations);
}
export async function analyze(kind: 'id' | 'barcode', value: string, signal?: AbortSignal): Promise<AnalysisResponse> {
  const path = 'products/' + (kind === 'barcode' ? 'barcode/' : '') + encodeURIComponent(value) + '/analysis';
  const result = await read(path, signal);
  if (!record(result) || !text(result.classification) || !score(result.analysis))
    throw new Error('Formato de análisis inválido.');
  if (result.origin === 'local' && product(result.product))
    return { origin: result.origin, product: result.product, analysis: result.analysis, classification: result.classification as string };
  if (result.origin === 'open-food-facts' && result.classification === 'reportado' && external(result.product))
    return { origin: result.origin, product: result.product, analysis: result.analysis, classification: result.classification };
  throw new Error('Formato de análisis inválido.');
}
