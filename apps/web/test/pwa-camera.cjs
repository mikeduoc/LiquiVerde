const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { writeBarcode, prepareZXingModule } = require('zxing-wasm/writer');
const { openEdge, until, cleanup } = require('./browser.cjs');

const origin = process.argv[2] ?? 'http://127.0.0.1:8080';
const code = '01234565';
const network = { latency:0, downloadThroughput:-1, uploadThroughput:-1 };

async function run() {
  prepareZXingModule({ overrides: { wasmBinary: readFileSync(require.resolve('zxing-wasm/writer/zxing_writer.wasm')) } });
  const fixture = await writeBarcode(code, { format:'EAN-8', scale:5, addQuietZones:true });
  assert.ok(fixture.image, fixture.error);
  const barcode = 'data:image/png;base64,' + Buffer.from(await fixture.image.arrayBuffer()).toString('base64');
  const browser = await openEdge(new URL('/#/codigo', origin).href);
  const { cdp } = browser;
  await cdp.send('Page.enable');
  await cdp.send('Network.enable');
  async function evaluate(fn,...args) {
    const { result, exceptionDetails } = await cdp.send('Runtime.evaluate', {
      expression:'(' + fn.toString() + ')(...' + JSON.stringify(args) + ')', returnByValue:true, awaitPromise:true
    });
    if (exceptionDetails) throw new Error(JSON.stringify(exceptionDetails));
    return result.value;
  }
  const has = text => until(() => evaluate(value => document.querySelector('main')?.innerText.includes(value),text),text);
  const go = async (path,text) => {
    await evaluate(value => { location.hash = value; },path);
    await has(text);
  };
  const button = (selector,text) => evaluate((scope,label) => {
    const target=[...document.querySelector(scope).querySelectorAll('button')].find(item=>item.textContent.includes(label));
    if (!target || target.disabled) throw new Error(label);
    target.click();
  },selector,text);
  const input = value => evaluate(text => {
    const field = document.querySelector('.code-panel input');
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(field,text);
    field.dispatchEvent(new Event('input',{bubbles:true}));
  },value);

  try {
    await has('Consultar por código');
    const native = await evaluate(async () => ({
      available: typeof window.BarcodeDetector === 'function',
      formats: await window.BarcodeDetector?.getSupportedFormats().catch(() => [])
    }));
    console.log('BarcodeDetector de Edge en este equipo:', JSON.stringify(native));
    await until(() => evaluate(() => !!navigator.serviceWorker?.controller), 'worker activo');
    const manifest = await cdp.send('Page.getAppManifest');
    assert.equal(JSON.parse(manifest.data).name,'LiquiVerde');
    const { installabilityErrors } = await cdp.send('Page.getInstallabilityErrors');
    assert.deepEqual(installabilityErrors, []);
    const cache = await evaluate(async () => {
      const names = await caches.keys();
      const name = names.find(value => value.startsWith('liquiverde-static-'));
      return (await (await caches.open(name)).keys()).map(request => new URL(request.url).pathname);
    });
    assert.ok(cache.includes('/index.html'));
    assert.ok(cache.includes('/manifest.webmanifest'));
    assert.ok(cache.every(path => !path.startsWith('/api/') && !path.endsWith('.wasm')));
    console.log('Edge considera la PWA instalable. Caché de recursos estáticos activa.');

    await evaluate(async (image, value) => {
      const picture = new Image();
      picture.src = image;
      await picture.decode();
      const state = window.cameraTest = { mode:'deny', calls:0, stops:0, lookups:0 };
      navigator.mediaDevices.getUserMedia = async constraints => {
        state.calls++;
        state.constraints = constraints;
        if (state.mode === 'deny') throw new DOMException('', 'NotAllowedError');
        const canvas = document.createElement('canvas');
        canvas.width = 640;
        canvas.height = 360;
        const context = canvas.getContext('2d');
        const paint = () => {
          context.fillStyle = 'white';
          context.fillRect(0,0,640,360);
          context.drawImage(picture, (640-picture.width)/2, (360-picture.height)/2);
        };
        paint();
        const stream = canvas.captureStream(10);
        const timer = setInterval(paint,100);
        const [track] = stream.getTracks();
        const stop = track.stop.bind(track);
        track.stop = () => { state.stops++; clearInterval(timer); stop(); };
        return stream;
      };
      Object.defineProperty(window,'BarcodeDetector',{ configurable:true, value:class {
        static async getSupportedFormats() { return ['ean_8','ean_13','upc_a','itf']; }
        async detect() { return state.mode === 'native' ? [{rawValue:value},{rawValue:value}] : []; }
      }});
      const real = window.fetch;
      window.fetch = (path, options) => {
        if (String(path) !== '/api/products/barcode/' + value + '/analysis') return real(path,options);
        state.lookups++;
        return Promise.resolve(Response.json({ message:'No existe' },{status:404}));
      };
    },barcode,code);
    assert.equal(await evaluate(()=>window.cameraTest.calls),0);
    await button('.camera-panel','Activar cámara');
    await has('No se concedió permiso');
    assert.equal(await evaluate(()=>window.cameraTest.calls),1);

    await evaluate(()=> { window.cameraTest.mode = 'native'; });
    await button('.camera-panel','Activar cámara');
    await has('Código leído');
    assert.equal(await evaluate(()=>document.querySelector('.code-panel input').value),code);
    assert.deepEqual(await evaluate(()=>window.cameraTest.constraints),{video:{facingMode:{ideal:'environment'},width:{ideal:1280}},audio:false});
    assert.deepEqual(await evaluate(()=>[window.cameraTest.stops,window.cameraTest.lookups]),[1,0]);
    await button('.code-panel','Consultar código');
    await has('Producto o código inexistente');
    assert.equal(await evaluate(()=>window.cameraTest.lookups),1);

    await cdp.send('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:2,mobile:true});
    await evaluate(()=> { window.cameraTest.mode = 'search'; });
    await button('.camera-panel','Activar cámara');
    await has('Buscando un código de barras');
    assert.equal(await evaluate(()=>document.documentElement.scrollWidth <= document.documentElement.clientWidth),true);
    await button('.camera-panel','Cancelar escaneo');
    assert.equal(await evaluate(()=>window.cameraTest.stops),2);
    await button('.camera-panel','Activar cámara');
    await has('Buscando un código de barras');
    await go('#/dashboard','Dashboard');
    assert.equal(await evaluate(()=>window.cameraTest.stops),3);
    await go('#/codigo','Consultar por código');
    await evaluate(()=>{ Object.defineProperty(window,'BarcodeDetector',{configurable:true,value:undefined}); });
    await button('.camera-panel','Activar cámara');
    await has('Código leído');
    assert.equal(await evaluate(()=>document.querySelector('.code-panel input').value),code);
    assert.deepEqual(await evaluate(()=>[window.cameraTest.stops,window.cameraTest.lookups]),[4,1]);
    const wasm = await evaluate(()=>performance.getEntriesByType('resource').filter(entry=>entry.name.endsWith('.wasm')).map(entry=>entry.name));
    assert.ok(wasm.length > 0 && wasm.every(path => new URL(path).origin === new URL(origin).origin));
    console.log('Cámara controlada: permiso explícito, denegación, lectura nativa simulada, decodificación WASM de EAN-8, cancelación y navegación.');

    await input('TEST-001');
    await button('.code-panel','Consultar código');
    await has('Análisis de sostenibilidad');
    await button('.product-detail','Agregar');
    await go('#/lista','Arroz largo');
    await button('.shopping-settings','Optimizar lista');
    await has('Resultado de la optimización');
    await button('.last-result','Guardar optimización');
    await go('#/dashboard','Historial de optimizaciones');

    await cdp.send('Network.emulateNetworkConditions',{offline:true,...network});
    try {
      await cdp.send('Page.reload');
      await has('Sin conexión');
      await has('Historial de optimizaciones');
      await go('#/lista','Arroz largo');
      await button('.shopping-settings','Optimizar lista');
      await has('No se pudo conectar con el optimizador');
      assert.equal(await evaluate(()=>!!document.querySelector('.last-result')),false);
      await go('#/catalogo','No se pudo cargar el catálogo');
      await go('#/codigo','Consultar por código');
      await input('TEST-001');
      await button('.code-panel','Consultar código');
      await has('No se pudo completar la consulta');
    } finally { await cdp.send('Network.emulateNetworkConditions',{offline:false,...network}); }
    console.log('Sin conexión: recarga de la aplicación, borrador e historial accesibles, y API sin respuestas simuladas.');
  } finally { await browser.close(); }
}

run().catch(error => { console.error(error); process.exitCode = 1; }).finally(cleanup);
