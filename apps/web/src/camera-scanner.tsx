import { useEffect, useRef, useState } from 'react';
import { cameraError, cameraSupport, createCameraReader, scanCamera } from './camera';
import { Icon, Notice } from './ui';

export function CameraScanner({ onRead }: { onRead: (code: string) => void }) {
  const video = useRef<HTMLVideoElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const active = useRef<AbortController | null>(null);
  const [state, setState] = useState<'idle' | 'opening' | 'scanning' | 'read'>('idle');
  const [error, setError] = useState('');
  const busy = state === 'opening' || state === 'scanning';
  const unsupported = cameraSupport(window.isSecureContext, navigator.mediaDevices);

  function cancel() {
    active.current?.abort();
    active.current = null;
    setState('idle');
  }

  useEffect(() => {
    function onPageHide() { cancel(); }
    window.addEventListener('pagehide', onPageHide);
    return () => {
      window.removeEventListener('pagehide', onPageHide);
      active.current?.abort();
      active.current = null;
    };
  }, []);

  async function start() {
    if (unsupported || active.current || !video.current) return;
    const controller = new AbortController();
    active.current = controller;
    setError('');
    setState('opening');
    // El permiso puede quedar abierto indefinidamente. El límite empieza con la lectura.
    let timeout: ReturnType<typeof setTimeout> | undefined;
    try {
      const code = await scanCamera(video.current, controller.signal, navigator.mediaDevices, createCameraReader, () => {
        setState('scanning');
        timeout = setTimeout(() => {
          if (active.current !== controller) return;
          cancel();
          setError('No se detectó un código. Acerca el envase o escribe el código manualmente.');
        }, 45_000);
      });
      if (active.current !== controller || !code) return;
      setState('read');
      onRead(code);
    } catch (cause) {
      if (active.current === controller) {
        setState('idle');
        setError(cameraError(cause));
      }
    } finally {
      clearTimeout(timeout);
      if (active.current === controller) active.current = null;
    }
  }

  return <section className="surface camera-panel" aria-labelledby="camera-title">
    <h2 id="camera-title">Escanear con cámara</h2>
    <p>Centra el código de barras del envase. La imagen se procesa en tu dispositivo.</p>
    <video ref={video} hidden={!busy} playsInline muted aria-label="Vista previa de la cámara" />
    <div className="actions">
      <button ref={button} type="button" className="button button-secondary" disabled={busy || !!unsupported} onClick={() => void start()}>
        <Icon name="code" size={18} />Activar cámara
      </button>
      {busy && <button type="button" className="button button-quiet" onClick={() => {
        cancel();
        requestAnimationFrame(() => button.current?.focus());
      }}>Cancelar escaneo</button>}
    </div>
    {unsupported && <p className="muted">{unsupported}</p>}
    {state === 'opening' && <p role="status">Abriendo cámara…</p>}
    {state === 'scanning' && <p role="status">Buscando un código de barras…</p>}
    {state === 'read' && <p role="status">Código leído. Confírmalo con Consultar código.</p>}
    {error && <Notice mode="error">{error}</Notice>}
  </section>;
}
