import { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { catalog, categories, detail, type Product } from './api';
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

function App() {
  const [search, setSearch] = useState('');
  const [filters, setFilters] = useState({ q: '', category: '', page: 1 });
  const [code, setCode] = useState('');
  const [page, setPage] = useState<Awaited<ReturnType<typeof catalog>>>();
  const [options, setOptions] = useState<Awaited<ReturnType<typeof categories>>>([]);
  const [categoryFailed, setCategoryFailed] = useState(false);
  const [failed, setFailed] = useState(false);
  const [target, setTarget] = useState<{ kind: 'id' | 'barcode'; value: string }>();
  const [selected, setSelected] = useState<Product>();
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
    detail(target.kind, target.value, controller.signal).then(setSelected).catch((error: unknown) => {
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

  return <main>
    <h1>LiquiVerde</h1>
    <p>Catálogo de alimentos para Chile. Los datos de demostración son simulados.</p>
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
      {selected && <>
        <h3>{selected.name}</h3>
        <p>{selected.description ?? 'Descripción desconocida'}</p>
        <p>{selected.brand ?? 'Marca desconocida'} · {quantity.format(selected.quantity)} {selected.unit} · {selected.classification}</p>
        <p><Price product={selected} /></p>
        <p>Procedencia del producto · {selected.source}</p>
        {selected.prices[0] && <p>Procedencia del precio · {selected.prices[0].source} · {selected.prices[0].observedOn ?? 'Fecha desconocida'}</p>}
        <p>Evidencia ambiental y social</p>
        {selected.evidence.length ? <ul>{selected.evidence.map(e => <li key={e.dimension}>
          {e.dimension === 'environment' ? 'Ambiental' : e.dimension === 'social' ? 'Social' : e.dimension} · {e.value ?? 'Desconocida'} · {e.classification}
        </li>)}</ul> : <p>Desconocida</p>}
      </>}
    </section>}
    <section aria-labelledby="catalog-title">
      <h2 id="catalog-title">Productos</h2>
      <p role="status">{failed ? 'No se pudo cargar el catálogo.' : !page ? 'Cargando catálogo…' : page.total ? page.total + ' productos encontrados' : 'Sin resultados.'}</p>
      {page && <>
        <ul>{page.items.map(product => <li key={product.id}>
          <button type="button" onClick={() => open('id', product.id)}>{product.name}</button>
          {' · '}{quantity.format(product.quantity)} {product.unit}{' · '}<Price product={product} />
        </li>)}</ul>
        {page.total > 0 && <nav aria-label="Paginación del catálogo">
          <button disabled={page.page === 1} onClick={() => apply({ ...filters, page: page.page - 1 })}>Anterior</button>
          <span>Página {page.page} de {Math.ceil(page.total / page.pageSize)}</span>
          <button disabled={page.page * page.pageSize >= page.total} onClick={() => apply({ ...filters, page: page.page + 1 })}>Siguiente</button>
        </nav>}
      </>}
    </section>
  </main>;
}
createRoot(document.getElementById('root')!).render(<App />);
