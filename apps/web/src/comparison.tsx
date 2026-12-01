import { useEffect, useState, type ReactNode } from 'react';
import { analyze, detail, dimensions, product as validProduct, type Product } from './api';
import { AddButton } from './catalog-view';
import { quantityIsValid } from './local-storage';
import { preferenceLabels } from './preferences';
import { purchase as validPurchase, type Purchase } from './shopping-api';
import type { Draft } from './shopping-draft';
import { Notice, Tag, ViewTitle, money, number, percent } from './ui';

const measures = ['package', 'unit', 'cost', 'environmental', 'social'] as const;
type Measure = typeof measures[number];
type Comparison = { equivalent: boolean; dimension: string | null; pricesComparable: boolean; requested: number | null;
  items: { product: Product; purchase: Purchase | null }[]; highlights: Record<Measure, string[]> };
type Analysis = Awaited<ReturnType<typeof analyze>>['analysis'];
const object = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);
const precise = new Intl.NumberFormat('es-CL', { maximumFractionDigits: 6 });
const unitPrice = new Intl.NumberFormat('es-CL', { style: 'currency', currency: 'CLP', maximumFractionDigits: 2 });

async function getComparison(ids: string[], demand: { quantity: string; unit: string } | undefined, signal: AbortSignal) {
  const query = new URLSearchParams({ ids: ids.join(',') });
  if (demand) { query.set('quantity', demand.quantity); query.set('unit', demand.unit); }
  const response = await fetch('/api/comparisons/products?' + query, { signal });
  if (response.status === 404) throw new Error('Un producto ya no está en el catálogo. Quítalo para continuar.');
  if (response.status === 400) throw new Error('Revisa la cantidad y la unidad que seleccionaste.');
  if (!response.ok) throw new Error('No se pudo consultar el comparador.');
  const v: unknown = await response.json();
  if (!object(v) || typeof v.equivalent !== 'boolean' || typeof v.pricesComparable !== 'boolean' ||
      (v.dimension !== null && !['kg','L','unidad'].includes(String(v.dimension))) ||
      (v.requested !== null && (typeof v.requested !== 'number' || !Number.isFinite(v.requested) || v.requested <= 0)) ||
      !Array.isArray(v.items) || v.items.length !== ids.length || !v.items.every((row, i) =>
        object(row) && validProduct(row.product) && row.product.id === ids[i] && validPurchase(row.purchase) &&
        (!row.purchase || row.purchase.productId === ids[i])) || !object(v.highlights))
    throw new Error('No se pudo leer la comparación.');
  const highlights = v.highlights;
  if (!measures.every(key => Array.isArray(highlights[key]) && highlights[key].every(id => ids.includes(id))))
    throw new Error('No se pudo leer la comparación.');
  return v as unknown as Comparison;
}

export function ComparisonView({ ids, remove, clear, drafts, add, categoryName }: {
  ids: string[]; remove: (id: string) => void; clear: () => void; drafts: Draft[]; add: (p: Product) => void;
  categoryName: (id: string | null) => string;
}) {
  const [response, setResponse] = useState<Comparison>();
  const [scores, setScores] = useState<Analysis[]>();
  const [one, setOne] = useState<Product>();
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);
  const [quantity, setQuantity] = useState<string>();
  const [unit, setUnit] = useState<string>();
  const [demand, setDemand] = useState<{ quantity: string; unit: string }>();
  const [loaded, setLoaded] = useState(false);
  useEffect(() => {
    if (!ids.length) return;
    const controller = new AbortController();
    const signal = controller.signal;
    if (ids.length === 1) {
      detail('id', ids[0], signal).then(item => { if (!signal.aborted) setOne(item); })
        .catch(() => { if (!signal.aborted) setError('No se pudo cargar el producto seleccionado.'); });
    } else {
      Promise.all([getComparison(ids, demand, signal), Promise.all(ids.map(id => analyze('id', id, signal)))])
        .then(([comparison, analysis]) => {
          if (signal.aborted) return;
          setResponse(comparison);
          setScores(analysis.map(item => item.analysis));
          setLoaded(true);
        }).catch(err => {
          if (!signal.aborted) setError(err instanceof Error && !/^(?:Error HTTP|Failed to fetch|Formato)/.test(err.message)
            ? err.message : 'No se pudo comparar. Intenta nuevamente.');
        });
    }
    return () => controller.abort();
  }, [ids, demand, attempt]);

  const items = response?.items ?? [];
  const editableUnit = unit ?? response?.dimension ?? '';
  const editableQuantity = quantity ?? String(response?.requested ?? '');
  const variants = response?.dimension === 'kg' ? ['kg','g'] : response?.dimension === 'L' ? ['L','ml'] : ['unidad'];
  const names = new Map(items.map(row => [row.product.id, row.product.name]));
  if (one) names.set(one.id, one.name);
  const show = (value: number | null | undefined, format = precise, suffix = '') =>
    value == null ? 'Desconocido' : format.format(value) + suffix;
  const rank = (key: Measure, id: string) => {
    const values = response?.highlights[key] ?? [];
    return values.includes(id) && <Tag tone="green">{values.length > 1 ? 'Empate' : 'Destacado'}</Tag>;
  };
  const coverageComparable = !!response?.equivalent && !!scores?.every(score =>
    dimensions.every(key => scores.every(other =>
      score.dimensions[key].value === null || other.dimensions[key].value === null ||
      (score.dimensions[key].source === other.dimensions[key].source && score.dimensions[key].method === other.dimensions[key].method))));
  const maxCoverage = scores ? Math.max(...scores.map(score => score.coverage)) : 0;
  const coverageTies = scores?.filter(score => score.coverage === maxCoverage).length;
  const rows: [string, (row: Comparison['items'][number], index: number) => ReactNode][] = [
    ['Marca', ({product}) => product.brand ?? 'Desconocida'],
    ['Categoría', ({product}) => categoryName(product.category)],
    ['Grupo de equivalencia', ({product}) => product.group],
    ['Contenido del envase', ({product}) => precise.format(product.quantity) + ' ' + product.unit],
    ['Precio por envase', ({product, purchase}) => <>{show(purchase?.packagePrice ?? product.prices[0]?.clp, money)} {rank('package', product.id)}</>],
    ['Precio unitario', ({product, purchase}) => <>{show(purchase?.unitPrice ?? product.prices[0]?.comparable?.clp, unitPrice,
      '/' + (purchase?.unit ?? product.prices[0]?.comparable?.unit))} {rank('unit', product.id)}</>],
    ['Cantidad solicitada', ({purchase}) => show(purchase?.requested, precise, ' ' + purchase?.unit)],
    ['Envases necesarios', ({purchase}) => show(purchase?.packages)],
    ['Costo efectivo', ({product, purchase}) => <>{show(purchase?.cost, money)} {rank('cost', product.id)}</>],
    ['Cantidad adquirida', ({purchase}) => show(purchase?.acquired, precise, ' ' + purchase?.unit)],
    ['Excedente', ({purchase}) => show(purchase?.excess, precise, ' ' + purchase?.unit)],
    ...dimensions.map((key): typeof rows[number] => [preferenceLabels[key] + ' (puntos)', ({product}, i) => <>
      {show(scores?.[i]?.dimensions[key].value, number)} {key !== 'economic' && rank(key, product.id)}
      {scores?.[i]?.dimensions[key].value != null && <small>{scores[i].dimensions[key].source} · {scores[i].dimensions[key].method}</small>}</>]),
    ['Puntuación global', (_, i) => <>{show(scores?.[i]?.score, number, '/100')} {scores?.[i]?.status === 'partial' && <Tag>Parcial</Tag>}</>],
    ['Cobertura de evidencia', (_, i) => <>{show(scores?.[i]?.coverage, percent)}
      {coverageComparable && maxCoverage > 0 && scores?.[i]?.coverage === maxCoverage &&
        <Tag>{coverageTies === 1 ? 'Mayor cobertura' : 'Empate de cobertura'}</Tag>}</>],
    ['Procedencia y clasificación', ({product, purchase}) => <>{product.source} · {product.classification}
      {purchase && <small>{purchase.price.market} · {purchase.price.currency} · {purchase.price.observedOn} · {purchase.price.source} · {purchase.price.classification}</small>}</>],
    ['Lista de compras', ({product}) => <AddButton product={product} drafts={drafts} add={add} />]
  ];
  return <>
    <ViewTitle title="Comparador" description="Revisa envases, costo de compra y evidencia de hasta cuatro productos locales." icon="grid">
      <a href="#/catalogo" className="button button-secondary">Explorar catálogo</a>
    </ViewTitle>
    <section className="surface compare-selection" aria-label="Selección actual">
      <div className="section-heading"><h2>Selección</h2><Tag>{ids.length} de 4 productos</Tag></div>
      {ids.length > 0 && <><ul>{ids.map(id => <li key={id}>
        <a href={'#/producto/' + id}>{names.get(id) ?? id}</a>
        <button className="button button-quiet" type="button" onClick={() => remove(id)}
          aria-label={'Quitar de comparación ' + (names.get(id) ?? id)}>Quitar</button></li>)}</ul>
        <button className="button button-secondary" type="button" onClick={clear}>Vaciar comparación</button></>}
      {ids.length < 2 && <p>Agrega al menos dos productos desde el catálogo, una ficha o sus alternativas.</p>}
    </section>
    {ids.length > 0 && !loaded && !one && !error && <Notice mode="loading">Cargando selección…</Notice>}
    {error && <Notice mode="error">{error} <button className="button button-secondary" onClick={() => {
      setError(''); setDemand(undefined); setAttempt(attempt + 1);
    }}>Reintentar</button></Notice>}
    {response?.equivalent && <form className="surface compare-demand" onSubmit={event => {
      event.preventDefault();
      if (!quantityIsValid(editableQuantity, editableUnit)) return;
      setError(''); setLoaded(false);
      setDemand({ quantity: String(Number(editableQuantity)), unit: editableUnit });
    }}>
      <label>Cantidad común<input type="number" min="0.000001" step="any" required value={editableQuantity} onChange={event => setQuantity(event.target.value)} /></label>
      <label>Unidad<select value={editableUnit} onChange={event => setUnit(event.target.value)}>{variants.map(item => <option key={item}>{item}</option>)}</select></label>
      <button className="button button-primary" disabled={!quantityIsValid(editableQuantity, editableUnit)}>Calcular costos</button>
    </form>}
    {response && !loaded && !error && <Notice mode="loading">Calculando costos para la cantidad solicitada…</Notice>}
    {response && loaded && <>
      {!response.equivalent ? <Notice>Los productos tienen unidades o usos incompatibles. Las cantidades y costos corresponden a un envase de cada producto.</Notice> :
        !response.pricesComparable && <Notice>Falta un escenario de precios común. Los costos se muestran sin destacados.</Notice>}
      {items.length > 2 && <small className="muted">En pantallas estrechas, desplaza la tabla para ver todas las columnas.</small>}
      <div className="surface compare-table-scroll" tabIndex={0} role="region" aria-label="Tabla de comparación de productos">
        <table className="compare-table"><caption>Datos del catálogo y puntuaciones del escenario simulado</caption>
          <thead><tr><th scope="col">Criterio</th>{items.map(({product}) =>
            <th scope="col" key={product.id}><a href={'#/producto/' + product.id}>{product.name}</a></th>)}</tr></thead>
          <tbody>{rows.map(([label, render]) => <tr key={label}><th scope="row">{label}</th>
            {items.map((row, i) => <td key={row.product.id}>{render(row, i)}</td>)}</tr>)}</tbody>
        </table>
      </div>
      <p className="muted">Los destacados se aplican por criterio. Cobertura indica datos disponibles. Los puntos ambientales y sociales son indicadores simulados.</p>
    </>}
  </>;
}
