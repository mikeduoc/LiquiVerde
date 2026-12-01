import { useEffect, useRef, useState } from 'react';
import type { Product } from './api';
import { defaultPreferences, Preferences, toWeights } from './preferences';
import type { Draft } from './shopping-draft';
import { substitutes, type Alternative, type SubstitutionResult } from './substitution-api';

const money = new Intl.NumberFormat('es-CL', { style: 'currency', currency: 'CLP' });
const number = new Intl.NumberFormat('es-CL', { maximumFractionDigits: 4 });
const percent = new Intl.NumberFormat('es-CL', { style: 'percent', maximumFractionDigits: 1 });
const signed = new Intl.NumberFormat('es-CL', { maximumFractionDigits: 2, signDisplay: 'exceptZero' });
const labels = { cheapest: 'Menor costo efectivo', environmental: 'Mejora ambiental', social: 'Mejora social', preferences: 'Mejora según tus pesos' };

function AlternativeList({ rows, title, onChoose, replacing }: {
  rows: Alternative[]; title: string; onChoose: (row: Alternative) => void; replacing: boolean;
}) {
  if (!rows.length) return null;
  return <section>
    <h4>{title}</h4>
    <ol>{rows.map(row => {
      const item = row.candidate;
      return <li key={item.productId}>
        <strong>{item.name}</strong>
        <p>{item.packages} envase(s) de {number.format(item.packageQuantity)} {item.packageUnit} · {number.format(item.acquired)} {item.unit} adquiridos
          · Excedente {number.format(item.excess)} {item.unit}</p>
        <p>{money.format(item.cost)} total · {money.format(item.unitPrice)}/{item.unit} · {item.price.source}, {item.price.observedOn}</p>
        <p>{row.saving < 0 ? 'Aumento de costo' : 'Ahorro simulado'} · {money.format(Math.abs(row.saving))}
          {row.savingPercent !== null && ' (' + percent.format(Math.abs(row.savingPercent) / 100) + ')'}</p>
        <p>Ambiental · {row.environmental ? signed.format(row.environmental.difference) + ' puntos' : 'Desconocida o no comparable'}
          {' · Social · '}{row.social ? signed.format(row.social.difference) + ' puntos' : 'Desconocida o no comparable'}</p>
        <p>Utilidad del ranking · {number.format(row.score)}/100 · Cobertura · {percent.format(row.coverage)}</p>
        <ul>{row.explanation.map(reason => <li key={reason}>{reason}</li>)}</ul>
        <button type="button" onClick={() => onChoose(row)}>{replacing ? 'Reemplazar en la lista por ' : 'Agregar a la lista '}{item.name}</button>
      </li>;
    })}</ol>
  </section>;
}

export function Substitution({ product, draft, onChoose }: {
  product: Product; draft: Draft | undefined;
  onChoose: (result: SubstitutionResult, choice: Alternative) => void;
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
    if (active.current) return;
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

  return <section aria-labelledby="substitution-title">
    <h3 id="substitution-title">Alternativas para {product.name}</h3>
    <form className="shopping-form" onSubmit={event => { event.preventDefault(); void submit(); }}>
      <fieldset disabled={loading}>
        <legend>Cantidad y preferencias de sustitución</legend>
        <label>Cantidad requerida <input required type="number" min="0.000001" step="any" value={quantity}
          onChange={event => { setQuantity(event.target.value); edit(); }} /></label>
        <label>Unidad <select value={unit} onChange={event => { setUnit(event.target.value); edit(); }}>
          {units.map(value => <option key={value}>{value}</option>)}
        </select></label>
        <Preferences value={preferences} onChange={next => { setPreferences(next); edit(); }} />
        <button>Buscar alternativas</button>
      </fieldset>
    </form>
    {loading && <p role="status">Evaluando alternativas…</p>}
    {error && <p role="alert">{error}</p>}
    {result && <>
      <p>{result.requested.quantity} {result.requested.unit} solicitados · {result.evaluated} alternativas compatibles</p>
      {result.original && <p>Original · {result.original.name} · {result.original.packages} envase(s) · {money.format(result.original.cost)} total
        {' · '}{money.format(result.original.unitPrice)}/{result.original.unit} · {result.original.price.source}</p>}
      {result.reason === 'missing-reference' && <p>El original carece de precio comparable para esta cantidad.</p>}
      {result.reason === 'no-compatible' && <p>No hay otras alternativas compatibles para esta compra.</p>}
      {result.reason === 'evaluated' && !result.hasImprovement && <p>Ninguna alternativa evaluada mejora un criterio comparable ni la utilidad elegible del original.</p>}
      {result.reason === 'evaluated' && result.hasImprovement && <ul>
        {Object.entries(result.highlights).map(([key, value]) => value &&
          <li key={key}>{labels[key as keyof typeof labels]} · {value.name}</li>)}
      </ul>}
      <AlternativeList rows={result.recommended} title="Alternativas con cobertura suficiente" onChoose={choose} replacing={!!draft} />
      <AlternativeList rows={result.insufficient} title="Alternativas con cobertura insuficiente" onChoose={choose} replacing={!!draft} />
      {cartMessage && <p role="status">{cartMessage} <a href="#shopping">Ver lista de compras</a></p>}
      {cartError && <p role="alert">{cartError}</p>}
      {result.limitations.map(note => <p key={note}>{note}</p>)}
    </>}
  </section>;
}
