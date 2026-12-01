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
import './style.css';

function App() {
  const [hash, setHash] = useState(window.location.hash);
  const route = routeFrom(hash);
  const [drafts, setDrafts] = useState<Draft[]>([]);
  const [message, setMessage] = useState('');
  const [options, setOptions] = useState<Awaited<ReturnType<typeof categories>>>([]);
  const [categoryFailed, setCategoryFailed] = useState(false);
  const [total, setTotal] = useState<number>();

  useEffect(() => {
    const change = () => {
      setHash(window.location.hash);
      setMessage('');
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
      setMessage('La lista ya incluye un producto de ese grupo. Puedes cambiar la cantidad o elegir un sustituto explícitamente.');
      return;
    }
    setDrafts([...drafts, { productId: product.id, name: product.name, quantity: String(product.quantity), unit: product.unit,
      groupKey: key, required: true, allowAlternatives: true, priority: '1' }]);
    setMessage(product.name + ' se agregó a tu lista.');
  }

  const productProps = { drafts, setDrafts, add, categoryName: (id: string | null) =>
    options.find(option => option.id === id)?.name ?? 'Categoría desconocida' };

  return <Layout route={route} count={drafts.length}>
    {(route.view === 'catalog' || route.view === 'product' || route.view === 'code') && message && (
      <div className="action-message" role="status">{message} <a href="#/lista">Ver mi lista</a>
        <button type="button" onClick={() => setMessage('')}>Cerrar mensaje</button></div>
    )}
    {home && <Home products={total} categories={options.length || undefined} count={drafts.length} />}
    <CatalogView active={route.view === 'catalog'} options={options} categoryFailed={categoryFailed} drafts={drafts} add={add} />
    {route.view === 'product' && <ProductView key={route.id} id={route.id} {...productProps} />}
    {route.view === 'code' && <CodeView {...productProps} />}
    <div hidden={route.view !== 'shopping'}><Shopping drafts={drafts} setDrafts={setDrafts} /></div>
  </Layout>;
}
createRoot(document.getElementById('root')!).render(<App />);
