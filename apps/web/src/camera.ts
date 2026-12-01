export type FrameReader = (video: HTMLVideoElement) => Promise<string[]>;
type NativeDetector = {
  new(options: { formats: string[] }): { detect(video: HTMLVideoElement): Promise<{ rawValue: string }[]> };
  getSupportedFormats(): Promise<string[]>;
};
const formats = ['ean_8', 'ean_13', 'upc_a', 'itf'];
const cameraConstraints: MediaStreamConstraints = {
  audio: false, video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 } }
};

export function scannedCode(values: string[]) {
  return values.find(value => value === value.trim() && /^(?:[0-9]{8}|[0-9]{12,14})$/.test(value));
}

export async function chooseReader(native: NativeDetector | undefined, fallback: () => Promise<FrameReader>): Promise<FrameReader> {
  if (native) {
    try {
      const supported = await native.getSupportedFormats();
      if (formats.every(format => supported.includes(format))) {
        const detector = new native({ formats });
        let replacement: FrameReader | undefined;
        return async video => {
          if (replacement) return replacement(video);
          try { return (await detector.detect(video)).map(row => row.rawValue); }
          catch {
            replacement = await fallback();
            return replacement(video);
          }
        };
      }
    } catch { /* Un detector presente puede carecer de implementación. */ }
  }
  return fallback();
}

export function cameraSupport(secure: boolean, media?: Pick<MediaDevices, 'getUserMedia'>) {
  if (!secure) return 'Usa HTTPS o localhost para activar la cámara. Puedes escribir el código.';
  if (typeof media?.getUserMedia !== 'function') return 'Este navegador no ofrece acceso a la cámara. Puedes escribir el código.';
  return '';
}

export function cameraError(error: unknown) {
  const name = error instanceof Error ? error.name : '';
  if (name === 'NotAllowedError' || name === 'SecurityError') return 'No se concedió permiso de cámara. Revisa los permisos o escribe el código.';
  if (name === 'NotFoundError' || name === 'OverconstrainedError') return 'No se encontró una cámara disponible. Puedes escribir el código.';
  if (name === 'NotReadableError' || name === 'AbortError') return 'No se pudo abrir la cámara. Puede estar ocupada. Puedes escribir el código.';
  return 'No se pudo leer con la cámara. Intenta nuevamente o escribe el código.';
}

export async function scanCamera(video: HTMLVideoElement, signal: AbortSignal, media: Pick<MediaDevices, 'getUserMedia'>,
  reader: () => Promise<FrameReader>, onPreview: () => void, pause = () => new Promise(resolve => setTimeout(resolve, 160))) {
  if (signal.aborted) return;
  const stream = await media.getUserMedia(cameraConstraints);
  let released = false;
  const release = () => {
    if (released) return;
    released = true;
    for (const track of stream.getTracks()) track.stop();
    if (video.srcObject === stream) video.srcObject = null;
  };
  signal.addEventListener('abort', release, { once: true });
  try {
    if (signal.aborted) return;
    video.srcObject = stream;
    await video.play();
    if (signal.aborted) return;
    const decode = await reader();
    if (signal.aborted) return;
    onPreview();
    while (!signal.aborted) {
      if (stream.getVideoTracks().every(track => track.readyState === 'ended'))
        throw new DOMException('La cámara dejó de enviar vídeo.', 'NotReadableError');
      if (video.readyState >= 2 && video.videoWidth > 0) {
        const code = scannedCode(await decode(video));
        if (signal.aborted) return;
        if (code) return code;
      }
      await pause();
    }
  } finally {
    signal.removeEventListener('abort', release);
    release();
  }
}

export function createCameraReader() {
  const { BarcodeDetector } = globalThis as typeof globalThis & { BarcodeDetector?: NativeDetector };
  return chooseReader(BarcodeDetector, async () => (await import('./camera-reader')).fallbackReader());
}
