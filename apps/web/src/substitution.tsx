import { useEffect, useRef, useState } from 'react';
import type { Product } from './api';
import { defaultPreferences, Preferences, toWeights, validPreferences } from './preferences';
import type { Draft } from './shopping-draft';
import { substitutes, type Alternative, type SubstitutionResult } from './substitution-api';

import { Icon, Notice, Tag, money, percent } from './ui';
import { CompareButton } from './comparison-selection';
const number = new Intl.NumberFormat('es-CL', { maximumFractionDigits: 4 });
const signed = new Intl.NumberFormat('es-CL', { maximumFractionDigits: 2, signDisplay: 'exceptZero' });
const labels = { cheapest: 'Menor costo efectivo', environmental: 'Mejora ambiental', social: 'Mejora social', preferences: 'Mejora según tus pesos' };

function AlternativeList({ rows, title, onChoose, replacing, comparison, compare }: {
  rows: Alternative[]; title: string; onChoose: (row: Alternative) => void; replacing: boolean;
  comparison?: string[]; compare?: (id: string) => void;
}) {
  if (!rows.length) return null;
  return <section>
    <h3>{title}</h3>
    <ol className="substitute-grid">{rows.map(row => {
      const item = row.candidate;
      return <li key={item.productId} className="substitute-card">
        <div className="section-heading"><strong>{item.name}</strong><Tag tone={row.eligible ? 'green' : 'amber'}>{percent.format(row.coverage)} de cobertura</Tag></div>
        <p>{item.packages} envase(s) de {number.format(item.packageQuantity)} {item.packageUnit} · {number.format(item.acquired)} {item.unit} adquiridos
          · Excedente {number.format(item.excess)} {item.unit}</p>
        <p>{money.format(item.cost)} total · {money.format(item.unitPrice)}/{item.unit} · {item.price.source}, {item.price.observedOn}</p>
        <p>{row.saving < 0 ? 'Aumento de costo' : 'Ahorro simulado'} · {money.format(Math.abs(row.saving))}
          {row.savingPercent !== null && ' (' + percent.format(Math.abs(row.savingPercent) / 100) + ')'}</p>
        <p>Ambiental · {row.environmental ? signed.format(row.environmental.difference) + ' puntos' : 'Desconocida o no comparable'}
          {' · Social · '}{row.social ? signed.format(row.social.difference) + ' puntos' : 'Desconocida o no comparable'}</p>
        <p>Utilidad del ranking · {number.format(row.score)}/100 · Cobertura · {percent.format(row.coverage)}</p>
        <details className="limitations"><summary>Por qué aparece esta alternativa</summary><ul>{row.explanation.map(reason => <li key={reason}>{reason}</li>)}</ul></details>
        <button type="button" className="button button-secondary" onClick={() => onChoose(row)}>{replacing ? 'Reemplazar en la lista por ' : 'Agregar a la lista '}{item.name}</button>
        {comparison && compare && <CompareButton id={item.productId} name={item.name} ids={comparison} add={compare} />}
      </li>;
    })}</ol>
  </section>;
}

export function Substitution({ product, draft, onChoose, comparison, compare }: {
  product: Product; draft: Draft | undefined;
  onChoose: (result: SubstitutionResult, choice: Alternative) => void;
  comparison: string[]; compare: (id: string) => void;
}) {
  const [quantity, setQuantity] = useState(draft?.quantity ?? String(product.quantity));
  const [unit, setUnit] = useState(draft?.unit ?? product.unit);
  const [preferences, setPreferences] = useState(defaultPreferences);
  const [result, setResult] = useState<SubstitutionResult>();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [cartMessage, setCartMessage] = useState('');
  const [cartError, setCartError] = useState('');
  const active = useRef<AbortController | null>(null);
  useEffect(() => () => active.current?.abort(), []);
  const units = unit === 'g' || unit === 'kg' ? ['g','kg'] : unit === 'ml' || unit === 'L' ? ['ml','L'] : [unit];
  function edit() { setResult(undefined); setCartError(''); setCartMessage(''); setError(''); }
  async function submit() {
    if (active.current || !validPreferences(preferences)) return;
    const controller = new AbortController();
    active.current = controller;
    edit();
    setLoading(true);
    try {
      setResult(await substitutes(product.id, quantity, unit, toWeights(preferences), controller.signal));
    } catch (error) {
      if (!controller.signal.aborted) setError(error instanceof Error ? error.message : 'Error al buscar alternativas.');
    } finally {
      active.current = null;
      if (!controller.signal.aborted) setLoading(false);
    }
  }
  function choose(row: Alternative) {
    if (!result) return;
    setCartError('');
    setCartMessage('');
    try {
      onChoose(result, row);
      setCartMessage(row.candidate.name + ' quedó en la lista de compras.');
    } catch (error) {
      setCartError(error instanceof Error ? error.message : 'No se pudo actualizar la lista.');
    }
  }

  return <section className="surface substitution-panel" aria-labelledby="substitution-title">
    <h2 id="substitution-title">Alternativas para {product.name}</h2>
    <form className="shopping-form" onSubmit={event => { event.preventDefault(); void submit(); }}>
      <fieldset disabled={loading} className="substitution-form">
        <legend>Cantidad y preferencias de sustitución</legend>
        <label>Cantidad requerida <input required type="number" min="0.000001" step="any" value={quantity}
          onChange={event => { setQuantity(event.target.value); edit(); }} /></label>
        <label>Unidad <select value={unit} onChange={event => { setUnit(event.target.value); edit(); }}>
          {units.map(value => <option key={value}>{value}</option>)}
        </select></label>
        <Preferences value={preferences} onChange={next => { setPreferences(next); edit(); }} />
        {!validPreferences(preferences) && <p className="field-error" role="status">Los tres porcentajes deben sumar 100 %.</p>}
        <button className="button button-primary" disabled={!validPreferences(preferences)}><Icon name="search" size={18} />Buscar alternativas</button>
      </fieldset>
    </form>
    {loading && <Notice mode="loading">Evaluando alternativas…</Notice>}
    {error && <Notice mode="error">{/^(?:Failed to fetch|Error HTTP)/.test(error) ? 'No se pudieron cargar las alternativas. Intenta nuevamente.' : error}</Notice>}
    {result && <>
      <p>{number.format(result.requested.quantity)} {result.requested.unit} solicitados · {result.evaluated} alternativas compatibles</p>
      {result.original && <p>Original · {result.original.name} · {result.original.packages} envase(s) · {money.format(result.original.cost)} total
        {' · '}{money.format(result.original.unitPrice)}/{result.original.unit} · {result.original.price.source}</p>}
      {result.reason === 'missing-reference' && <Notice>El producto original carece de precio comparable para esta cantidad.</Notice>}
      {result.reason === 'no-compatible' && <Notice>No hay otras alternativas compatibles para esta compra.</Notice>}
      {result.reason === 'evaluated' && !result.hasImprovement && <p>Ninguna alternativa evaluada mejora un criterio comparable ni la utilidad elegible del original.</p>}
      {result.reason === 'evaluated' && result.hasImprovement && <ul>
        {Object.entries(result.highlights).map(([key, value]) => {
          if (!value) return null;
          const option = [...result.recommended, ...result.insufficient].find(row => row.candidate.productId === value.productId);
          const format = option ? number.format(option.candidate.packageQuantity) + ' ' + option.candidate.packageUnit : value.productId;
          return <li key={key}>{labels[key as keyof typeof labels]} · {value.name} ({format})</li>;
        })}
      </ul>}
      <AlternativeList rows={result.recommended} title="Alternativas con cobertura suficiente" onChoose={choose} replacing={!!draft}
        comparison={comparison} compare={compare} />
      <AlternativeList rows={result.insufficient} title="Alternativas con cobertura insuficiente" onChoose={choose} replacing={!!draft} />
      {cartMessage && <p role="status">{cartMessage} <a href="#shopping">Ver lista de compras</a></p>}
      {cartError && <Notice mode="error">{cartError}</Notice>}
      {result.limitations.map(note => <p key={note}>{note}</p>)}
    </>}
  </section>;
}
