import { useEffect, useState } from 'react';
import { products, categories, type Product } from './api';
import { Icon, Notice, Tag, ViewTitle, money, number, type IconName } from './ui';
import type { Draft } from './shopping-draft';
import { CompareButton } from './comparison-selection';

type Category = Awaited<ReturnType<typeof categories>>[number];
const categoryIcons: Record<string, [IconName, string]> = {
  arroz: ['grain', 'sand'], pastas: ['meal', 'sand'], leche: ['bottle', 'blue'],
  huevos: ['egg', 'sand'], legumbres: ['leaf', 'green'], aceites: ['drop', 'green'],
  conservas: ['box', 'rose'], cereales: ['grain', 'sand'], harinas: ['grain', 'blue'], otros: ['box', 'green']
};

export function ProductTile({ category, large = false }: { category: string | null; large?: boolean }) {
  const [icon, tint] = categoryIcons[category ?? ''] ?? ['box', 'green'];
  return <div className={'product-tile tile-' + tint + (large ? ' tile-large' : '')} aria-hidden="true">
    <span className="tile-ring"><Icon name={icon} size={large ? 64 : 42} /></span>
  </div>;
}

export function AddButton({ product, drafts, add }: { product: Product; drafts: Draft[]; add: (p: Product) => void }) {
  const exists = drafts.some(row => row.productId === product.id);
  return <button type="button" className={exists ? 'button button-quiet' : 'button button-primary'}
    disabled={exists || drafts.length >= 30} onClick={() => add(product)}
    aria-label={(exists ? 'En mi lista: ' : 'Agregar ') + product.name}>
    <Icon name={exists ? 'check' : 'plus'} size={18} />{exists ? 'En mi lista' : 'Agregar'}
  </button>;
}

function Card({ product, label, drafts, add, comparison, compare }: {
  product: Product; label?: string; drafts: Draft[]; add: (p: Product) => void; comparison: string[]; compare: (id: string) => void;
}) {
  const price = product.prices[0];
  return <article className="product-card">
    <div className="card-image-link"><ProductTile category={product.category} /></div>
    <div className="product-card-body">
      <div className="card-meta"><span>{label ?? 'Categoría desconocida'}</span><Tag>{product.classification === 'simulado' ? 'Simulado' : product.classification}</Tag></div>
      <h2><a href={'#/producto/' + product.id}>{product.name}</a></h2>
      <p className="product-meta">{product.brand ?? 'Marca desconocida'} · {number.format(product.quantity)} {product.unit}</p>
      <div className="product-price"><strong>{price ? money.format(price.clp) : 'Desconocido'}</strong>{price && <span> por envase</span>}</div>
      <p className="unit-price">{price?.comparable ? money.format(price.comparable.clp) + '/' + price.comparable.unit : 'Precio unitario desconocido'}</p>
      <div className="actions"><AddButton product={product} drafts={drafts} add={add} />
        <CompareButton id={product.id} name={product.name} ids={comparison} add={compare} /></div>
    </div>
  </article>;
}

export function CatalogView({ active, options, categoryFailed, drafts, add, comparison, compare }: {
  active: boolean; options: Category[]; categoryFailed: boolean; drafts: Draft[]; add: (p: Product) => void;
  comparison: string[]; compare: (id: string) => void;
}) {
  const [search, setSearch] = useState('');
  const [filters, setFilters] = useState({ q: '', category: '', page: 1, sort: 'name-asc' });
  const [page, setPage] = useState<Awaited<ReturnType<typeof products>>>();
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    if (!active) return;
    const controller = new AbortController();
    const query = new URLSearchParams({ page: String(filters.page), sort: filters.sort });
    if (filters.q) query.set('q', filters.q);
    if (filters.category) query.set('category', filters.category);
    products(controller.signal, query).then(result => {
      if (controller.signal.aborted) return;
      setFailed(false);
      setPage(result);
    }).catch(() => { if (!controller.signal.aborted) setFailed(true); });
    return () => controller.abort();
  }, [active, filters]);

  function apply(next: typeof filters) {
    setPage(undefined);
    setFailed(false);
    setFilters(next);
  }
  const pageCount = page ? Math.max(1, Math.ceil(page.total / page.pageSize)) : 1;
  return <div hidden={!active}>
    <ViewTitle title="Catálogo" description="Compara formatos y precios del catálogo simulado para Chile." icon="grid" />
    <form className="surface catalog-controls" onSubmit={event => {
      event.preventDefault();
      apply({ ...filters, q: search.trim(), page: 1 });
    }}>
      <label className="search-field">Nombre o marca
        <span className="input-icon"><Icon name="search" size={18} /><input type="search" value={search} maxLength={80}
          placeholder="Ej. arroz o leche" onChange={event => setSearch(event.target.value)} /></span>
      </label>
      <button className="button button-primary">Buscar</button>
      <label>Categoría <select value={filters.category} disabled={categoryFailed} onChange={event =>
        apply({ ...filters, category: event.target.value, page: 1 })}>
        <option value="">Todas</option>{options.map(option => <option key={option.id} value={option.id}>{option.name}</option>)}
      </select></label>
      <label>Orden <select value={filters.sort} onChange={event => apply({ ...filters, sort: event.target.value, page: 1 })}>
        <option value="name-asc">Nombre A–Z</option><option value="name-desc">Nombre Z–A</option>
      </select></label>
    </form>
    {categoryFailed && <Notice>No se pudieron cargar las categorías. Puedes seguir buscando por nombre o marca.</Notice>}
    {failed ? <Notice mode="error">No se pudo cargar el catálogo. <button className="button button-secondary" onClick={() => apply({ ...filters })}>Reintentar</button></Notice> :
      !page ? <Notice mode="loading">Cargando catálogo…</Notice> :
      page.items.length === 0 ? <Notice>Sin resultados. Prueba otra búsqueda o categoría. <button className="button button-secondary"
        onClick={() => { setSearch(''); apply({ ...filters, q: '', category: '', page: 1 }); }}>Limpiar filtros</button></Notice> : <>
        <div className="catalog-summary"><p role="status"><strong>{page.total}</strong> {page.total === 1 ? 'producto encontrado' : 'productos encontrados'}</p>
          <span>Página {page.page} de {pageCount}</span></div>
        <div className="product-grid">{page.items.map(product =>
          <Card key={product.id} product={product} label={options.find(item => item.id === product.category)?.name}
            drafts={drafts} add={add} comparison={comparison} compare={compare} />)}</div>
        {pageCount > 1 && <nav aria-label="Paginación del catálogo" className="pagination">
          <button className="button button-secondary" disabled={page.page <= 1} onClick={() => apply({ ...filters, page: page.page - 1 })}>Anterior</button>
          <span>Página {page.page} de {pageCount}</span>
          <button className="button button-secondary" disabled={page.page >= pageCount} onClick={() => apply({ ...filters, page: page.page + 1 })}>Siguiente</button>
        </nav>}
      </>}
  </div>;
}
