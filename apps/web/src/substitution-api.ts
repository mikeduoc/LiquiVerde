import { purchase, weights, type Purchase, type Weights } from './shopping-api';

interface Comparison { originalPoints: number; alternativePoints: number; difference: number }
interface Highlight { productId: string; name: string }
export interface Alternative {
  candidate: Purchase; saving: number; savingPercent: number | null; environmental: Comparison | null; social: Comparison | null;
  scores: { economic: number; environmental: number | null; social: number | null }; score: number;
  compared: (keyof Weights)[]; coverage: number; eligible: boolean; betterByPreferences: boolean; explanation: string[];
}
export interface SubstitutionResult {
  product: { id: string; name: string; group: string; category: string | null };
  original: Purchase | null; requested: { quantity: number; unit: string }; weights: Weights; limit: number; threshold: number;
  methodology: 'liquiverde-substitution-v1'; limitations: string[];
  reason: 'evaluated' | 'no-compatible' | 'missing-reference'; evaluated: number; eligibleCount: number;
  baselineScore: number | null; range: { lower: number; upper: number } | null;
  recommended: Alternative[]; insufficient: Alternative[];
  highlights: Record<'cheapest' | 'environmental' | 'social' | 'preferences', Highlight | null>; hasImprovement: boolean;
}
const record = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const text = (v: unknown) => typeof v === 'string' && v.trim().length > 0;
const texts = (v: unknown) => Array.isArray(v) && v.every(text);
const number = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
const points = (v: unknown) => number(v) && v >= 0 && v <= 100 + 1e-10;
const fraction = (v: unknown) => number(v) && v >= 0 && v <= 1;
const integer = (v: unknown): v is number => number(v) && Number.isSafeInteger(v) && v >= 0;
function comparison(v: unknown) {
  return v === null || (record(v) && points(v.originalPoints) && points(v.alternativePoints) && number(v.difference));
}
function alternative(v: unknown, eligible: boolean): v is Alternative {
  return record(v) && v.candidate !== null && purchase(v.candidate) && Number.isSafeInteger(v.saving) &&
    (v.savingPercent === null || number(v.savingPercent)) && comparison(v.environmental) && comparison(v.social) &&
    record(v.scores) && points(v.scores.economic) && (v.scores.environmental === null || points(v.scores.environmental)) &&
    (v.scores.social === null || points(v.scores.social)) && points(v.score) && fraction(v.coverage) &&
    Array.isArray(v.compared) && v.compared.every(x => ['economic','environmental','social'].includes(x)) &&
    v.eligible === eligible && typeof v.betterByPreferences === 'boolean' && texts(v.explanation);
}
function highlight(v: unknown) {
  return v === null || (record(v) && text(v.productId) && text(v.name));
}
export function validSubstitution(v: unknown): v is SubstitutionResult {
  if (!record(v) || !record(v.product) || !text(v.product.id) || !text(v.product.name) || !text(v.product.group) ||
      !(v.product.category === null || text(v.product.category)) || !purchase(v.original) ||
      !record(v.requested) || !number(v.requested.quantity) || v.requested.quantity <= 0 ||
      !['g','kg','ml','L','unidad'].some(unit => unit === (v.requested as Record<string, unknown>).unit) ||
      !weights(v.weights) || !integer(v.limit) || v.limit < 1 || v.limit > 50 || v.threshold !== 0.7 ||
      v.methodology !== 'liquiverde-substitution-v1' || !texts(v.limitations) ||
      !['evaluated','no-compatible','missing-reference'].some(reason => reason === v.reason) ||
      !integer(v.evaluated) || !integer(v.eligibleCount) || v.eligibleCount > v.evaluated ||
      !(v.baselineScore === null || points(v.baselineScore)) ||
      !(v.range === null || (record(v.range) && integer(v.range.lower) && integer(v.range.upper) && v.range.lower <= v.range.upper)) ||
      !Array.isArray(v.recommended) || !v.recommended.every(row => alternative(row, true)) ||
      !Array.isArray(v.insufficient) || !v.insufficient.every(row => alternative(row, false)) ||
      !record(v.highlights) || typeof v.hasImprovement !== 'boolean') return false;
  const highlights = v.highlights;
  return v.recommended.length + v.insufficient.length === Math.min(v.limit, v.evaluated) &&
    ['cheapest','environmental','social','preferences'].every(key => highlight(highlights[key])) &&
    (v.reason === 'missing-reference' ? v.original === null && v.evaluated === 0 :
      v.original !== null && (v.reason === 'evaluated') === (v.evaluated > 0));
}
export async function substitutes(productId: string, quantity: string, unit: string, w: Weights, signal?: AbortSignal) {
  const query = new URLSearchParams({ quantity, unit, economic: w.economic.toFixed(4),
    environmental: w.environmental.toFixed(4), social: w.social.toFixed(4) });
  const res = await fetch('/api/products/' + encodeURIComponent(productId) + '/substitutes?' + query, { signal });
  const value: unknown = await res.json();
  if (!res.ok) throw new Error(record(value) && typeof value.message === 'string' ? value.message : 'Error HTTP ' + res.status);
  if (!validSubstitution(value) || value.product.id !== productId)
    throw new Error('La respuesta de sustitución no tiene el formato esperado.');
  return value;
}
