import { useRef, useState } from 'react';
import { defaultPreferences, toWeights, validPreferences, type PreferencesValue } from './preferences';
import { validShoppingResult, type ShoppingRequest, type ShoppingResult } from './shopping-api';
import type { Draft } from './shopping-draft';

const record = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);
export const productId = (v: unknown): v is string => typeof v === 'string' && /^[a-zA-Z0-9][a-zA-Z0-9_-]{0,79}$/.test(v);
const unit = (v: unknown): v is string => typeof v === 'string' && ['g','kg','ml','L','unidad'].includes(v);
const entryText = (v: unknown, max: number): v is string => typeof v === 'string' && v.length <= max;
const numericEdit = (v: unknown): v is string => entryText(v, 24) && /^(?:\d+(?:\.\d*)?|\.\d+)?$/.test(v);
const budgetOk = (v: string) => /^\d+$/.test(v) && Number(v) <= 500000;
export const historyLimit = 50;
const storageLimit = 1_500_000;
export type DraftState = { rows: Draft[]; budget: string; preferences: PreferencesValue };
export type HistoryEntry = { id: string; calculatedAt: string; draft: DraftState; request: ShoppingRequest; result: ShoppingResult };
export const emptyDraft: DraftState = { rows: [], budget: '5000', preferences: defaultPreferences };
export function draftHasContent(draft: DraftState) {
  return !!draft.rows.length || draft.budget !== emptyDraft.budget ||
    (Object.keys(defaultPreferences) as (keyof PreferencesValue)[]).some(key => draft.preferences[key] !== defaultPreferences[key]);
}

export function quantityIsValid(value: string, unit: string) {
  if (!numericEdit(value)) return false;
  const n = Number(value);
  const ticks = (unit === 'g' || unit === 'ml' ? n / 1000 : n) * 1e6;
  return ticks >= 1 - 1e-6 && ticks <= 1e9 + 1e-6 && Math.abs(ticks - Math.round(ticks)) <= 1e-6 &&
    (unit !== 'unidad' || Number.isInteger(n));
}

export function requestFromDraft(draft: DraftState): ShoppingRequest | undefined {
  if (!budgetOk(draft.budget) || !validPreferences(draft.preferences) || !draft.rows.length || draft.rows.length > 30 ||
      !draft.rows.every(row => quantityIsValid(row.quantity, row.unit) && /^\d+$/.test(row.priority) &&
        Number(row.priority) >= 1 && Number(row.priority) <= 1000)) return;
  return { budget: Number(draft.budget), weights: toWeights(draft.preferences), needs: draft.rows.map(row => ({
    productId: row.productId, quantity: Number(row.quantity), unit: row.unit, required: row.required,
    priority: Number(row.priority), allowAlternatives: row.allowAlternatives
  })) };
}

function draftRow(v: unknown): v is Draft {
  if (!record(v) || !productId(v.productId) || !entryText(v.name, 300) || !v.name.trim() || !numericEdit(v.quantity) ||
      !numericEdit(v.priority) || !unit(v.unit) || typeof v.required !== 'boolean' ||
      typeof v.allowAlternatives !== 'boolean' || !entryText(v.groupKey, 450)) return false;
  try {
    const key: unknown = JSON.parse(v.groupKey);
    return Array.isArray(key) && key.length === 3 && JSON.stringify(key) === v.groupKey &&
      (key[0] === null || entryText(key[0], 80)) && entryText(key[1], 300) &&
      key[2] === (v.unit === 'g' ? 'kg' : v.unit === 'ml' ? 'L' : v.unit);
  } catch { return false; }
}

function collect<T>(input: unknown[], validate: (item: unknown) => item is T, key: (item: T) => string, max: number,
  group?: (item: T) => string) {
  const values: T[] = [];
  const ids = new Set<string>(), groups = new Set<string>();
  for (const item of input) {
    if (!validate(item) || ids.has(key(item)) || (group && groups.has(group(item)))) continue;
    ids.add(key(item));
    if (group) groups.add(group(item));
    values.push(item);
    if (values.length === max) break;
  }
  return { value: values, damaged: values.length !== input.length };
}

function decodeDraft(v: unknown) {
  if (!record(v) || !Array.isArray(v.rows)) return;
  const rows = collect(v.rows, draftRow, row => row.productId, 30, row => row.groupKey);
  const preferences = v.preferences;
  const valid = record(preferences) && numericEdit(preferences.economic) && numericEdit(preferences.environmental) &&
    numericEdit(preferences.social);
  const budget = numericEdit(v.budget) ? v.budget : undefined;
  return { value: { rows: rows.value, budget: budget ?? emptyDraft.budget,
    preferences: valid ? { economic: preferences.economic, environmental: preferences.environmental, social: preferences.social } :
      emptyDraft.preferences } as DraftState, damaged: rows.damaged || !valid || budget === undefined };
}

export function sameRequest(expected: ShoppingRequest, actual: unknown): boolean {
  if (!record(actual) || !record(actual.weights) || !Array.isArray(actual.needs) ||
      actual.needs.length !== expected.needs.length || expected.budget !== actual.budget) return false;
  const weights = actual.weights;
  return (Object.keys(expected.weights) as (keyof ShoppingRequest['weights'])[]).every(key => expected.weights[key] === weights[key]) &&
    expected.needs.every((need, i) => {
      const received: unknown = (actual.needs as unknown[])[i];
      return record(received) && (Object.keys(need) as (keyof typeof need)[]).every(key => need[key] === received[key]);
    });
}

export function validSnapshot(request: ShoppingRequest, result: unknown): result is ShoppingResult {
  if (!record(result) || !Array.isArray(result.lines) || result.lines.length !== request.needs.length ||
      !validShoppingResult(result) || !sameRequest(request, { budget: result.budget, weights: result.weights, needs: result.lines })) return false;
  const totalOriginal = (lines: ShoppingResult['lines']) => lines.some(line => line.original === null)
    ? null : lines.reduce((total, line) => total + line.original!.cost, 0);
  if (!result.lines.every(line => !line.original || line.original.productId === line.productId) ||
      result.originalCost !== totalOriginal(result.lines)) return false;
  if (result.status === 'infeasible') return result.lines.every(line => line.selected === null) &&
    result.missing.every(id => request.needs.some(need => need.required && need.productId === id));
  const covered = result.lines.filter(line => line.selected);
  const omitted = result.lines.filter(line => !line.selected);
  const knownPoints = (value: number | null, low: number) => value === null || (value >= low && value <= 100.0000000001);
  const percent = result.saving !== null && result.comparableOriginalCost
    ? 100 * result.saving / result.comparableOriginalCost : null;
  return omitted.every(line => !line.required) &&
    JSON.stringify(covered.map(line => line.productId)) === JSON.stringify(result.covered) &&
    JSON.stringify(omitted.map(line => line.productId)) === JSON.stringify(result.omitted) &&
    result.optimizedCost === covered.reduce((total, line) => total + line.selected!.cost, 0) &&
    result.comparableOriginalCost === totalOriginal(covered) && result.omittedOriginalCost === totalOriginal(omitted) &&
    result.savingPercent === percent &&
    [result.comparableOriginalCost, result.omittedOriginalCost].every(value =>
      value === null || value <= Number.MAX_SAFE_INTEGER / historyLimit) &&
    Object.values(result.impact).every(value => knownPoints(value.originalPoints, 0) && knownPoints(value.optimizedPoints, 0) &&
      knownPoints(value.differencePoints, -100.0000000001) &&
      (value.differencePoints === null ? value.pairedCoverage === 0 : value.pairedCoverage > 0)) &&
    (result.saving === null ? !covered.length || result.comparableOriginalCost === null :
      !!covered.length && result.comparableOriginalCost !== null && result.saving === result.comparableOriginalCost - result.optimizedCost);
}

export function appendHistory(entries: HistoryEntry[], entry: HistoryEntry) {
  if (entries.some(item => item.id === entry.id)) return { entries, error: '' };
  if (entries.length >= historyLimit) return { entries, error: 'El historial admite hasta 50 registros. Elimina uno para guardar otro.' };
  return { entries: [entry, ...entries], error: '' };
}

function historyEntry(v: unknown): v is HistoryEntry {
  if (!record(v) || typeof v.id !== 'string' || !/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/.test(v.id) ||
      typeof v.calculatedAt !== 'string' || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(v.calculatedAt) ||
      !Number.isFinite(Date.parse(v.calculatedAt))) return false;
  const draft = decodeDraft(v.draft);
  const request = draft && !draft.damaged ? requestFromDraft(draft.value) : undefined;
  return !!request && sameRequest(request, v.request) && validSnapshot(request, v.result);
}

export const stores = {
  draft: { key: 'liquiverde:draft:v1', initial: emptyDraft, decode: decodeDraft },
  comparison: { key: 'liquiverde:comparison:v1', initial: [] as string[],
    decode: (v: unknown) => Array.isArray(v) ? collect(v, productId, id => id, 4) : undefined },
  history: { key: 'liquiverde:history:v1', initial: [] as HistoryEntry[],
    decode: (v: unknown) => Array.isArray(v) ? collect(v, historyEntry, entry => entry.id, historyLimit) : undefined }
};
type Store<T> = { key: string; initial: T; decode: (value: unknown) => { value: T; damaged: boolean } | undefined };
type StorageAccess = () => Pick<Storage, 'getItem' | 'setItem'>;
export function readLocal<T>(store: Store<T>, access: StorageAccess = () => window.localStorage) {
  let raw: string | null;
  try { raw = access().getItem(store.key); }
  catch { return { value: store.initial, error: 'El almacenamiento local no está disponible.' }; }
  if (raw === null) return { value: store.initial, error: '' };
  try {
    if (raw.length > storageLimit) throw new Error();
    const data: unknown = JSON.parse(raw);
    const decoded = record(data) && data.version === 1 ? store.decode(data.data) : undefined;
    if (decoded) return { value: decoded.value,
      error: decoded.damaged ? 'Algunos datos locales estaban dañados. Se recuperaron los registros válidos.' : '' };
  } catch { /* El contenido no es un documento válido de LiquiVerde. */ }
  return { value: store.initial, error: 'No se pudo leer una sección guardada. Está dañada o usa otra versión.' };
}
export function writeLocal<T>(store: Store<T>, value: T, access: StorageAccess = () => window.localStorage) {
  try {
    const raw = JSON.stringify({ version: 1, data: value });
    if (raw.length > storageLimit) return 'El historial alcanzó el espacio asignado. Elimina un registro para guardar otro.';
    access().setItem(store.key, raw);
    return '';
  } catch {
    return 'No se pudo guardar en este navegador. El almacenamiento puede estar bloqueado o lleno.';
  }
}
export function useStored<T>(store: Store<T>) {
  const [state, setState] = useState(() => readLocal(store));
  const current = useRef(state.value);
  function change(update: (previous: T) => T, durable = false) {
    const value = update(current.current);
    if (value === current.current) return true;
    const error = writeLocal(store, value);
    if (error && durable) { setState({ value: current.current, error }); return false; }
    current.current = value;
    setState({ value, error });
    return !error;
  }
  return { ...state, change };
}
