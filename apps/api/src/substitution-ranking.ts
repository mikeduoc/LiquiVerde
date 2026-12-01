import { searchKey } from './catalog-data';
import type { Product } from './catalog';
import { comparableEvidence, samePriceScenario, sameProductScenario, type Evidence, type Purchase } from './shopping-model';
import { dimensions, validWeights, type Weights } from './scoring';

export const methodology = 'liquiverde-substitution-v1';
export const threshold = 0.7;

export function compatibleProduct(original: Product, candidate: Product) {
  if (original.id === candidate.id || !sameProductScenario(original, candidate)) return false;
  const lactoseFree = (item: Product) => /\b(sin lactosa|deslactosad[ao]s?)\b/.test(searchKey(item.name + ' ' + (item.description ?? '')));
  return original.category !== 'leche' || lactoseFree(original) === lactoseFree(candidate);
}

function compareEvidence(original: Evidence | null, candidate: Evidence | null) {
  if (!original || !candidate || !comparableEvidence(original, candidate)) return null;
  const originalPoints = original.value * 100;
  const alternativePoints = candidate.value * 100;
  return { originalPoints, alternativePoints, difference: alternativePoints - originalPoints };
}

export function rankSubstitutes(original: Purchase, purchases: Purchase[], weights: Weights) {
  if (!validWeights(weights)) throw new RangeError('Pesos inválidos');
  const options = purchases.filter(candidate => candidate.productId !== original.productId &&
    candidate.unit === original.unit && candidate.requested === original.requested && candidate.acquired >= original.requested &&
    samePriceScenario(original, candidate));
  let lower = original.cost;
  let upper = original.cost;
  for (const candidate of options) {
    lower = Math.min(lower, candidate.cost);
    upper = Math.max(upper, candidate.cost);
  }
  const economicValue = (cost: number) => upper === lower ? 100 : 100 * (1 - (cost - lower) / (upper - lower));
  const totalWeight = dimensions.reduce((total, key) => total + weights[key], 0);
  const utility = (scores: Record<keyof Weights, number | null>) =>
    dimensions.reduce((total, key) => total + weights[key] * (scores[key] ?? 0), 0) / totalWeight;
  const baselineScore = utility({
    economic: economicValue(original.cost),
    environmental: original.environmentalEvidence ? original.environmentalEvidence.value * 100 : null,
    social: original.socialEvidence ? original.socialEvidence.value * 100 : null
  });
  const ordered = options.map(candidate => {
    const environmental = compareEvidence(original.environmentalEvidence, candidate.environmentalEvidence);
    const social = compareEvidence(original.socialEvidence, candidate.socialEvidence);
    const scores = { economic: economicValue(candidate.cost), environmental: environmental?.alternativePoints ?? null,
      social: social?.alternativePoints ?? null };
    const compared = dimensions.filter(key => scores[key] !== null);
    const coverage = compared.reduce((total, key) => total + weights[key], 0) / totalWeight;
    const eligible = coverage >= threshold - Number.EPSILON;
    const saving = original.cost - candidate.cost;
    const score = utility(scores);
    const betterByPreferences = eligible && score > baselineScore;
    const explanation = [
      'Misma categoría, grupo de uso, unidad comparable y escenario de precio. Los envases cubren la cantidad solicitada.',
      saving === 0 ? 'Mismo costo efectivo que el original.' :
        saving > 0 ? 'Menor costo efectivo para cubrir la cantidad.' : 'Mayor costo efectivo para cubrir la cantidad.',
      environmental === null ? 'Indicador ambiental no comparable.' : environmental.difference > 0
        ? 'Mejora el indicador ambiental del modelo.' : environmental.difference < 0
          ? 'Empeora el indicador ambiental del modelo.' : 'Empata el indicador ambiental del modelo.',
      social === null ? 'Indicador social no comparable.' : social.difference > 0
        ? 'Mejora el indicador social del modelo.' : social.difference < 0
          ? 'Empeora el indicador social del modelo.' : 'Empata el indicador social del modelo.',
      !eligible ? 'Cobertura inferior al 70 %.' : betterByPreferences ? 'Mejora la utilidad conservadora según tus pesos.' :
        'La utilidad conservadora no supera la del original.'
    ];
    return { candidate, saving, savingPercent: original.cost ? 100 * saving / original.cost : null,
      environmental, social, scores, score, compared, coverage, eligible, betterByPreferences, explanation };
  }).sort((a,b) => Number(b.eligible) - Number(a.eligible) || b.score - a.score || a.candidate.cost - b.candidate.cost ||
    b.coverage - a.coverage || a.candidate.excess - b.candidate.excess ||
    (a.candidate.productId < b.candidate.productId ? -1 : a.candidate.productId > b.candidate.productId ? 1 : 0));

  // Los destacados se calculan sobre todo el conjunto y solo cuando mejoran la referencia.
  const best = (metric: (row: typeof ordered[number]) => number) => {
    let winner: typeof ordered[number] | undefined;
    let improvement = 0;
    for (const row of ordered) {
      const value = metric(row);
      if (value > improvement) {
        improvement = value;
        winner = row;
      }
    }
    return winner ? { productId: winner.candidate.productId, name: winner.candidate.name } : null;
  };
  const highlights = {
    cheapest: best(row => row.saving),
    environmental: best(row => row.environmental?.difference ?? 0),
    social: best(row => row.social?.difference ?? 0),
    preferences: best(row => row.betterByPreferences ? row.score - baselineScore : 0)
  };
  return { ordered, baselineScore, range: { lower, upper }, highlights };
}
