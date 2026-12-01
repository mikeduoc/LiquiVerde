import { useEffect, useId, useRef, useState } from 'react';
import { optimize, type ShoppingResult } from './shopping-api';
import { preferenceLabels as labels, Preferences, validPreferences } from './preferences';
import type { Draft } from './shopping-draft';
import { draftHasContent, emptyDraft, requestFromDraft, sameRequest, validSnapshot, type DraftState, type HistoryEntry } from './local-storage';
import { Icon, Notice, Tag, ViewTitle, money, percent } from './ui';

const number = new Intl.NumberFormat('es-CL', { maximumFractionDigits: 6 });
const formatCost = (value: number | null) => value === null ? 'No disponible' : money.format(value);
const costLine = (option: ShoppingResult['lines'][number]['original']) => option
  ? `${option.name} · ${option.packages} envase(s) de ${number.format(option.packageQuantity)} ${option.packageUnit} · ${formatCost(option.cost)}`
  : 'Sin compra';

export function Result({ result }: { result: ShoppingResult }) {
  const feasible = result.status === 'feasible';
  const resultTitle = useId();
  return <section className="surface shopping-result" aria-labelledby={resultTitle}>
    <div className="section-heading"><h2 id={resultTitle}>{feasible ? 'Resultado de la optimización' : 'Lista inviable'}</h2>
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

export function Shopping({ draft, change, entries, save }: {
  draft: DraftState; change: (update: (value: DraftState) => DraftState) => void;
  entries: HistoryEntry[]; save: (entry: HistoryEntry) => string;
}) {
  const { rows: drafts, budget, preferences } = draft;
  const [outcome, setOutcome] = useState<HistoryEntry>();
  const [saveMessage, setSaveMessage] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const active = useRef<AbortController | null>(null);
  useEffect(() => () => active.current?.abort(), []);
  const update = (index: number, patch: Partial<Draft>) =>
    change(previous => ({ ...previous, rows: previous.rows.map((item, i) => i === index ? { ...item, ...patch } : item) }));

  const validBudget = /^\d+$/.test(budget) && Number(budget) <= 500000;
  const validWeights = validPreferences(preferences);
  const request = requestFromDraft(draft);
  const stale = !!outcome && (!request || !sameRequest(outcome.request, request));
  const alreadySaved = !!outcome && entries.some(entry => entry.id === outcome.id);
  async function submit() {
    if (active.current || !request) return;
    const controller = new AbortController();
    active.current = controller;
    setLoading(true);
    setError('');
    setOutcome(undefined);
    setSaveMessage('');
    try {
      const result = await optimize(request, controller.signal);
      if (!validSnapshot(request, result)) throw new Error('El resultado no corresponde a la solicitud enviada.');
      setOutcome({ id: crypto.randomUUID(), calculatedAt: new Date().toISOString(), draft, request, result });
    }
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
      {draftHasContent(draft) &&
        <button className="button button-secondary" type="button" disabled={loading} onClick={() => {
          if (window.confirm('¿Limpiar la lista, el presupuesto y las preferencias del borrador?')) {
            change(() => emptyDraft); setOutcome(undefined); setSaveMessage(''); setError('');
          }
        }}>Limpiar borrador</button>}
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
              onClick={() => change(previous => ({ ...previous, rows: previous.rows.filter((_, j) => i !== j) }))}>Quitar producto</button>
          </fieldset>)}
        </section>
        <section className="surface shopping-settings" aria-labelledby="shopping-settings-title">
          <h2 id="shopping-settings-title">Presupuesto y preferencias</h2>
          <label>Presupuesto en CLP <input type="number" required min="0" max="500000" value={budget}
            aria-invalid={!validBudget} onChange={e => { const budget = e.target.value; change(previous => ({ ...previous, budget })); }} /></label>
          {!validBudget && <p className="field-error" role="status">Ingresa un presupuesto entero entre 0 y 500.000 CLP.</p>}
          <Preferences value={preferences} onChange={preferences => change(previous => ({ ...previous, preferences }))} />
          {!validWeights && <p className="field-error" role="status">Los tres porcentajes deben sumar 100 %.</p>}
          {drafts.length > 0 && validBudget && validWeights && !request &&
            <p className="field-error" role="status">Revisa las cantidades, la precisión de las unidades y las prioridades.</p>}
          <p className="muted">{outcome && !stale ? 'Costo original del último cálculo · ' + formatCost(outcome.result.originalCost) :
            'El costo original se calcula con los envases necesarios al optimizar.'}</p>
          <button className="button button-primary" disabled={!request}><Icon name="chart" size={18} />Optimizar lista</button>
        </section>
      </fieldset>
    </form>
    {loading && <Notice mode="loading">Optimizando lista…</Notice>}
    {error && <Notice mode="error">{error}</Notice>}
    {outcome && <div className="last-result">
      {stale ? <Notice>Resultado desactualizado. Vuelve a optimizar para aplicar los cambios del borrador.</Notice> : <>
        <p className="muted">Último cálculo enviado</p><Result result={outcome.result} />
        <div className="actions history-actions">
          <button type="button" className="button button-primary" disabled={alreadySaved}
            onClick={() => setSaveMessage(save(outcome))}>{alreadySaved ? 'Optimización guardada' : 'Guardar optimización'}</button>
          <a className="button button-secondary" href="#/dashboard">Ver historial</a>
        </div>
        {saveMessage && <p role="status">{saveMessage}</p>}
      </>}
    </div>}
  </section>;
}
