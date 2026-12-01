import type { Need } from './shopping-api';

export type Draft = Omit<Need, 'quantity' | 'priority'> & { name: string; quantity: string; priority: string; groupKey: string };

export function groupKey(category: string | null, group: string, unit: string) {
  return JSON.stringify([category, group, unit === 'g' ? 'kg' : unit === 'ml' ? 'L' : unit]);
}

export function chooseSubstitute(drafts: Draft[], originalId: string, candidate: Pick<Draft, 'productId' | 'name' | 'groupKey' | 'quantity' | 'unit'>) {
  const original = drafts.find(row => row.productId === originalId);
  if (drafts.some(row => row.productId === candidate.productId ||
      (row.productId !== originalId && row.groupKey === candidate.groupKey)))
    throw new Error('La lista ya tiene un producto de este grupo. Consolida la necesidad antes de continuar.');
  if (original && (original.groupKey !== candidate.groupKey || original.unit !== candidate.unit ||
      Number(original.quantity) !== Number(candidate.quantity)))
    throw new Error('Vuelve a consultar con la cantidad y unidad actuales de la lista antes de reemplazar el producto.');
  if (!original && drafts.length >= 30) throw new Error('La lista admite hasta 30 necesidades.');
  const replacement = original
    ? { ...original, productId: candidate.productId, name: candidate.name }
    : { ...candidate, required: true, allowAlternatives: true, priority: '1' };
  return original ? drafts.map(row => row === original ? replacement : row) : [...drafts, replacement];
}
