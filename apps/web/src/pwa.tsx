import { useEffect, useState } from 'react';
import { Notice } from './ui';

export function registerPwa(production: boolean, secure: boolean, serviceWorker?: Pick<ServiceWorkerContainer, 'register'>) {
  if (production && secure && serviceWorker) return serviceWorker.register('/sw.js', { scope: '/', updateViaCache: 'none' });
}

export function OfflineNotice() {
  const [online, setOnline] = useState(() => navigator.onLine);
  useEffect(() => {
    const update = () => setOnline(navigator.onLine);
    window.addEventListener('online', update);
    window.addEventListener('offline', update);
    update();
    return () => {
      window.removeEventListener('online', update);
      window.removeEventListener('offline', update);
    };
  }, []);
  return online ? null : <Notice>Sin conexión. Puedes usar tu borrador e historial local. Consultar productos y optimizar requiere conexión con el servidor.</Notice>;
}
