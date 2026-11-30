import { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { catalog } from './api';
import './style.css';

function App() {
  const [products, setProducts] = useState<Awaited<ReturnType<typeof catalog>>>();
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    const controller = new AbortController();
    catalog(controller.signal).then(setProducts).catch(() => { if (!controller.signal.aborted) setFailed(true); });
    return () => controller.abort();
  }, []);
  return <main><h1>LiquiVerde</h1><p>Consulta productos de demostración para planificar compras en Chile.</p>
    <p role="status">{failed ? 'No se pudo consultar el catálogo. Comprueba la conexión con el servidor.' : products ? 'Conexión con el catálogo activa' : 'Conectando con el catálogo…'}</p>
    {products && <section><h2>Productos</h2>{products.length === 0 && <p>El catálogo está vacío.</p>}<ul>{products.map(p => <li key={p.id}><strong>{p.name}</strong> · {p.quantity} {p.unit}
      {p.prices.map((price,i) => <span key={i}> · {price.clp.toLocaleString('es-CL')} CLP ({price.classification})</span>)}</li>)}</ul></section>}</main>;
}
createRoot(document.getElementById('root')!).render(<App />);
