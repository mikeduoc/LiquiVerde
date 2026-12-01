import { expect, test, vi } from 'vitest';
import { cameraError, cameraSupport, chooseReader, scanCamera, scannedCode } from './camera';

function fixture() {
  const track = { stop: vi.fn(), readyState: 'live' };
  const stream = { getTracks: () => [track], getVideoTracks: () => [track] } as unknown as MediaStream;
  const media = { getUserMedia: vi.fn(async () => stream) };
  const video = { play: vi.fn(async () => {}), srcObject: null, readyState: 4, videoWidth: 640 } as unknown as HTMLVideoElement;
  return { track, stream, media, video };
}
const immediate = async () => {};
const formats = ['ean_8','ean_13','upc_a','itf'];

test('solo acepta códigos comerciales como texto y conserva ceros iniciales', () => {
  expect(scannedCode(['TEST-001','display','01234565','01234565'])).toBe('01234565');
  expect(scannedCode(['01234565\n',' 01234565','0123456'])).toBeUndefined();
});

test('describe contextos inseguros y navegadores sin API', () => {
  expect(cameraSupport(false)).toContain('HTTPS');
  expect(cameraSupport(true)).toContain('no ofrece acceso');
  expect(cameraSupport(true,fixture().media)).toBe('');
});

test.each([
  ['NotAllowedError','permiso'],['NotFoundError','no se encontró'],
  ['NotReadableError','ocupada'],['NotSupportedError','no se pudo leer']
])('traduce %s con alternativa manual', (name, phrase) => {
  expect(cameraError(new DOMException('',name)).toLowerCase()).toContain(phrase);
  expect(cameraError(new DOMException('',name))).toMatch(/escrib/i);
});

test('prefiere todos los formatos nativos compatibles y evita cargar el lector alternativo', async () => {
  class Detector {
    static async getSupportedFormats() { return [...formats,'qr_code']; }
    constructor(options: { formats: string[] }) { expect(options.formats).toEqual(formats); }
    async detect() { return [{rawValue:'01234565'}]; }
  }
  const fallback = vi.fn(async () => async () => []);
  expect(await (await chooseReader(Detector,fallback))(fixture().video)).toEqual(['01234565']);
  expect(fallback).not.toHaveBeenCalled();
});

test('recupera compatibilidad cuando el detector falta, tiene formatos parciales o falla', async () => {
  class Broken {
    static async getSupportedFormats() { return formats; }
    async detect(): Promise<[]> { throw new Error('sin implementación'); }
  }
  class Partial extends Broken { static async getSupportedFormats() { return ['ean_13']; } }
  for (const detector of [undefined, Partial, Broken]) {
    const fallback = vi.fn(async () => async () => ['01234565']);
    const read = await chooseReader(detector,fallback);
    expect(await read(fixture().video)).toEqual(['01234565']);
    expect(await read(fixture().video)).toEqual(['01234565']);
    expect(fallback).toHaveBeenCalledTimes(1);
  }
});

test('solicita cámara trasera sin audio y finaliza con una sola lectura aunque llegue repetida', async () => {
  const f = fixture();
  const decode = vi.fn().mockResolvedValueOnce([]).mockResolvedValue(['01234565','01234565']);
  expect(f.media.getUserMedia).not.toHaveBeenCalled();
  const code = await scanCamera(f.video,new AbortController().signal,f.media,async () => decode,vi.fn(),immediate);
  expect(code).toBe('01234565');
  expect(f.media.getUserMedia).toHaveBeenCalledWith({audio:false,video:{facingMode:{ideal:'environment'},width:{ideal:1280}}});
  expect(decode).toHaveBeenCalledTimes(2);
  expect(f.track.stop).toHaveBeenCalledTimes(1);
  expect(f.video.srcObject).toBeNull();
});

test('libera una cámara concedida después de abandonar la vista', async () => {
  const f = fixture(), controller = new AbortController();
  f.media.getUserMedia.mockImplementationOnce(async () => { controller.abort(); return f.stream; });
  const reader = vi.fn(async () => async () => []);
  expect(await scanCamera(f.video,controller.signal,f.media,reader,vi.fn(),immediate)).toBeUndefined();
  expect(f.track.stop).toHaveBeenCalledTimes(1);
  expect(reader).not.toHaveBeenCalled();
});

test('al cancelar una lectura pendiente libera las pistas de inmediato y descarta el resultado', async () => {
  const f = fixture(), controller = new AbortController();
  const read = async () => {
    controller.abort();
    expect(f.track.stop).toHaveBeenCalledTimes(1);
    return ['01234565'];
  };
  expect(await scanCamera(f.video,controller.signal,f.media,async () => read,vi.fn(),immediate)).toBeUndefined();
  expect(f.track.stop).toHaveBeenCalledTimes(1);
});

test('propaga denegación y libera pistas si falla la lectura', async () => {
  const f = fixture();
  const signal = new AbortController().signal;
  f.media.getUserMedia.mockRejectedValueOnce(new DOMException('', 'NotAllowedError'));
  await expect(scanCamera(f.video,signal,f.media,vi.fn(),vi.fn(),immediate)).rejects.toMatchObject({ name:'NotAllowedError' });
  await expect(scanCamera(f.video,signal,f.media,async () => async () => { throw new Error('error'); },
    vi.fn(),immediate)).rejects.toThrow('error');
  expect(f.track.stop).toHaveBeenCalledTimes(1);
  expect(f.video.srcObject).toBeNull();
});
