import type { ReactNode } from 'react';
import { Icon, type IconName } from './ui';
import type { Route } from './routes';

const links: { view: Route['view']; label: string; href: string; icon: IconName }[] = [
  { view: 'home', label: 'Inicio', href: '#/', icon: 'leaf' },
  { view: 'catalog', label: 'Catálogo', href: '#/catalogo', icon: 'grid' },
  { view: 'code', label: 'Consultar código', href: '#/codigo', icon: 'code' },
  { view: 'comparison', label: 'Comparador', href: '#/comparador', icon: 'grid' }
];

export function Layout({ route, count, children }: { route: Route; count: number; children: ReactNode }) {
  const current = route.view === 'product' ? 'catalog' : route.view;
  return <>
    <a className="skip-link" href="#view-main" onClick={event => { event.preventDefault(); document.getElementById('view-main')?.focus(); }}>Saltar al contenido</a>
    <header className="site-header">
      <div className="site-shell site-bar">
        <a className="brand" href="#/" aria-label="LiquiVerde, inicio">
          <span className="brand-mark"><Icon name="leaf" size={23} /></span><span>Liqui<span>Verde</span></span>
        </a>
        <nav aria-label="Navegación principal" className="site-nav">
          {links.map(link => <a key={link.view} href={link.href} aria-current={current === link.view ? 'page' : undefined}>
            <Icon name={link.icon} size={17} /><span>{link.label}</span>
          </a>)}
          <a className="cart-link" href="#/lista" aria-current={current === 'shopping' ? 'page' : undefined}>
            <Icon name="basket" size={19} /><span>Mi lista</span><span className="cart-count" aria-label={count + ' necesidades'}>{count}</span>
          </a>
          <a href="#/dashboard" aria-current={current === 'dashboard' ? 'page' : undefined}><Icon name="chart" size={17} /><span>Dashboard</span></a>
        </nav>
      </div>
    </header>
    <main id="view-main" tabIndex={-1} className="site-shell page">{children}</main>
    <footer className="site-shell site-footer"><strong>LiquiVerde</strong><span>Compras planificadas · Chile · CLP</span></footer>
  </>;
}
