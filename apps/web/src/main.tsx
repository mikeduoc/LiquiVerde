import { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { products, categories, type Product } from './api';
import { Shopping } from './shopping';
import { groupKey, type Draft } from './shopping-draft';
import { Layout } from './layout';
import { Home } from './home';
import { CatalogView } from './catalog-view';
import { CodeView, ProductView } from './product-view';
import { routeFrom } from './routes';
import { addComparison } from './comparison-selection';
import { ComparisonView } from './comparison';
import { Dashboard } from './dashboard';
import { appendHistory, draftHasContent, stores, useStored, type HistoryEntry } from './local-storage';
import { Notice } from './ui';
import { OfflineNotice, registerPwa } from './pwa';
import './style.css';

function App() {
  const [hash, setHash] = useState(window.location.hash);
  const route = routeFrom(hash);
  const draft = useStored(stores.draft);
  const comparison = useStored(stores.comparison);
  const history = useStored(stores.history);
  const drafts = draft.value.rows;
  const setDrafts = (rows: Draft[]) => draft.change(previous => ({ ...previous, rows }));
  const [message, setMessage] = useState<{ text: string; view: 'shopping' | 'comparison' }>();
  const [options, setOptions] = useState<Awaited<ReturnType<typeof categories>>>([]);
  const [categoryFailed, setCategoryFailed] = useState(false);
  const [total, setTotal] = useState<number>();

  useEffect(() => {
    const change = () => {
      setHash(window.location.hash);
      setMessage(undefined);
      document.getElementById('view-main')?.focus({ preventScroll: true });
      window.scrollTo(0, 0);
    };
    window.addEventListener('hashchange', change);
    return () => window.removeEventListener('hashchange', change);
  }, []);
  useEffect(() => {
    const controller = new AbortController();
    categories(controller.signal).then(setOptions).catch(() => {
      if (!controller.signal.aborted) setCategoryFailed(true);
    });
    return () => controller.abort();
  }, []);
  const home = route.view === 'home';
  useEffect(() => {
    if (!home || total !== undefined) return;
    const controller = new AbortController();
    products(controller.signal, new URLSearchParams({ pageSize: '1' })).then(result => {
      if (!controller.signal.aborted) setTotal(result.total);
    }).catch(() => {});
    return () => controller.abort();
  }, [home, total]);

  function add(product: Product) {
    if (drafts.length >= 30 || drafts.some(item => item.productId === product.id)) return;
    const key = groupKey(product.category, product.group, product.unit);
    if (drafts.some(row => row.groupKey === key)) {
      setMessage({ text: 'La lista ya incluye un producto de ese grupo. Puedes cambiar la cantidad o elegir un sustituto explícitamente.', view: 'shopping' });
      return;
    }
    setDrafts([...drafts, { productId: product.id, name: product.name, quantity: String(product.quantity), unit: product.unit,
      groupKey: key, required: true, allowAlternatives: true, priority: '1' }]);
    setMessage({ text: product.name + ' se agregó a tu lista.', view: 'shopping' });
  }

  function compare(id: string) {
    comparison.change(ids => addComparison(ids, id));
    setMessage({ text: 'Producto agregado a la comparación.', view: 'comparison' });
  }

  function save(entry: HistoryEntry) {
    let message = '';
    const stored = history.change(entries => {
      const next = appendHistory(entries, entry);
      message = next.error;
      return next.entries;
    }, true);
    return message || (stored ? 'Optimización guardada en este navegador.' : 'La optimización no se pudo guardar.');
  }

  function recover(entry: HistoryEntry) {
    if (draftHasContent(draft.value) && !window.confirm('¿Reemplazar el borrador actual con la solicitud guardada?')) return;
    draft.change(() => entry.draft);
    window.location.hash = '/lista';
  }

  const productProps = { drafts, setDrafts, add, comparison: comparison.value, compare, categoryName: (id: string | null) =>
    options.find(option => option.id === id)?.name ?? 'Categoría desconocida' };

  return <Layout route={route} count={drafts.length}>
    <OfflineNotice />
    {[...new Set([draft.error, comparison.error, history.error].filter(Boolean))].map(error =>
      <Notice key={error}>{error}</Notice>)}
    {message && (
      <div className="action-message" role="status">{message.text}{' '}
        {message.view === 'shopping' ? <a href="#/lista">Ver mi lista</a> : <a href="#/comparador">Ver comparador</a>}
        <button type="button" onClick={() => setMessage(undefined)}>Cerrar mensaje</button></div>
    )}
    {home && <Home products={total} categories={options.length || undefined} count={drafts.length} />}
    <CatalogView active={route.view === 'catalog'} options={options} categoryFailed={categoryFailed} drafts={drafts} add={add}
      comparison={comparison.value} compare={compare} />
    {route.view === 'product' && <ProductView key={route.id} id={route.id} {...productProps} />}
    {route.view === 'code' && <CodeView {...productProps} />}
    {route.view === 'comparison' && <ComparisonView key={comparison.value.join(',')} ids={comparison.value} drafts={drafts} add={add}
      categoryName={productProps.categoryName} remove={id => comparison.change(ids => ids.filter(item => item !== id))}
      clear={() => comparison.change(() => [])} />}
    {route.view === 'dashboard' && <Dashboard entries={history.value} recover={recover}
      remove={id => history.change(entries => entries.filter(entry => entry.id !== id), true)}
      clear={() => { if (window.confirm('¿Eliminar todas las optimizaciones guardadas en este navegador?')) history.change(() => [], true); }} />}
    <div hidden={route.view !== 'shopping'}><Shopping draft={draft.value} change={draft.change} entries={history.value} save={save} /></div>
  </Layout>;
}
createRoot(document.getElementById('root')!).render(<App />);
void registerPwa(import.meta.env.PROD, window.isSecureContext, navigator.serviceWorker)?.catch(() => {
  // La aplicación sigue disponible en línea si el navegador no puede instalar el worker.
});
