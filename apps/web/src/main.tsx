import { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { catalog, categories, analyze, dimensions, type Product } from './api';
import { Shopping } from './shopping';
import { chooseSubstitute, groupKey, type Draft } from './shopping-draft';
import { Substitution } from './substitution';
import './style.css';

const money = new Intl.NumberFormat('es-CL', { style: 'currency', currency: 'CLP' });
const quantity = new Intl.NumberFormat('es-CL', {maximumFractionDigits: 3});

function Price({ product }: { product: Product }) {
  const price = product.prices[0];
  if (!price) return <span>Precio desconocido</span>;
  return <span>{money.format(price.clp)} por envase
    {price.comparable && <> · {money.format(price.comparable.clp)} por {price.comparable.unit}</>}
    {' · '}{price.classification}</span>;
}

const labels = { economic: 'Económica', environmental: 'Ambiental', social: 'Social' };
const points = new Intl.NumberFormat('es-CL', { maximumFractionDigits: 2 });
const percent = new Intl.NumberFormat('es-CL', { style: 'percent', maximumFractionDigits: 1 });

function Sustainability({ analysis }: { analysis: Awaited<ReturnType<typeof analyze>>['analysis'] }) {
  const title = { complete: 'Puntuación global', partial: 'Puntuación parcial', unavailable: 'Puntuación no disponible' };
  return <div>
    <h3>Sostenibilidad</h3>
    <p><strong>{title[analysis.status]}</strong>{analysis.score !== null && ' · ' + points.format(analysis.score) + '/100'}</p>
    <p>Cobertura ponderada · {percent.format(analysis.coverage)}</p>
    <ul>{dimensions.map(key => {
      const item = analysis.dimensions[key];
      return <li key={key}><strong>{labels[key]}</strong> · {item.value === null ? 'Desconocida' : points.format(item.value) + '/100'}
        {' · peso '}{percent.format(analysis.weights[key])}
        <div>{item.explanation}{item.source && ' Fuente · ' + item.source}</div>
      </li>;
    })}</ul>
    <p>El resultado resume los datos disponibles. La cobertura parcial puede afectar la comparación entre productos.</p>
  </div>;
}

function App() {
  const [drafts, setDrafts] = useState<Draft[]>([]);
  const [search, setSearch] = useState('');
  const [filters, setFilters] = useState({ q: '', category: '', page: 1 });
  const [code, setCode] = useState('');
  const [page, setPage] = useState<Awaited<ReturnType<typeof catalog>>>();
  const [options, setOptions] = useState<Awaited<ReturnType<typeof categories>>>([]);
  const [categoryFailed, setCategoryFailed] = useState(false);
  const [failed, setFailed] = useState(false);
  const [target, setTarget] = useState<{ kind: 'id' | 'barcode'; value: string }>();
  const [selected, setSelected] = useState<Awaited<ReturnType<typeof analyze>>>();
  const [detailError, setDetailError] = useState('');

  useEffect(() => {
    const controller = new AbortController();
    categories(controller.signal).then(setOptions).catch(() => {
      if (!controller.signal.aborted) setCategoryFailed(true);
    });
    return () => controller.abort();
  }, []);
  useEffect(() => {
    const controller = new AbortController();
    const params = new URLSearchParams({ page: String(filters.page) });
    if (filters.q) params.set('q', filters.q);
    if (filters.category) params.set('category', filters.category);
    catalog(controller.signal, params).then(setPage).catch(() => {
      if (!controller.signal.aborted) setFailed(true);
    });
    return () => controller.abort();
  }, [filters]);
  useEffect(() => {
    if (!target) return;
    const controller = new AbortController();
    analyze(target.kind, target.value, controller.signal).then(setSelected).catch((error: unknown) => {
      if (!controller.signal.aborted) setDetailError(error instanceof Error ? error.message : 'No se pudo consultar el detalle.');
    });
    return () => controller.abort();
  }, [target]);

  function apply(next: typeof filters) {
    setPage(undefined);
    setFailed(false);
    setFilters(next);
  }
  function open(kind: 'id' | 'barcode', value: string) {
    setSelected(undefined);
    setDetailError('');
    setTarget({ kind, value });
  }

  const local = selected?.origin === 'local' ? selected.product : null;
  const external = selected?.origin === 'open-food-facts' ? selected.product : null;
  function add(product: Product) {
    setDrafts(items => items.length >= 30 || items.some(item => item.productId === product.id) ? items :
      [...items, { productId: product.id, name: product.name, quantity: String(product.quantity), unit: product.unit,
        groupKey: groupKey(product.category, product.group, product.unit),
        required: true, allowAlternatives: true, priority: '1' }]);
  }
  return <main>
    <h1>LiquiVerde</h1>
    <p>Catálogo de alimentos para Chile. Los datos de demostración son simulados.</p>
    <p><a href="#shopping">Ir a la lista de compras ({drafts.length})</a></p>
    <form onSubmit={event => { event.preventDefault(); apply({ ...filters, q: search.trim(), page: 1 }); }}>
      <label>Nombre o marca <input value={search} maxLength={80} onChange={event => setSearch(event.target.value)} /></label>
      <button>Buscar</button>
    </form>
    <label>Categoría <select value={filters.category} disabled={categoryFailed} onChange={event =>
      apply({ ...filters, category: event.target.value, page: 1 })}>
      <option value="">Todas</option>
      {options.map(option => <option value={option.id} key={option.id}>{option.name}</option>)}
    </select></label>
    {categoryFailed && <p role="status">No se pudieron cargar las categorías.</p>}
    <form onSubmit={event => { event.preventDefault(); if (code.trim()) open('barcode', code.trim()); }}>
      <label>Código manual <input value={code} required maxLength={14} onChange={event => setCode(event.target.value)} /></label>
      <button>Consultar código</button>
    </form>
    {target && <section aria-labelledby="detail-title">
      <h2 id="detail-title">Detalle del producto</h2>
      {detailError && <p role="alert">{detailError}</p>}
      {!detailError && !selected && <p role="status">Cargando detalle…</p>}
      {local && <>
        <h3>{local.name}</h3>
        <p>{local.description ?? 'Descripción desconocida'}</p>
        <p>{local.brand ?? 'Marca desconocida'} · {quantity.format(local.quantity)} {local.unit} · {local.classification}</p>
        <p><Price product={local} /></p>
        <p>Procedencia del producto · {local.source}</p>
        {local.prices[0] && <p>Procedencia del precio · {local.prices[0].source} · {local.prices[0].observedOn ?? 'Fecha desconocida'}</p>}
        <p>Evidencia ambiental y social</p>
        {local.evidence.length ? <ul>{local.evidence.map(e => <li key={e.dimension}>
          {e.dimension === 'environment' ? 'Ambiental' : e.dimension === 'social' ? 'Social' : e.dimension} · {e.value ?? 'Desconocida'} · {e.classification}
        </li>)}</ul> : <p>Desconocida</p>}
      </>}
      {external && <>
        <h3>{external.attributes.name ?? 'Nombre desconocido'} · {external.code}</h3>
        <p>{external.attributes.brand ?? 'Marca desconocida'} · {external.attributes.quantity ?? 'Cantidad desconocida'}</p>
        <p>Datos reportados por <a href={external.attributionUrl} rel="noreferrer">Open Food Facts</a> · ODbL</p>
        <p>Consultado · {new Date(external.provenance.queriedAt).toLocaleString('es-CL')}</p>
        <p>{external.provenance.limitations}</p>
        <p>Precio en Chile · Desconocido</p>
        {external.attributes.ingredients && <p>Ingredientes reportados · {external.attributes.ingredients}</p>}
        {external.attributes.labelTags && <p>Etiquetas reportadas · {external.attributes.labelTags.join(', ')}</p>}
        {external.attributes.countryTags && <p>Países reportados · {external.attributes.countryTags.join(', ')}</p>}
        {Object.values(external.attributes).some(value => value === null) && <p>Información incompleta.</p>}
      </>}
      {selected && <Sustainability analysis={selected.analysis} />}
      {local && <Substitution key={local.id} product={local} draft={drafts.find(row => row.productId === local.id)}
        onChoose={(result, row) => setDrafts(chooseSubstitute(drafts, result.product.id, {
          productId: row.candidate.productId, name: row.candidate.name, quantity: String(result.requested.quantity),
          unit: result.requested.unit, groupKey: groupKey(result.product.category, result.product.group, row.candidate.unit)
        }))} />}
    </section>}
    <section aria-labelledby="catalog-title">
      <h2 id="catalog-title">Productos</h2>
      <p role="status">{failed ? 'No se pudo cargar el catálogo.' : !page ? 'Cargando catálogo…' : page.total ? page.total + ' productos encontrados' : 'Sin resultados.'}</p>
      {page && <>
        <ul>{page.items.map(product => <li key={product.id}>
          <button type="button" onClick={() => open('id', product.id)}>{product.name}</button>
          {' · '}{quantity.format(product.quantity)} {product.unit}{' · '}<Price product={product} />
          <div><button type="button" disabled={drafts.length >= 30 || drafts.some(item => item.productId === product.id)}
            onClick={() => add(product)} aria-label={'Agregar ' + product.name}>
            {drafts.some(item => item.productId === product.id) ? 'En la lista' : 'Agregar'}
          </button></div>
        </li>)}</ul>
        {page.total > 0 && <nav aria-label="Paginación del catálogo">
          <button disabled={page.page === 1} onClick={() => apply({ ...filters, page: page.page - 1 })}>Anterior</button>
          <span>Página {page.page} de {Math.ceil(page.total / page.pageSize)}</span>
          <button disabled={page.page * page.pageSize >= page.total} onClick={() => apply({ ...filters, page: page.page + 1 })}>Siguiente</button>
        </nav>}
      </>}
    </section>
    <Shopping drafts={drafts} setDrafts={setDrafts} />
  </main>;
}
createRoot(document.getElementById('root')!).render(<App />);
