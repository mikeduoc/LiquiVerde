import { useEffect, useRef, useState } from 'react';
import { optimize, type ShoppingResult } from './shopping-api';
import { defaultPreferences, preferenceLabels as labels, Preferences, toWeights, validPreferences } from './preferences';
import type { Draft } from './shopping-draft';
import { Icon, Notice, Tag, ViewTitle, money, percent } from './ui';

const number = new Intl.NumberFormat('es-CL', { maximumFractionDigits: 6 });
const formatCost = (value: number | null) => value === null ? 'No disponible' : money.format(value);
const costLine = (option: ShoppingResult['lines'][number]['original']) => option
  ? `${option.name} · ${option.packages} envase(s) de ${number.format(option.packageQuantity)} ${option.packageUnit} · ${formatCost(option.cost)}`
  : 'Sin compra';

function Result({ result }: { result: ShoppingResult }) {
  const feasible = result.status === 'feasible';
  return <section className="surface shopping-result" aria-labelledby="shopping-result">
    <div className="section-heading"><h2 id="shopping-result">{feasible ? 'Resultado de la optimización' : 'Lista inviable'}</h2>
      <Tag tone={feasible ? 'green' : 'amber'}>{feasible ? 'Factible' : 'Presupuesto o alternativas insuficientes'}</Tag></div>
    <p role="status">{result.explanation}</p>
    <dl className="result-metrics">
      <div><dt>Presupuesto</dt><dd>{formatCost(result.budget)}</dd></div>
      <div><dt>Costo original</dt><dd>{formatCost(result.originalCost)}</dd></div>
      {feasible ? <><div><dt>Costo optimizado</dt><dd>{formatCost(result.optimizedCost)}</dd></div>
        <div><dt>Presupuesto restante</dt><dd>{formatCost(result.remainingBudget)}</dd></div></> :
        <div><dt>Mínimo obligatorio</dt><dd>{formatCost(result.minimumBudget)}</dd></div>}
    </dl>
    {!feasible && result.missing.length > 0 &&
      <p>Sin alternativa válida · {result.lines.filter(line => result.missing.includes(line.productId)).map(line => line.name).join(', ')}</p>}
    {feasible && <>
      <div className="result-note">
        <Icon name="wallet" /><div><strong>{result.saving !== null && result.saving < 0 ? 'Aumento de costo simulado' : 'Ahorro simulado'}
          {' · '}{formatCost(result.saving === null ? null : Math.abs(result.saving))}
          {result.savingPercent !== null && ' (' + percent.format(Math.abs(result.savingPercent) / 100) + ')'}</strong>
        <p>Original comparable · {formatCost(result.comparableOriginalCost)}. Gasto evitado por omitir necesidades · {formatCost(result.omittedOriginalCost)}.</p></div>
      </div>
      <div className="impact-grid">{(['environmental', 'social'] as const).map(key => {
        const item = result.impact[key];
        return <article key={key} className="dimension-card"><h3>{labels[key]}</h3>
          <strong>{item.differencePoints === null ? 'Diferencia desconocida' :
            (item.differencePoints > 0 ? '+' : '') + number.format(item.differencePoints) + ' puntos'}</strong>
          <p>Cobertura comparable {percent.format(item.pairedCoverage)}. Original {percent.format(item.originalCoverage)} y optimizada
            {' '}{percent.format(item.optimizedCoverage)} de las necesidades cubiertas.</p>
          <small>Cobertura optimizada de toda la solicitud · {percent.format(result.evidenceCoverage[key])}</small>
        </article>;
      })}</div>
      <h3>Comparación por necesidad</h3>
      <p>{result.covered.length} cubiertas · {result.omitted.length} omitidas</p>
    </>}
    <ul className="result-lines">{result.lines.map(line => <li key={line.productId}>
      <div className="section-heading"><strong>{line.name}</strong>{feasible && <Tag tone={line.selected ? 'green' : 'amber'}>
        {line.selected ? line.selected.productId !== line.productId ? 'Sustituida' : 'Cubierta' : 'Opcional omitida'}
      </Tag>}</div>
      <p>{number.format(line.quantity)} {line.unit} solicitados</p>
      <div className="comparison"><div><strong>Original</strong><p>{costLine(line.original)}</p></div>
        {feasible && <div><strong>Optimizada</strong><p>{costLine(line.selected)}</p>
          {line.selected && <small>{number.format(line.selected.acquired)} {line.selected.unit} adquiridos · Excedente {number.format(line.selected.excess)} {line.selected.unit}</small>}
        </div>}</div>
    </li>)}</ul>
    <details className="limitations"><summary>Alcance de la comparación</summary><ul>{result.limitations.map(note => <li key={note}>{note}</li>)}</ul></details>
  </section>;
}

export function Shopping({ drafts, setDrafts }: { drafts: Draft[]; setDrafts: (rows: Draft[]) => void }) {
  const [budget, setBudget] = useState('5000');
  const [preferences, setPreferences] = useState(defaultPreferences);
  const [result, setResult] = useState<ShoppingResult>();
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const active = useRef<AbortController | null>(null);
  useEffect(() => () => active.current?.abort(), []);
  const update = (index: number, patch: Partial<Draft>) =>
    setDrafts(drafts.map((item, i) => i === index ? { ...item, ...patch } : item));

  const validBudget = /^\d+$/.test(budget) && Number(budget) <= 500000;
  const validWeights = validPreferences(preferences);
  async function submit() {
    if (active.current || !validBudget || !validWeights || drafts.length === 0) return;
    const controller = new AbortController();
    active.current = controller;
    setLoading(true);
    setError('');
    setResult(undefined);
    const needs = drafts.map(({ productId, quantity, unit, required, priority, allowAlternatives }) =>
      ({ productId, quantity: Number(quantity), unit, required, priority: Number(priority), allowAlternatives }));
    try { setResult(await optimize({ budget: Number(budget), weights: toWeights(preferences), needs }, controller.signal)); }
    catch (error: unknown) {
      if (!controller.signal.aborted) setError(error instanceof Error && !/^(?:Failed to fetch|Error HTTP)/.test(error.message)
        ? error.message : 'No se pudo conectar con el optimizador. Intenta nuevamente.');
    } finally {
      active.current = null;
      if (!controller.signal.aborted) setLoading(false);
    }
  }

  return <section id="shopping">
    <ViewTitle title="Mi lista de compras" description="Ajusta tus cantidades y compara el resultado con el presupuesto que quieres respetar." icon="basket">
      <a href="#/catalogo" className="button button-secondary"><Icon name="plus" size={18} />Añadir productos</a>
    </ViewTitle>
    {drafts.length === 0 && <Notice>Tu lista está vacía. Elige alimentos del catálogo para comenzar.</Notice>}
    <form className="shopping-form" onSubmit={event => { event.preventDefault(); void submit(); }}>
      <fieldset disabled={loading || !drafts.length} className="shopping-layout">
        <legend className="sr-only">Compra y preferencias</legend>
        <section className="surface shopping-items" aria-labelledby="shopping-items-title">
          <div className="section-heading"><h2 id="shopping-items-title">Productos seleccionados</h2><Tag>{drafts.length} {drafts.length === 1 ? 'necesidad' : 'necesidades'}</Tag></div>
          {drafts.length === 0 && <a href="#/catalogo">Explorar catálogo</a>}
          {drafts.map((item, i) => <fieldset key={item.productId} className="shopping-item">
            <legend>{item.name}</legend>
            <div className="shopping-fields">
              <label>Cantidad ({item.unit}) <input required type="number" min="0.000001" step="any"
                value={item.quantity} onChange={e => update(i, { quantity: e.target.value })} /></label>
              <label className="check-field"><input type="checkbox" checked={item.required} onChange={e => update(i, { required: e.target.checked })} /> Obligatoria</label>
              <label className="check-field"><input type="checkbox" checked={item.allowAlternatives}
                onChange={e => update(i, { allowAlternatives: e.target.checked })} /> Aceptar alternativas</label>
              {!item.required && <label>Prioridad opcional <input required type="number" min="1" max="1000" value={item.priority}
                onChange={e => update(i, { priority: e.target.value })} /></label>}
            </div>
            <button type="button" className="button button-quiet" aria-label={'Quitar ' + item.name}
              onClick={() => setDrafts(drafts.filter((_, j) => i !== j))}>Quitar producto</button>
          </fieldset>)}
        </section>
        <section className="surface shopping-settings" aria-labelledby="shopping-settings-title">
          <h2 id="shopping-settings-title">Presupuesto y preferencias</h2>
          <label>Presupuesto en CLP <input type="number" required min="0" max="500000" value={budget}
            aria-invalid={!validBudget} onChange={e => setBudget(e.target.value)} /></label>
          {!validBudget && <p className="field-error" role="status">Ingresa un presupuesto entero entre 0 y 500.000 CLP.</p>}
          <Preferences value={preferences} onChange={setPreferences} />
          {!validWeights && <p className="field-error" role="status">Los tres porcentajes deben sumar 100 %.</p>}
          <p className="muted">{result ? 'Costo original del último cálculo · ' + formatCost(result.originalCost) :
            'El costo original se calcula con los envases necesarios al optimizar.'}</p>
          <button className="button button-primary" disabled={!validBudget || !validWeights}><Icon name="chart" size={18} />Optimizar lista</button>
        </section>
      </fieldset>
    </form>
    {loading && <Notice mode="loading">Optimizando lista…</Notice>}
    {error && <Notice mode="error">{error}</Notice>}
    {result && <div className="last-result"><p className="muted">Último cálculo enviado</p><Result result={result} /></div>}
  </section>;
}
