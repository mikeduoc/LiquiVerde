import { dimensions, validWeights, type Weights } from './scoring';

export const limits = { needs: 30, alternatives: 10, budget: 500000, transitions: 3000000, retained: 250000 } as const;
const weightScale = 10000;
export const evidenceScale = 1000;
export type Option = { cost: number; environmental: number | null; social: number | null };
export type Group<T extends Option> = { required: boolean; priority: number; options: T[] };
interface State<T> {
  cost: number;
  priority: number;
  benefit: number;
  previous?: State<T>;
  choice: T | null;
}
export class OptimizationLimit extends Error {}

export function optimizerWeights(weights: Weights) {
  if (!validWeights(weights) || dimensions.some(key =>
    Math.abs(weights[key] * weightScale - Math.round(weights[key] * weightScale)) > 1e-8))
    throw new RangeError('Los pesos deben sumar 1 y admitir hasta cuatro decimales.');
  return {
    economic: Math.round(weights.economic * weightScale),
    environmental: Math.round(weights.environmental * weightScale),
    social: Math.round(weights.social * weightScale)
  };
}

export function solve<T extends Option>(groups: Group<T>[], budget: number, weights: Weights) {
  const w = optimizerWeights(weights);
  if (!Number.isInteger(budget) || budget < 0 || budget > limits.budget || !groups.length || groups.length > limits.needs)
    throw new RangeError('Presupuesto o número de necesidades fuera de rango.');
  const missing: number[] = [];
  let minimum = 0;
  for (const [index, group] of groups.entries()) {
    if (group.options.length > limits.alternatives) throw new OptimizationLimit('La necesidad supera diez alternativas válidas.');
    if (!Number.isInteger(group.priority) || group.priority < 1 || group.priority > 1000)
      throw new RangeError('Prioridad inválida.');
    for (const option of group.options) {
      if (!Number.isSafeInteger(option.cost) || option.cost < 0 || option.cost > Math.floor(Number.MAX_SAFE_INTEGER / limits.needs) ||
          [option.environmental, option.social].some(value => value !== null &&
            (!Number.isInteger(value) || value < 0 || value > evidenceScale)))
        throw new RangeError('Costo o evidencia fuera de rango.');
    }
    if (group.required && !group.options.length) missing.push(index);
    if (group.required && group.options.length) minimum += Math.min(...group.options.map(option => option.cost));
  }
  if (missing.length || minimum > budget)
    return { status: 'infeasible' as const, missing, minimum: missing.length ? null : minimum };

  let frontier: State<T>[] = [{ cost: 0, priority: 0, benefit: 0, choice: null }];
  let transitions = 0;
  let retained = 1;
  let peakStates = 1;
  for (const group of groups) {
    const next = new Map<number, State<T>>();
    const choices = group.required ? group.options : [null, ...group.options];
    // El orden de alternativas fija el desempate desde la última necesidad hacia la primera.
    for (const choice of choices) {
      const cost = choice?.cost ?? 0;
      const bonus = w.environmental * (choice?.environmental ?? 0) + w.social * (choice?.social ?? 0);
      const priority = !group.required && choice ? group.priority : 0;
      for (const state of frontier) {
        if (++transitions > limits.transitions) throw new OptimizationLimit('La instancia supera el límite de transiciones exactas.');
        const newCost = state.cost + cost;
        if (newCost > budget) break;
        const newPriority = state.priority + priority;
        const benefit = state.benefit + bonus;
        const old = next.get(newCost);
        if (!old || newPriority > old.priority || (newPriority === old.priority && benefit > old.benefit))
          next.set(newCost, { cost: newCost, priority: newPriority, benefit, previous: state, choice });
      }
    }
    peakStates = Math.max(peakStates, next.size);
    let bestPriority = -1;
    let bestBenefit = -1;
    frontier = [...next.values()].sort((a,b) => a.cost - b.cost).filter(state => {
      if (state.priority < bestPriority || (state.priority === bestPriority && state.benefit <= bestBenefit)) return false;
      bestPriority = state.priority;
      bestBenefit = state.benefit;
      return true;
    });
    retained += frontier.length;
    if (retained > limits.retained) throw new OptimizationLimit('La instancia supera el límite de estados para reconstrucción.');
  }
  const rank = (state: State<T>) => budget
    ? state.benefit * budget - w.economic * evidenceScale * groups.length * state.cost
    : state.benefit;
  let winner = frontier[0];
  for (const state of frontier) {
    if (state.priority > winner.priority || (state.priority === winner.priority && rank(state) > rank(winner)))
      winner = state;
  }
  const choices: (T | null)[] = [];
  for (let state = winner; state.previous; state = state.previous) choices.push(state.choice);
  choices.reverse();
  const objective = {
    economic: budget === 0 ? 1 : 1 - winner.cost / budget,
    environmental: choices.reduce((sum, choice) => sum + (choice?.environmental ?? 0), 0) / (groups.length * evidenceScale),
    social: choices.reduce((sum, choice) => sum + (choice?.social ?? 0), 0) / (groups.length * evidenceScale)
  };
  const utility = (w.economic * objective.economic + w.environmental * objective.environmental + w.social * objective.social) / weightScale;
  return { status: 'feasible' as const, choices, cost: winner.cost, priority: winner.priority, minimum, objective, utility,
    diagnostics: { transitions, peakStates, retained } };
}
