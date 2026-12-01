import { Icon } from './ui';
import hero from './assets/hero-groceries.jpg';

export function Home({ products, categories, count }: { products?: number; categories?: number; count: number }) {
  return <>
    <section className="home-hero">
      <div className="hero-copy">
        <p className="hero-context"><Icon name="leaf" size={17} /> Planificador de compras para Chile</p>
        <h1>Cada compra<br />cuenta.</h1>
        <p>Compara el costo de tus alimentos y arma una lista que se ajuste a tu presupuesto y a tus prioridades.</p>
        <div className="actions">
          <a className="button hero-primary" href="#/catalogo">Explorar catálogo <Icon name="arrow" size={19} /></a>
          <a className="button hero-secondary" href="#/lista">Ver mi lista</a>
        </div>
      </div>
      <img className="hero-photo" src={hero} alt="" fetchPriority="high" />
    </section>
    <dl className="home-stats">
      <div><span className="icon-tile"><Icon name="box" /></span><div><dd>{products ?? '—'}</dd><dt>Productos en el catálogo</dt></div></div>
      <div><span className="icon-tile amber"><Icon name="grid" /></span><div><dd>{categories ?? '—'}</dd><dt>Categorías disponibles</dt></div></div>
      <div><span className="icon-tile blue"><Icon name="basket" /></span><div><dd>{count}</dd><dt>Necesidades en tu lista</dt></div></div>
    </dl>
    <section className="home-guide" aria-labelledby="home-guide">
      <div className="section-heading"><h2 id="home-guide">De la despensa al presupuesto</h2><p>El catálogo local usa precios y evidencias simulados.</p></div>
      <div className="guide-grid">
        <a className="guide-card" href="#/catalogo"><Icon name="search" /><strong>Explora los productos</strong><span>Compara precios por envase y por unidad.</span><Icon name="arrow" size={18} /></a>
        <a className="guide-card" href="#/codigo"><Icon name="code" /><strong>Consulta por código</strong><span>Busca en el catálogo local y en Open Food Facts.</span><Icon name="arrow" size={18} /></a>
        <a className="guide-card" href="#/lista"><Icon name="basket" /><strong>Optimiza tu lista</strong><span>Fija un presupuesto y ajusta tus preferencias.</span><Icon name="arrow" size={18} /></a>
      </div>
    </section>
  </>;
}
