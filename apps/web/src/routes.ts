export type Route = { view: 'home' | 'catalog' | 'code' | 'shopping' | 'comparison' | 'dashboard' } | { view: 'product'; id: string };

export function routeFrom(hash: string): Route {
  const path = hash.slice(1);
  if (path === '/catalogo') return { view: 'catalog' };
  if (path === '/codigo') return { view: 'code' };
  if (path === '/lista') return { view: 'shopping' };
  if (path === '/comparador') return { view: 'comparison' };
  if (path === '/dashboard') return { view: 'dashboard' };
  const match = /^\/producto\/([a-zA-Z0-9][a-zA-Z0-9_-]{0,79})$/.exec(path);
  if (match) return { view: 'product', id: match[1] };
  return { view: 'home' };
}
