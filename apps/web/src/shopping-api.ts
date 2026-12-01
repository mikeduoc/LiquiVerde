export interface Weights { economic: number; environmental: number; social: number }
export interface Need {
  productId: string; quantity: number; unit: string; required: boolean; priority: number; allowAlternatives: boolean;
}
export interface ShoppingRequest { budget: number; weights: Weights; needs: Need[] }
interface Evidence { value: number; source: string; classification: string; method: string }
export interface Purchase {
  productId: string; name: string; packages: number; packageQuantity: number; packageUnit: string;
  requested: number; acquired: number; excess: number; unit: string; packagePrice: number; unitPrice: number; cost: number;
  price: { source: string; observedOn: string; classification: string; currency: string; market: string };
  environmentalEvidence: Evidence | null; socialEvidence: Evidence | null;
}
interface Line extends Need { name: string; original: Purchase | null; selected: Purchase | null }
interface Comparison {
  originalPoints: number | null; optimizedPoints: number | null; differencePoints: number | null;
  originalCoverage: number; optimizedCoverage: number; pairedCoverage: number;
}
interface Common {
  budget: number; weights: Weights; lines: Line[]; classification: string; methodology: string;
  minimumBudget: number | null; originalCost: number | null; explanation: string; limitations: string[];
}
export type ShoppingResult = Common & (
  { status: 'infeasible'; missing: string[] } |
  { status: 'feasible'; covered: string[]; omitted: string[]; optimizedCost: number; remainingBudget: number;
    comparableOriginalCost: number | null; saving: number | null; savingPercent: number | null; omittedOriginalCost: number | null;
    impact: { environmental: Comparison; social: Comparison }; evidenceCoverage: { environmental: number; social: number };
    objective: Weights; utility: number; optionalPriority: number;
    diagnostics: { transitions: number; peakStates: number; retained: number } }
);

const record = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value);
const number = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value);
const nonnegative = (value: unknown): value is number => number(value) && value >= 0;
const fraction = (value: unknown): value is number => nonnegative(value) && value <= 1;
const integer = (value: unknown): value is number => nonnegative(value) && Number.isSafeInteger(value);
const money = (value: unknown) => value === null || integer(value);
const metric = (value: unknown) => value === null || number(value);
const text = (value: unknown): value is string => typeof value === 'string' && value.trim().length > 0;
const texts = (value: unknown): value is string[] => Array.isArray(value) && value.every(text);
const units = ['g','kg','ml','L','unidad'];
const unit = (value: unknown) => text(value) && units.includes(value);
export const weights = (v: unknown): v is Weights => record(v) && fraction(v.economic) && fraction(v.environmental) && fraction(v.social);

function evidence(v: unknown): v is Evidence | null {
  return v === null || (record(v) && fraction(v.value) && text(v.source) && text(v.classification) && text(v.method));
}
export function purchase(v: unknown): v is Purchase | null {
  return v === null || (record(v) && text(v.productId) && text(v.name) && unit(v.unit) && unit(v.packageUnit) &&
    integer(v.packages) && v.packages > 0 && nonnegative(v.packageQuantity) && v.packageQuantity > 0 &&
    nonnegative(v.requested) && nonnegative(v.acquired) && nonnegative(v.excess) &&
    integer(v.packagePrice) && nonnegative(v.unitPrice) && integer(v.cost) && record(v.price) &&
    text(v.price.source) && text(v.price.observedOn) && text(v.price.classification) &&
    v.price.currency === 'CLP' && v.price.market === 'CL' &&
    evidence(v.environmentalEvidence) && evidence(v.socialEvidence));
}
function line(v: unknown): v is Line {
  return record(v) && text(v.productId) && text(v.name) && nonnegative(v.quantity) && v.quantity > 0 && unit(v.unit) &&
    typeof v.required === 'boolean' && integer(v.priority) && v.priority > 0 &&
    typeof v.allowAlternatives === 'boolean' && purchase(v.original) && purchase(v.selected);
}
function comparison(v: unknown): v is Comparison {
  return record(v) && metric(v.originalPoints) && metric(v.optimizedPoints) && metric(v.differencePoints) &&
    fraction(v.originalCoverage) && fraction(v.optimizedCoverage) && fraction(v.pairedCoverage);
}
export function validShoppingResult(v: unknown): v is ShoppingResult {
  if (!record(v) || !integer(v.budget) || !weights(v.weights) || !Array.isArray(v.lines) || !v.lines.length ||
      !v.lines.every(line) || v.classification !== 'simulado' || v.methodology !== 'liquiverde-mckp-v1' ||
      !money(v.minimumBudget) || !money(v.originalCost) || !text(v.explanation) || !texts(v.limitations)) return false;
  if (v.status === 'infeasible') return texts(v.missing);
  return v.status === 'feasible' && texts(v.covered) && texts(v.omitted) &&
    integer(v.optimizedCost) && integer(v.remainingBudget) && v.optimizedCost + v.remainingBudget === v.budget &&
    money(v.comparableOriginalCost) && (v.saving === null || Number.isSafeInteger(v.saving)) &&
    metric(v.savingPercent) && money(v.omittedOriginalCost) && integer(v.optionalPriority) &&
    weights(v.objective) && fraction(v.utility) && record(v.impact) &&
    comparison(v.impact.environmental) && comparison(v.impact.social) && record(v.evidenceCoverage) &&
    fraction(v.evidenceCoverage.environmental) && fraction(v.evidenceCoverage.social) && record(v.diagnostics) &&
    integer(v.diagnostics.transitions) && integer(v.diagnostics.peakStates) && integer(v.diagnostics.retained);
}
export async function optimize(input: ShoppingRequest, signal?: AbortSignal) {
  const res = await fetch('/api/shopping-lists/optimize', {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(input), signal
  });
  const body: unknown = await res.json();
  if (!res.ok) throw new Error(record(body) && text(body.message) ? body.message : 'Error HTTP ' + res.status);
  if (!validShoppingResult(body)) throw new Error('La respuesta de optimización no tiene el formato esperado.');
  return body;
}
