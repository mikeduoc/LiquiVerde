import { prepareZXingModule, readBarcodes } from 'zxing-wasm/reader';
import wasm from 'zxing-wasm/reader/zxing_reader.wasm?url';
import type { FrameReader } from './camera';

prepareZXingModule({ overrides: { locateFile: () => wasm } });

export function fallbackReader(): FrameReader {
  const canvas = document.createElement('canvas');
  const context = canvas.getContext('2d', { willReadFrequently: true });
  if (!context) throw new Error('Canvas no disponible');
  return async video => {
    const scale = Math.min(1, 1280 / Math.max(video.videoWidth, video.videoHeight));
    const width = Math.max(1, Math.round(video.videoWidth * scale));
    const height = Math.max(1, Math.round(video.videoHeight * scale));
    if (canvas.width !== width) canvas.width = width;
    if (canvas.height !== height) canvas.height = height;
    context.drawImage(video, 0, 0, width, height);
    try {
      const rows = await readBarcodes(context.getImageData(0, 0, width, height), {
        formats: ['EAN-8', 'EAN-13', 'UPC-A', 'ITF'], maxNumberOfSymbols: 4
      });
      return rows.filter(row => row.isValid).map(row => row.text);
    } finally { context.clearRect(0, 0, width, height); }
  };
}
