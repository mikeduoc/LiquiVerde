import { normalizeQuantity, searchKey } from './catalog-data';
import type { Product } from './catalog';
import { evidenceScale, limits, solve, type Group } from './knapsack';
import type { Weights } from './scoring';

export interface Need {
  productId: string;
  quantity: number;
  unit: string;
  required: boolean;
  priority: number;
  allowAlternatives: boolean;
}
export interface ShoppingRequest { budget: number; weights: Weights; needs: Need[] }
const measureScale = 1000000;
export const maximumDemandTicks = 1000000000;
export function quantityTicks(quantity: number, unit: string) {
  const normalized = normalizeQuantity(quantity, unit);
  if (!normalized || (unit === 'unidad' && !Number.isInteger(quantity))) return null;
  const scaled = normalized.amount * measureScale;
  const ticks = Math.round(scaled);
  if (ticks < 1 || !Number.isSafeInteger(ticks) || Math.abs(scaled - ticks) > 1e-6) return null;
  return { ticks, unit: normalized.unit };
}
export type Measure = NonNullable<ReturnType<typeof quantityTicks>>;

function recordEvidence(product: Product, dimension: 'environment' | 'social') {
  const observation = product.evidence.find(item => item.dimension === dimension);
  if (!observation || observation.classification !== 'simulado' || observation.source !== product.source ||
      !observation.source || observation.value === null || !Number.isFinite(observation.value) ||
      observation.value < 0 || observation.value > 1) return null;
  return { value: observation.value, source: observation.source, classification: observation.classification,
    method: 'indicador-simulado-v1' };
}
function quotedPrice(product: Product) {
  if (product.classification !== 'simulado') return undefined;
  return product.prices.find(price => price.classification === 'simulado' &&
    Number.isSafeInteger(price.clp) && price.clp >= 0 && price.observedOn &&
    /^\d{4}-\d{2}-\d{2}$/.test(price.observedOn) && price.source.trim());
}

export function purchase(product: Product, demand: Measure) {
  const price = quotedPrice(product);
  const pack = quantityTicks(product.quantity, product.unit);
  if (!price || !pack || pack.unit !== demand.unit) return null;
  const packages = Math.ceil(demand.ticks / pack.ticks);
  const acquired = packages * pack.ticks;
  const cost = packages * price.clp;
  if (!Number.isSafeInteger(acquired) || !Number.isSafeInteger(cost) || cost > Math.floor(Number.MAX_SAFE_INTEGER / limits.needs))
    return null;
  const environmentalEvidence = recordEvidence(product, 'environment');
  const socialEvidence = recordEvidence(product, 'social');
  return {
    productId: product.id, name: product.name, packages, packageQuantity: product.quantity, packageUnit: product.unit,
    requested: demand.ticks / measureScale, acquired: acquired / measureScale, excess: (acquired - demand.ticks) / measureScale,
    unit: demand.unit, packagePrice: price.clp, unitPrice: price.clp / (pack.ticks / measureScale), cost,
    price: { source: price.source, observedOn: price.observedOn!, classification: price.classification, currency: 'CLP', market: 'CL' },
    environmentalEvidence, socialEvidence
  };
}
export type Purchase = NonNullable<ReturnType<typeof purchase>>;
export type Evidence = NonNullable<Purchase['environmentalEvidence']>;

export function comparableEvidence(original: Evidence | null | undefined, candidate: Evidence | null | undefined) {
  return !!original && !!candidate && original.source === candidate.source &&
    original.method === candidate.method && original.classification === candidate.classification;
}

export function sameProductScenario(original: Product, candidate: Product) {
  return !!original.category && candidate.category === original.category && candidate.group === original.group &&
    candidate.classification === original.classification && candidate.source === original.source;
}

export function compatibleAlternative(original: Product, candidate: Product) {
  if (original.id === candidate.id || !sameProductScenario(original, candidate)) return false;
  const lactoseFree = (item: Product) => /\b(sin lactosa|deslactosad[ao]s?)\b/.test(searchKey(item.name + ' ' + (item.description ?? '')));
  return original.category !== 'leche' || lactoseFree(original) === lactoseFree(candidate);
}

export function samePriceScenario(original: Purchase, candidate: Purchase) {
  return original.price.source === candidate.price.source && original.price.observedOn === candidate.price.observedOn &&
    original.price.classification === candidate.price.classification &&
    original.price.currency === candidate.price.currency && original.price.market === candidate.price.market;
}
type Choice = { purchase: Purchase; cost: number; environmental: number | null; social: number | null };
export interface Prepared {
  need: Need;
  original: Purchase | null;
  name: string;
  group: Group<Choice>;
}
export function prepareGroup(need: Need, original: Product, peers: Product[], demand: Measure): Prepared {
  const baseline = purchase(original, demand);
  const options: Choice[] = [];
  for (const candidate of peers) {
    const isOriginal = candidate.id === original.id;
    if (!isOriginal && (!need.allowAlternatives || !compatibleAlternative(original, candidate))) continue;
    const option = isOriginal ? baseline : purchase(candidate, demand);
    if (!option) continue;
    if (baseline && !samePriceScenario(baseline, option)) continue;
    options.push({ purchase: option, cost: option.cost,
      environmental: option.environmentalEvidence ? Math.round(option.environmentalEvidence.value * evidenceScale) : null,
      social: option.socialEvidence ? Math.round(option.socialEvidence.value * evidenceScale) : null });
  }
  return { need, original: baseline, name: original.name, group: { required: need.required, priority: need.priority, options } };
}

function total(purchases: (Purchase | null)[]) {
  return purchases.some(value => value === null) ? null : purchases.reduce((sum, value) => sum + value!.cost, 0);
}

function impact(lines: { original: Purchase | null; selected: Purchase | null }[], key: 'environmentalEvidence' | 'socialEvidence') {
  let originalCoverage = 0, optimizedCoverage = 0, paired = 0, before = 0, after = 0;
  for (const { original, selected } of lines) {
    const left = original?.[key], right = selected?.[key];
    if (left) originalCoverage++;
    if (right) optimizedCoverage++;
    if (!left || !right || !comparableEvidence(left, right)) continue;
    paired++;
    before += left.value;
    after += right.value;
  }
  return {
    originalPoints: paired ? 100 * before / paired : null,
    optimizedPoints: paired ? 100 * after / paired : null,
    differencePoints: paired ? 100 * (after - before) / paired : null,
    originalCoverage: lines.length ? originalCoverage / lines.length : 0,
    optimizedCoverage: lines.length ? optimizedCoverage / lines.length : 0,
    pairedCoverage: lines.length ? paired / lines.length : 0
  };
}

export function shoppingResult(input: ShoppingRequest, prepared: Prepared[]) {
  const solution = solve(prepared.map(item => item.group), input.budget, input.weights);
  const lines = prepared.map((item, i) => ({
    ...item.need, name: item.name, original: item.original,
    selected: solution.status === 'feasible' ? solution.choices[i]?.purchase ?? null : null
  }));
  const common = {
    budget: input.budget, weights: input.weights, lines, originalCost: total(lines.map(line => line.original)),
    methodology: 'liquiverde-mckp-v1', classification: 'simulado', minimumBudget: solution.minimum,
    limitations: [
      'Precios y señales del catálogo simulado. Cada necesidad utiliza un único producto en envases enteros.',
      'La diferencia en puntos usa solo pares con evidencia comparable. Los puntos no representan kg de CO₂e.',
      'La falta de evidencia reduce la contribución utilizable en el optimizador y no equivale a cero puntos observados.'
    ]
  };
  if (solution.status === 'infeasible') return { ...common, status: solution.status,
    missing: solution.missing.map(index => lines[index].productId),
    explanation: solution.missing.length ? 'Hay necesidades obligatorias sin alternativa válida.' :
      'El presupuesto es menor que el costo mínimo de las necesidades obligatorias.' };

  const covered = lines.filter(line => line.selected !== null);
  const omitted = lines.filter(line => line.selected === null);
  const comparableOriginalCost = total(covered.map(line => line.original));
  const saving = comparableOriginalCost === null || !covered.length ? null : comparableOriginalCost - solution.cost;
  return {
    ...common, status: solution.status, covered: covered.map(line => line.productId), omitted: omitted.map(line => line.productId),
    optimizedCost: solution.cost, remainingBudget: input.budget - solution.cost, comparableOriginalCost,
    saving, savingPercent: saving === null || !comparableOriginalCost ? null : saving * 100 / comparableOriginalCost,
    omittedOriginalCost: total(omitted.map(line => line.original)),
    impact: { environmental: impact(covered, 'environmentalEvidence'), social: impact(covered, 'socialEvidence') },
    evidenceCoverage: {
      environmental: lines.filter(line => line.selected?.environmentalEvidence).length / lines.length,
      social: lines.filter(line => line.selected?.socialEvidence).length / lines.length
    },
    objective: solution.objective, utility: solution.utility, optionalPriority: solution.priority,
    diagnostics: solution.diagnostics,
    explanation: 'Primero maximiza la prioridad opcional cubierta. Después maximiza la utilidad bajo el presupuesto.'
  };
}
