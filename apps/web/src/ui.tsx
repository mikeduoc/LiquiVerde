import type { ReactNode } from 'react';

const icons = {
  leaf: 'M20 4c-8 0-14 3-14 10a5 5 0 0 0 5 5c7 0 10-6 9-15ZM4 21l11-11',
  search: 'M21 21l-5-5M18 10a8 8 0 1 1-16 0 8 8 0 0 1 16 0Z',
  basket: 'M4 10h16l-2 10H6L4 10ZM2 10h20M8 10l4-7 4 7M10 14v3m4-3v3',
  code: 'M8 3H3v5m13-5h5v5M3 16v5h5m13-5v5h-5M7 7v10m3-10v10m4-10v10m3-10v10',
  arrow: 'M4 12h15m-6-6 6 6-6 6',
  plus: 'M12 5v14M5 12h14',
  check: 'm5 12 4 4L19 6',
  box: 'M4 7l8-4 8 4v10l-8 4-8-4V7Zm0 0 8 4 8-4m-8 4v10m-4-16 8 4',
  grid: 'M4 4h6v6H4zm10 0h6v6h-6zM4 14h6v6H4zm10 0h6v6h-6z',
  chart: 'M4 20V4m0 16h16M8 16v-4m4 4V8m4 8v-5',
  drop: 'M12 3c-2 4-6 7-6 11a6 6 0 0 0 12 0c0-4-4-7-6-11Z',
  grain: 'M5 21 17 5m-9 12c-3-1-4-3-4-5 3 0 5 1 6 3m1-2c-2-3-2-5-1-7 2 1 3 3 3 5m1-2c1-3 3-4 6-4 0 3-2 5-4 6m-5 4c3 0 5 0 7-2-2-1-4-1-6 0',
  bottle: 'M9 3h6v4l3 4v9H6v-9l3-4V3Zm0 4h6M6 12h12',
  egg: 'M18 14a6 6 0 0 1-12 0c0-4 3-10 6-10s6 6 6 10Z',
  meal: 'M5 3v6a3 3 0 0 0 6 0V3M8 3v17m9-17c-2 2-3 4-3 8h5m0-8v17',
  info: 'M12 10v6m0-9h.01M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0Z',
  wallet: 'M20 8V5H4a2 2 0 0 0 0 4h17v11H4a2 2 0 0 1-2-2V7m19 5h-5v4h5'
} as const;
export type IconName = keyof typeof icons;
export function Icon({ name, size = 22 }: { name: IconName; size?: number }) {
  return <svg aria-hidden="true" focusable="false" width={size} height={size} viewBox="0 0 24 24" fill="none"
    stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round"><path d={icons[name]} /></svg>;
}
export const money = new Intl.NumberFormat('es-CL', { style: 'currency', currency: 'CLP' });
export const number = new Intl.NumberFormat('es-CL', { maximumFractionDigits: 3 });
export const percent = new Intl.NumberFormat('es-CL', { style: 'percent', maximumFractionDigits: 1 });

export function Notice({ mode = 'info', children }: { mode?: 'info' | 'error' | 'loading'; children: ReactNode }) {
  return <div className={'notice notice-' + mode} role={mode === 'error' ? 'alert' : 'status'}>
    {mode === 'loading' ? <span className="spinner" aria-hidden="true" /> : <Icon name="info" size={18} />}
    <div>{children}</div>
  </div>;
}
export function Tag({ children, tone = 'neutral' }: { children: ReactNode; tone?: 'neutral' | 'green' | 'amber' | 'blue' }) {
  return <span className={'tag tag-' + tone}>{children}</span>;
}
export function ViewTitle({ title, description, icon, children }: { title: string; description?: string; icon?: IconName; children?: ReactNode }) {
  return <header className="view-title"><div>{icon && <span className="icon-tile"><Icon name={icon} /></span>}<h1>{title}</h1>
    {description && <p>{description}</p>}</div>{children}</header>;
}
