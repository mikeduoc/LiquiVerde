export const dimensions = ['economic', 'environmental', 'social'] as const;
export type Dimension = typeof dimensions[number];
export type Weights = Record<Dimension, number>;
export const defaults: Readonly<Weights> = { economic: 0.5, environmental: 0.35, social: 0.15 };
export const weightTolerance = 1e-9;

export function validWeights(weights: Weights) {
  return dimensions.every(key => Number.isFinite(weights[key]) && weights[key] >= 0) &&
    Math.abs(dimensions.reduce((sum, key) => sum + weights[key], 0) - 1) <= weightTolerance;
}

export function combine(scores: Record<Dimension, number | null>, weights: Weights = defaults) {
  if (!validWeights(weights)) throw new RangeError('Pesos inválidos');
  const evaluated = dimensions.filter(key => scores[key] !== null);
  if (evaluated.some(key => !Number.isFinite(scores[key]) || scores[key]! < 0 || scores[key]! > 100))
    throw new RangeError('Puntuación fuera de rango');
  const active = dimensions.filter(key => weights[key] > 0);
  const available = active.filter(key => scores[key] !== null);
  const denominator = available.reduce((sum, key) => sum + weights[key], 0);
  const total = active.reduce((sum, key) => sum + weights[key], 0);
  const coverage = denominator / total;
  const complete = available.length === active.length;
  const score = denominator > 0
    ? Math.min(100, available.reduce((sum, key) => sum + weights[key] * scores[key]!, 0) / (complete ? 1 : denominator))
    : null;
  const status = score === null ? 'unavailable' : complete ? 'complete' : 'partial';
  return { score, status, coverage, weights, evaluated, eligibleByCoverage: coverage >= 0.7 - Number.EPSILON };
}

export interface ComparablePrice {
  productId: string; clp: number; currency: string; unit: string; category: string; group: string;
  market: string; date: string; source: string; classification: string;
}
const context = ['currency', 'unit', 'category', 'group', 'market', 'date', 'source', 'classification'] as const;
export function economicScore(target: ComparablePrice, peers: ComparablePrice[]) {
  const values = [target.clp];
  const ids = new Set([target.productId]);
  if (!Number.isFinite(target.clp) || target.clp < 0 || context.some(key => !target[key])) return null;
  for (const peer of peers) {
    if (ids.has(peer.productId) || !Number.isFinite(peer.clp) || peer.clp < 0 ||
        !context.every(key => peer[key] === target[key])) continue;
    values.push(peer.clp);
    ids.add(peer.productId);
  }
  const lower = values.reduce((a, b) => Math.min(a, b));
  const upper = values.reduce((a, b) => Math.max(a, b));
  if (ids.size < 2 || upper === lower) return null;
  const ratio = Math.max(0, Math.min(1, (target.clp - lower) / (upper - lower)));
  return { value: 100 * (1 - ratio), lower, upper, samples: ids.size };
}

export function scaleEvidence(value: number | null, method: string, expected: string, max: number) {
  if (method !== expected || value === null || !Number.isFinite(value) || value < 0 || value > max) return null;
  return value / max * 100;
}
