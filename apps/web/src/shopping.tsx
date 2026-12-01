import { useEffect, useRef, useState } from 'react';
import { optimize, type Need, type ShoppingResult, type Weights } from './shopping-api';

export type Draft = Omit<Need, 'quantity' | 'priority'> & { name: string; quantity: string; priority: string };
const presets = {
  Ahorro: { economic: 0.8, environmental: 0.15, social: 0.05 },
  Equilibrado: { economic: 0.5, environmental: 0.35, social: 0.15 },
  Sostenible: { economic: 0.2, environmental: 0.6, social: 0.2 }
};
const labels = { economic: 'Económico', environmental: 'Ambiental', social: 'Social' };
const money = new Intl.NumberFormat('es-CL', { style: 'currency', currency: 'CLP' });
const number = new Intl.NumberFormat('es-CL', { maximumFractionDigits: 6 });
const percent = new Intl.NumberFormat('es-CL', { style: 'percent', maximumFractionDigits: 1 });
const formatCost = (value: number | null) => value === null ? 'No disponible' : money.format(value);

function Result({ result }: { result: ShoppingResult }) {
  const listItem = (item: ShoppingResult['lines'][number]['original']) => item
    ? `${item.name} · ${item.packages} envase(s) de ${number.format(item.packageQuantity)} ${item.packageUnit} · ${number.format(item.acquired)} ${item.unit} adquiridos · ${formatCost(item.cost)}`
    : 'Sin compra';
  return <section aria-labelledby="shopping-result">
    <h3 id="shopping-result">{result.status === 'feasible' ? 'Resultado de la optimización' : 'Lista inviable'}</h3>
    <p>{result.explanation}</p>
    <p>Presupuesto · {formatCost(result.budget)}. Mínimo obligatorio · {formatCost(result.minimumBudget)}.</p>
    <p>Costo original · {formatCost(result.originalCost)}. Precios y evidencia simulados.</p>
    {result.status === 'infeasible' && result.missing.length > 0 &&
      <p>Sin alternativa válida · {result.lines.filter(line => result.missing.includes(line.productId)).map(line => line.name).join(', ')}</p>}
    {result.status === 'feasible' && <>
      <p>Costo optimizado · {formatCost(result.optimizedCost)}. Presupuesto restante · {formatCost(result.remainingBudget)}.</p>
      <p>Original comparable · {formatCost(result.comparableOriginalCost)}. Ahorro simulado · {formatCost(result.saving)}
        {result.savingPercent !== null && ' (' + percent.format(result.savingPercent / 100) + ')'}.</p>
      <p>Gasto original de las necesidades omitidas · {formatCost(result.omittedOriginalCost)}.</p>
      <ul>{(['environmental', 'social'] as const).map(key => {
        const item = result.impact[key];
        return <li key={key}>{labels[key]} · {item.differencePoints === null ? 'Diferencia desconocida' :
          number.format(item.differencePoints) + ' puntos de diferencia'}.
          {' '}Cobertura original {percent.format(item.originalCoverage)}, optimizada {percent.format(item.optimizedCoverage)}
          {' '}y comparable {percent.format(item.pairedCoverage)} de las necesidades cubiertas.
          {' '}Optimizada sobre toda la solicitud · {percent.format(result.evidenceCoverage[key])}.</li>;
      })}</ul>
    </>}
    <ul>{result.lines.map(line => <li key={line.productId}>
      <strong>{line.name}</strong> · {line.quantity} {line.unit} solicitados
      <div>Original · {listItem(line.original)}</div>
      {result.status === 'feasible' && <div>{line.selected
        ? <>Optimizada · {listItem(line.selected)}. Excedente · {number.format(line.selected.excess)} {line.selected.unit}.</>
        : 'Necesidad opcional omitida.'}</div>}
    </li>)}</ul>
    {result.limitations.map(note => <p key={note}>{note}</p>)}
  </section>;
}

export function Shopping({ drafts, setDrafts }: { drafts: Draft[]; setDrafts: (rows: Draft[]) => void }) {
  const [budget, setBudget] = useState('5000');
  const [profile, setProfile] = useState<keyof typeof presets | 'Personalizado'>('Equilibrado');
  const [preferences, setPreferences] = useState({ economic: '50', environmental: '35', social: '15' });
  const [result, setResult] = useState<ShoppingResult>();
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const active = useRef<AbortController | null>(null);
  useEffect(() => () => active.current?.abort(), []);

  const update = (index: number, patch: Partial<Draft>) =>
    setDrafts(drafts.map((item, i) => i === index ? { ...item, ...patch } : item));

  function setPreset(value: typeof profile) {
    setProfile(value);
    if (value === 'Personalizado') return;
    const w = presets[value];
    setPreferences({ economic: String(w.economic * 100), environmental: String(w.environmental * 100), social: String(w.social * 100) });
  }

  async function submit() {
    if (active.current) return;
    const controller = new AbortController();
    active.current = controller;
    setLoading(true);
    setError('');
    setResult(undefined);
    const weights: Weights = {
      economic: Number(preferences.economic) / 100, environmental: Number(preferences.environmental) / 100,
      social: Number(preferences.social) / 100
    };
    const needs = drafts.map(({ productId, quantity, unit, required, priority, allowAlternatives }) =>
      ({ productId, quantity: Number(quantity), unit, required, priority: Number(priority), allowAlternatives }));
    try { setResult(await optimize({ budget: Number(budget), weights, needs }, controller.signal)); }
    catch (error: unknown) {
      if (!controller.signal.aborted) setError(error instanceof Error ? error.message : 'No se pudo optimizar.');
    } finally {
      active.current = null;
      if (!controller.signal.aborted) setLoading(false);
    }
  }

  return <section id="shopping" aria-labelledby="shopping-title">
    <h2 id="shopping-title">Lista de compras</h2>
    <p role="status">{drafts.length ? `${drafts.length} necesidades en la lista.` : 'Agrega productos desde el catálogo.'}</p>
    <form className="shopping-form" onSubmit={event => { event.preventDefault(); void submit(); }}>
      <fieldset disabled={loading || !drafts.length}>
        <legend>Compra y preferencias</legend>
        <label>Presupuesto en CLP <input type="number" required min="0" max="500000" value={budget} onChange={e => setBudget(e.target.value)} /></label>
        <label>Preferencia <select value={profile} onChange={e => setPreset(e.target.value as typeof profile)}>
          <option>Ahorro</option><option>Equilibrado</option><option>Sostenible</option><option>Personalizado</option>
        </select></label>
        <div className="preference-fields">{(Object.keys(labels) as (keyof Weights)[]).map(key =>
          <label key={key}>{labels[key]} (%) <input type="number" required min="0" max="100" step="0.01" value={preferences[key]}
            onChange={e => { setProfile('Personalizado'); setPreferences({ ...preferences, [key]: e.target.value }); }} /></label>)}</div>
        {drafts.map((item, i) => <fieldset key={item.productId}>
          <legend>{item.name}</legend>
          <label>Cantidad ({item.unit}) <input required type="number" min="0.000001" step="any"
            value={item.quantity} onChange={e => update(i, { quantity: e.target.value })} /></label>
          <label><input type="checkbox" checked={item.required} onChange={e => update(i, { required: e.target.checked })} /> Obligatoria</label>
          <label><input type="checkbox" checked={item.allowAlternatives}
            onChange={e => update(i, { allowAlternatives: e.target.checked })} /> Aceptar alternativas</label>
          {!item.required && <label>Prioridad opcional <input required type="number" min="1" max="1000" value={item.priority}
            onChange={e => update(i, { priority: e.target.value })} /></label>}
          <button type="button" onClick={() => setDrafts(drafts.filter((_, j) => i !== j))}>Quitar {item.name}</button>
        </fieldset>)}
        <button>Optimizar lista</button>
      </fieldset>
    </form>
    {loading && <p role="status">Optimizando lista…</p>}
    {error && <p role="alert">{error}</p>}
    {result && <><p>Último cálculo enviado</p><Result result={result} /></>}
  </section>;
}
