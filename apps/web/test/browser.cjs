// Run from any directory with Node 24 and a local Edge installation.
const assert = require('node:assert/strict');
const { spawn } = require('node:child_process');
const { once } = require('node:events');
const { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } = require('node:fs');
const { resolve, join } = require('node:path');
const { tmpdir } = require('node:os');
const { createServer } = require('node:net');
const root = resolve(__dirname, '../../..');
const output = join(root, 'docs/screenshots');
const profile = mkdtempSync(join(tmpdir(), 'liquiverde-007-edge-'));
const children = [];
const dimensions = [[360,800],[390,844],[768,1024],[1024,768],[1366,768],[1920,1080]];
const wait = ms => new Promise(resolve => setTimeout(resolve, ms));

async function until(check, label) {
  for (let i = 0; i < 80; i++) {
    try { const result = await check(); if (result) return result; } catch { /* proceso o página iniciándose */ }
    await wait(100);
  }
  throw Error('Tiempo de espera en ' + label);
}

async function freePort() {
  const server = createServer();
  server.listen(0,'127.0.0.1');
  await once(server,'listening');
  const port = server.address().port;
  await new Promise(resolve => server.close(resolve));
  return port;
}
function launch(file, args, cwd = root, env = process.env) {
  const child = spawn(file,args,{ cwd, env, windowsHide:true, stdio:'inherit' });
  children.push(child);
  return child;
}
async function connection(endpoint) {
  const socket = new WebSocket(endpoint);
  await new Promise((resolve,reject) => { socket.onopen = resolve; socket.onerror = reject; });
  const pending = new Map();
  let sequence = 0;
  socket.addEventListener('message', ({data}) => {
    const message = JSON.parse(data);
    const item = pending.get(message.id);
    if (!item) return;
    pending.delete(message.id);
    clearTimeout(item.timer);
    if (message.error) item.reject(Error(message.error.message));
    else item.resolve(message.result);
  });
  function send(method, params) {
    return new Promise((resolve,reject) => {
      const id = ++sequence;
      const timer = setTimeout(() => { pending.delete(id); reject(Error('CDP ' + method)); }, 8000);
      pending.set(id,{resolve,reject,timer});
      socket.send(JSON.stringify({id,method,params}));
    });
  }
  return { send, close: () => socket.close() };
}

async function localServers() {
  const apiPort = await freePort();
  const webPort = await freePort();
  const env = {...process.env,PORT:String(apiPort),DATABASE_URL:'file:./liquiverde.db'};
  const base = 'http://127.0.0.1:' + webPort;
  const offMock = `
    const saved = global.fetch;
    global.fetch = async (url, options) => {
      if (url.hostname !== 'world.openfoodfacts.org') return saved(url, options);
      await new Promise(resolve => setTimeout(resolve, 700));
      if (url.pathname.endsWith('3017620422003.json')) return new Response(null,{status:503});
      return Response.json({ status:'success', result:{id:'product_found'}, product:{
        code:'3274080005003', product_name:'Producto externo de prueba', environmental_score_grade:'not-applicable'
      }});
    };
    require('./apps/api/dist/main.js');
  `;
  launch(process.execPath,['-e',offMock],root,env);
  await until(async()=> (await fetch('http://127.0.0.1:' + apiPort + '/api/health')).ok, 'API');
  launch(process.execPath,[join(root,'node_modules/vite/bin/vite.js'),'--port',String(webPort)],join(root,'apps/web'),env);
  return base;
}

async function openEdge(base) {
  const edgePath = process.env.LIQUIVERDE_EDGE ?? 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
  const trustedKey = process.env.LIQUIVERDE_TEST_TLS_SPKI;
  const certificateFlag = trustedKey ? ['--ignore-certificate-errors-spki-list=' + trustedKey] : [];
  const edge = launch(edgePath,['--headless','--disable-gpu','--no-first-run','--no-default-browser-check',
    '--remote-debugging-port=0','--user-data-dir='+profile,...certificateFlag,base]);
  const debugPort = await until(() => readFileSync(join(profile,'DevToolsActivePort'),'utf8').trim().split('\n')[0], 'puerto Edge');
  const debug = 'http://127.0.0.1:' + debugPort;
  const page = await until(async () => (await (await fetch(debug+'/json')).json()).find(row=>row.type==='page'&&row.url.startsWith(base)), 'página Edge');
  const cdp = await connection(page.webSocketDebuggerUrl);
  return { cdp, async close() {
    cdp.close();
    const info=await (await fetch(debug+'/json/version')).json();
    const browser=await connection(info.webSocketDebuggerUrl);
    await browser.send('Browser.close').catch(()=>{});
    if(edge.exitCode===null) await Promise.race([once(edge,'exit'),wait(3000)]);
    browser.close();
  } };
}

async function run() {
  const containerBase = process.env.LIQUIVERDE_TEST_BASE_URL;
  const base = containerBase ?? await localServers();
  await until(async()=> (await fetch(base+'/api/health')).ok, 'API y frontend');
  const browser = await openEdge(base);
  const { cdp } = browser;
  await cdp.send('Page.enable');
  const invoke = async (fn,...args) => {
    const expression = '(' + fn.toString() + ')(...' + JSON.stringify(args) + ')';
    const r = await cdp.send('Runtime.evaluate',{expression,returnByValue:true});
    if (r.exceptionDetails) throw Error(JSON.stringify(r.exceptionDetails));
    return r.result.value;
  };
  const exists = selector => invoke(s=>!!document.querySelector(s),selector);
  const has = text => until(() => invoke(s=>document.querySelector('main').innerText.includes(s),text),text);
  const click = selector => invoke(s=>document.querySelector(s).click(),selector);
  const button = (scope, text) => invoke((root, name) => {
    const item = [...document.querySelector(root).querySelectorAll('button')].find(b=>b.textContent.trim().includes(name));
    if (!item || item.disabled) throw Error(name);
    item.click();
  },scope,text);
  const set = (selector, value) => invoke((s,v) => {
    const input=document.querySelector(s);
    const prototype=input instanceof HTMLSelectElement ? HTMLSelectElement.prototype : HTMLInputElement.prototype;
    Object.getOwnPropertyDescriptor(prototype,'value').set.call(input,v);
    input.dispatchEvent(new Event(input instanceof HTMLSelectElement ? 'change' : 'input',{bubbles:true}));
  },selector,value);
  const go = async (hash, text) => { await invoke(h=>{location.hash=h},hash); await has(text); };
  const viewport = (width,height) => cdp.send('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:false});
  async function capture(name, anchor) {
    const newCapture = name.startsWith('010-');
    if (newCapture ? process.env.LIQUIVERDE_CAPTURE_010 !== '1' :
      containerBase || process.env.LIQUIVERDE_SKIP_SCREENSHOTS === '1') return;
    await wait(100);
    await invoke(selector => selector ? document.querySelector(selector).scrollIntoView() : window.scrollTo(0,0),anchor ?? '');
    const {data} = await cdp.send('Page.captureScreenshot',{format:'png',captureBeyondViewport:false});
    writeFileSync(join(output,name+'.png'),Buffer.from(data,'base64'));
  }
  async function checkLayout(route, width, height) {
    const result = await invoke(() => {
      const layout=document.documentElement;
      const headings=[...document.querySelectorAll('main h1')].filter(h=>h.getClientRects().length > 0);
      const unlabeled=[...document.querySelectorAll('main input,main select')].filter(el=>el.getClientRects().length>0 &&
        !el.labels?.length && !el.getAttribute('aria-label'));
      const targets=[...document.querySelectorAll('.site-nav a')].map(el=> Math.min(el.getBoundingClientRect().width,el.getBoundingClientRect().height));
      return {width:layout.scrollWidth,viewport:layout.clientWidth,headings:headings.length,unlabeled:unlabeled.length,
        minTarget:Math.min(...targets)};
    });
    assert.ok(result.width <= result.viewport, route + ' desborda: ' + JSON.stringify(result));
    assert.equal(result.headings,1,route);
    assert.equal(result.unlabeled,0,route);
    assert.ok(result.minTarget >= 44,route + ' objetivos táctiles ' + JSON.stringify(result));
    console.log('Responsive',width+'x'+height,route,JSON.stringify(result));
  }

  try {
    const captureEnabled = process.env.LIQUIVERDE_SKIP_SCREENSHOTS !== '1';
    if (captureEnabled) mkdirSync(output,{recursive:true});
    await viewport(1366,768);
    await go('#/','Cada compra');
    await has('100');
    await until(() => invoke(()=>document.querySelector('.hero-photo')?.complete && document.querySelector('.hero-photo')?.naturalWidth > 0),'imagen portada');
    await cdp.send('Input.dispatchKeyEvent',{type:'keyDown',key:'Tab',code:'Tab',windowsVirtualKeyCode:9});
    await cdp.send('Input.dispatchKeyEvent',{type:'keyUp',key:'Tab',code:'Tab',windowsVirtualKeyCode:9});
    // Cambiar hash enfoca main. Restablecer el punto inicial para verificar el enlace de salto.
    await invoke(()=>{document.activeElement.blur();document.querySelector('.skip-link').focus()});
    const outline = await invoke(()=>getComputedStyle(document.activeElement).outlineWidth);
    assert.notEqual(outline,'0px');
    await cdp.send('Input.dispatchKeyEvent',{type:'keyDown',key:'Enter',code:'Enter',windowsVirtualKeyCode:13});
    await cdp.send('Input.dispatchKeyEvent',{type:'keyUp',key:'Enter',code:'Enter',windowsVirtualKeyCode:13});
    assert.equal(await invoke(()=>document.activeElement.id),'view-main');
    const contrast = await invoke(() => {
      const parse = rgb => rgb.match(/\d+/g).slice(0,3).map(x=>{
        const channel=Number(x)/255;
        return channel <= .04045 ? channel/12.92 : ((channel+.055)/1.055)**2.4;
      }).reduce((sum,v,i)=>sum+v*[.2126,.7152,.0722][i],0);
      return [['.hero-copy h1','.home-hero'],['.hero-copy > p:not(.hero-context)','.home-hero'],
        ['.hero-primary','.hero-primary'],['.cart-link','.cart-link'],['.site-nav a[aria-current]','.site-nav a[aria-current]']]
        .map(([fg,bg])=>{
          const left=parse(getComputedStyle(document.querySelector(fg)).color);
          const right=parse(getComputedStyle(document.querySelector(bg)).backgroundColor);
          return (Math.max(left,right)+.05)/(Math.min(left,right)+.05);
        });
    });
    assert.ok(contrast.every(value=>value>=4.5), JSON.stringify(contrast));
    console.log('Contraste de cinco combinaciones:',contrast.map(value=>value.toFixed(2)).join(', '));
    await capture('inicio-escritorio');


    await invoke(() => {
      const realFetch = window.fetch;
      window.fetch = (input, options) => {
        if (String(input).startsWith('/api/products?page=')) {
          window.fetch = realFetch;
          return Promise.resolve(new Response(JSON.stringify({items:null}),{headers:{'Content-Type':'application/json'}}));
        }
        return realFetch(input, options);
      };
    });
    await click('.site-nav a[href="#/catalogo"]');
    await has('No se pudo cargar el catálogo');
    await go('#/','Cada compra');
    await click('.site-nav a[href="#/catalogo"]');
    await has('100 productos encontrados');
    assert.ok(await exists('.product-card'));
    await capture('catalogo-escritorio');
    await button('.pagination','Siguiente');
    await has('Página 2 de 5');
    await set('.catalog-controls select','arroz');

    await has('10 productos encontrados');
    await set('.catalog-controls label:nth-of-type(3) select','name-desc');
    const list = (await (await fetch(base+'/api/products?category=arroz&sort=name-desc')).json()).items;
    await until(() => invoke(first => document.querySelector('.product-card h2 a')?.getAttribute('href') === '#/producto/'+first,
      list[0].id), 'orden de catálogo por ID');
    await invoke(() => {
      const realFetch = window.fetch;
      window.fetch = (input, options) => {
        if (String(input).includes('q=peticion-tardia')) {
          window.fetch = realFetch;
          return new Promise(resolve => {
            window.resolveOldCatalog = () => resolve(new Response(JSON.stringify({items:null}),{
              headers:{'Content-Type':'application/json'}
            }));
          });
        }
        return realFetch(input, options);
      };
    });
    await set('.catalog-controls input','peticion-tardia');
    await button('.catalog-controls','Buscar');
    await until(() => invoke(()=>!!window.resolveOldCatalog),'solicitud anterior pendiente');
    await set('.catalog-controls input','Valle');
    await button('.catalog-controls','Buscar');
    const brands = (await (await fetch(base+'/api/products?category=arroz&q=Valle&sort=name-desc')).json()).items;
    assert.ok(brands.length > 0);
    await until(() => invoke(ids => JSON.stringify([...document.querySelectorAll('.product-card h2 a')].map(a=>a.hash)) === JSON.stringify(ids),
      brands.map(product=>'#/producto/'+product.id)), 'búsqueda por marca');
    await invoke(()=>window.resolveOldCatalog());
    await wait(80);
    assert.equal(await exists('.notice-error'), false, 'la respuesta obsoleta no debe sustituir el éxito');
    await set('.catalog-controls input','producto-inexistente');
    await button('.catalog-controls','Buscar');
    await has('Sin resultados');
    await set('.catalog-controls input','integral');
    await button('.catalog-controls','Buscar');
    await has('5 productos encontrados');
    await set('.catalog-controls label:nth-of-type(3) select','name-desc');
    await has('5 productos encontrados');
    assert.equal(await invoke(()=>document.querySelector('.catalog-controls label:nth-of-type(3) select').value),'name-desc');
    await go('#/producto/demo-01','Análisis de sostenibilidad');
    await has('Cobertura de evidencia');
    await has('Datos simulados');

    const analysis = (await (await fetch(base+'/api/products/demo-01/analysis')).json()).analysis;
    assert.deepEqual(await invoke(()=>[...document.querySelectorAll('.analysis-summary strong')].map(el=>el.textContent)),[
      new Intl.NumberFormat('es-CL',{maximumFractionDigits:3}).format(analysis.score)+' / 100',
      new Intl.NumberFormat('es-CL',{style:'percent',maximumFractionDigits:1}).format(analysis.coverage)
    ]);
    await capture('ficha-escritorio');
    await go('#/catalogo','5 productos encontrados');
    await go('#/producto/demo-01','Análisis de sostenibilidad');
    await cdp.send('Page.reload');
    await has('Arroz largo');
    await has('Análisis de sostenibilidad');

    await button('.product-detail','Agregar');
    await has('se agregó a tu lista');
    await click('.site-nav a[href="#/lista"]');
    await has('Productos seleccionados');
    await set('.shopping-item input[type=number]','1.1');
    await set('.shopping-settings select','Sostenible');
    assert.equal(await invoke(()=>document.querySelector('.shopping-settings .preference-fields input').value),'20');
    await set('.shopping-settings .preference-fields input','21');
    await has('Los tres porcentajes deben sumar 100 %');
    assert.equal(await invoke(()=>document.querySelector('.shopping-settings button').disabled),true);
    await set('.shopping-settings select','Equilibrado');
    await set('.shopping-settings > label input','500001');
    await has('Ingresa un presupuesto entero');
    assert.equal(await invoke(()=>document.querySelector('.shopping-settings button').disabled),true);
    await set('.shopping-settings > label input','5000');
    await capture('lista-escritorio');
    await button('.shopping-settings','Optimizar lista');
    await has('Resultado de la optimización');

    await has('Presupuesto restante');
    const shopping = await fetch(base+'/api/shopping-lists/optimize',{
      method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({budget:5000,
        needs:[{productId:'demo-01',quantity:1.1,unit:'kg',required:true,priority:1,allowAlternatives:true}]})
    }).then(r=>r.json());
    const clp = new Intl.NumberFormat('es-CL',{style:'currency',currency:'CLP'});
    assert.deepEqual(await invoke(()=>[...document.querySelectorAll('.result-metrics dd')].map(el=>el.textContent)),
      [shopping.budget,shopping.originalCost,shopping.optimizedCost,shopping.remainingBudget].map(value=>clp.format(value)));
    assert.ok((await invoke(()=>document.querySelector('.result-note').innerText)).includes(clp.format(Math.abs(shopping.saving))));
    const displayedImpact = await invoke(()=>[...document.querySelectorAll('.impact-grid article')].map(el=>el.innerText));
    const pointFormat = new Intl.NumberFormat('es-CL',{maximumFractionDigits:6});
    for (const [i,value] of Object.values(shopping.impact).entries())
      assert.ok(displayedImpact[i].includes((value.differencePoints>0?'+':'')+pointFormat.format(value.differencePoints)+' puntos'));
    await invoke(()=>document.querySelector('.shopping-result').scrollIntoView());
    await wait(100);
    const resultShot = await cdp.send('Page.captureScreenshot',{format:'png'});
    if (captureEnabled) writeFileSync(join(output,'resultado-escritorio.png'),Buffer.from(resultShot.data,'base64'));
    await set('.shopping-settings > label input','0');
    await button('.shopping-settings','Optimizar lista');
    await has('Lista inviable');
    await has('Mínimo obligatorio');

    await go('#/codigo','Consultar por código');
    await capture('codigo-escritorio');
    await set('.code-panel input','TEST-999');
    await button('.code-panel','Consultar código');
    await has('inexistente');
    await set('.code-panel input','TEST-001');
    await button('.code-panel','Consultar código');
    await has('Análisis de sostenibilidad');
    await has('Arroz largo');
    await set('.code-panel input','INV');
    await button('.code-panel','Consultar código');
    await has('no es válido');
    if (!containerBase) {
      await set('.code-panel input','3274080005003');
      await button('.code-panel','Consultar código');
      await has('Consultando producto');
      await has('Reportado por Open Food Facts');
      await has('Información externa incompleta');
      await has('Puntuación no disponible');
      await has('Desconocida');
      await set('.code-panel input','3017620422003');
      await button('.code-panel','Consultar código');
      await has('Open Food Facts no está disponible');
      await capture('codigo-error-escritorio');
    }

    await go('#/producto/demo-01','Alternativas para Arroz largo');
    await button('.substitution-panel','Buscar alternativas');
    await has('9 alternativas compatibles');
    await has('Alternativas con cobertura insuficiente');
    await invoke(()=>document.querySelector('.substitution-panel').scrollIntoView());
    await wait(100);
    const sub = await cdp.send('Page.captureScreenshot',{format:'png'});
    if (captureEnabled) writeFileSync(join(output,'sustituciones-escritorio.png'),Buffer.from(sub.data,'base64'));
    await button('.substitution-panel','Reemplazar en la lista por ');
    await has('quedó en la lista de compras');
    await go('#/lista','Resultado desactualizado');
    assert.equal(await invoke(()=>document.querySelector('.shopping-item input[type=number]').value),'1.1');

    await button('.shopping-item','Quitar producto');
    await has('Tu lista está vacía');
    await go('#/producto/no-existe','Producto o código inexistente');
    await go('#/ruta-inexistente','Cada compra');
    await go('#/producto/demo-05','Análisis de sostenibilidad');
    await button('.product-detail','Agregar');
    await go('#/producto/demo-01','Análisis de sostenibilidad');
    await button('.product-detail','Agregar');
    await go('#/lista','Productos seleccionados');
    await click('.shopping-item input[type=checkbox]');
    await set('.shopping-item input[min="1"]','5');
    await set('.shopping-settings > label input','1500');
    await button('.shopping-settings','Optimizar lista');
    await has('Opcional omitida');
    await has('Gasto evitado por omitir necesidades');

    await button('.shopping-item','Quitar producto');
    await button('.shopping-item','Quitar producto');
    await has('Tu lista está vacía');
    await go('#/producto/demo-03','Análisis de sostenibilidad');
    await button('.product-detail','Agregar');
    await go('#/lista','Productos seleccionados');
    await set('.shopping-settings > label input','500000');
    await set('.shopping-settings .preference-fields label:nth-child(1) input','0');
    await set('.shopping-settings .preference-fields label:nth-child(2) input','100');
    await set('.shopping-settings .preference-fields label:nth-child(3) input','0');
    await button('.shopping-settings','Optimizar lista');
    await has('Aumento de costo simulado');
    await has('$120');
    await button('.last-result','Guardar optimización');
    await has('Optimización guardada');
    await button('.shopping-item','Quitar producto');
    await has('Tu lista está vacía');
    await go('#/producto/demo-01','Alternativas para Arroz largo');
    await button('.product-detail','Agregar');

    await go('#/lista','Productos seleccionados');
    await set('.shopping-settings select','Equilibrado');
    await set('.shopping-settings > label input','5000');
    await button('.shopping-settings','Optimizar lista');
    await has('Resultado de la optimización');
    await button('.last-result','Guardar optimización');
    await has('Optimización guardada');
    assert.equal(await invoke(()=>document.querySelector('.last-result button').disabled),true);

    await go('#/catalogo','100 productos encontrados');
    await set('.catalog-controls input','Arroz largo');
    await button('.catalog-controls','Buscar');
    await until(()=>invoke(()=>!!document.querySelector('.product-card a[href="#/producto/demo-01"]')),'arroz en catálogo');
    await invoke(()=>document.querySelector('.product-card a[href="#/producto/demo-01"]').closest('article')
      .querySelector('button[aria-label^="Comparar"]').click());
    await has('Producto agregado a la comparación');
    await go('#/producto/demo-arroz-1-1','Análisis de sostenibilidad');
    await button('.product-detail','Comparar');
    await go('#/producto/demo-01','Alternativas para Arroz largo');
    await button('.substitution-panel','Buscar alternativas');
    await has('Alternativas con cobertura suficiente');
    await invoke(()=>document.querySelector('.substitute-card button[aria-label^="Comparar"]').click());
    await go('#/comparador','Costo efectivo');
    await has('3 de 4 productos');
    await invoke(()=>document.querySelectorAll('.compare-selection li button')[2].click());
    await has('2 de 4 productos');
    await has('Costo efectivo');
    await set('.compare-demand input','900');
    await set('.compare-demand select','g');
    await button('.compare-demand','Calcular costos');
    await has('$1.720');
    await has('Desconocido');
    assert.deepEqual(await invoke(()=>[...document.querySelectorAll('.compare-table tr')].find(row=>row.cells[0].innerText==='Costo efectivo')
      .innerText.match(/\$[0-9.]+/g)),['$1.490','$1.720']);
    await invoke(()=>document.querySelector('.compare-table-scroll').focus());
    assert.notEqual(await invoke(()=>getComputedStyle(document.activeElement).outlineWidth),'0px');
    await go('#/producto/demo-05','Análisis de sostenibilidad');
    await button('.product-detail','Comparar');
    await go('#/comparador','unidades o usos incompatibles');
    await click('.compare-table button[aria-label="Agregar Leche entera"]');
    await has('se agregó a tu lista');
    await click('.compare-selection li button[aria-label="Quitar de comparación Leche entera"]');
    await go('#/lista','Leche entera');
    await click('.shopping-item button[aria-label="Quitar Leche entera"]');
    await go('#/comparador','Costo efectivo');
    await invoke(()=>document.querySelector('a[href="#/dashboard"]').focus());
    await cdp.send('Input.dispatchKeyEvent',{type:'keyDown',key:'Enter',code:'Enter',windowsVirtualKeyCode:13});
    await cdp.send('Input.dispatchKeyEvent',{type:'keyUp',key:'Enter',code:'Enter',windowsVirtualKeyCode:13});
    await has('Historial de optimizaciones');
    assert.equal(await invoke(()=>document.querySelectorAll('.history-list > li').length),2);
    await has('1 con aumento de costo');
    await invoke(()=>{ window.beforeHistoryReload = true; });
    await cdp.send('Page.reload');
    await until(() => invoke(()=>!window.beforeHistoryReload && document.querySelectorAll('.history-list > li').length === 2),
      'historial restaurado tras la recarga');
    await go('#/lista','Productos seleccionados');
    assert.equal(await invoke(()=>document.querySelector('.shopping-settings > label input').value),'5000');
    await button('.shopping-settings','Optimizar lista');
    await has('Resultado de la optimización');
    await set('.shopping-settings > label input','5001');
    await has('Resultado desactualizado');
    assert.equal(await invoke(()=>!!document.querySelector('.last-result button')),false);
    await set('.shopping-settings > label input','5000');
    await go('#/comparador','2 de 4 productos');
    await has('Costo efectivo');
    await invoke(()=>{
      const realFetch = window.fetch;
      window.fetch = (input, options) => {
        if (!String(input).startsWith('/api/comparisons/')) return realFetch(input, options);
        window.fetch = realFetch;
        return new Promise(resolve=>setTimeout(()=>resolve(new Response(null,{status:500})),250));
      };
    });
    await go('#/dashboard','Dashboard');
    await go('#/comparador','Cargando selección');
    await has('No se pudo consultar el comparador');
    await button('.notice-error','Reintentar');
    await has('Costo efectivo');
    await go('#/catalogo','Catálogo');
    await set('.catalog-controls input','');
    await button('.catalog-controls','Buscar');
    await has('100 productos encontrados');
    for (const [width,height] of dimensions) {
      await viewport(width,height);
      for (const [route, heading] of [['#/','Cada compra'],['#/catalogo','Catálogo'],['#/codigo','Consultar por código'],
        ['#/producto/demo-01','Arroz largo'],['#/lista','Mi lista de compras'],['#/comparador','Comparador'],['#/dashboard','Dashboard']]) {
        await go(route,heading);
        await until(() => invoke(text => [...document.querySelectorAll('main h1')]
          .some(node=>node.getClientRects().length && node.innerText.includes(text)),heading),heading);
        if (route === '#/catalogo') await has('100 productos encontrados');
        if (route === '#/lista') await has('Resultado de la optimización');
        if (route === '#/comparador') await has('Costo efectivo');
        if (route === '#/dashboard') await has('Historial de optimizaciones');
        await checkLayout(route,width,height);
        if(width===390 && route==='#/') await capture('inicio-movil');
        if(width===390 && route==='#/catalogo') await capture('catalogo-movil');
        if(width===390 && route==='#/lista') await capture('lista-movil');
        if (width === 1366 || width === 390) {
          const size = width === 1366 ? 'escritorio' : 'movil';
          if (route === '#/comparador') await capture('010-comparador-'+size, '.compare-table-scroll');
          if (route === '#/dashboard') {
            await capture('010-dashboard-'+size);
            await capture('010-historial-'+size, '#history-title');
          }
          if (route === '#/lista') await capture('010-lista-persistida-'+size);
        }
      }
    }
    await cdp.send('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'reduce'}]});
    assert.equal(await invoke(()=>{const el=document.createElement('span');el.className='spinner';document.body.append(el);
      const name=getComputedStyle(el).animationName;el.remove();return name;}),'none');
    await go('#/dashboard','Historial de optimizaciones');
    await click('.history-list li details summary');
    await has('Preferencias ·');
    const restore = button('.history-list','Recuperar lista');
    await until(async()=>{ await cdp.send('Page.handleJavaScriptDialog',{accept:true}); return true; },'confirmación de recuperación');
    await restore;
    await has('Mi lista de compras');
    assert.equal(await invoke(()=>document.querySelector('.shopping-settings > label input').value),'5000');
    await go('#/dashboard','Historial de optimizaciones');
    await button('.history-list','Eliminar registro');
    assert.equal(await invoke(()=>document.querySelectorAll('.history-list > li').length),1);
    const clean = button('main','Limpiar historial');
    await until(async()=>{ await cdp.send('Page.handleJavaScriptDialog',{accept:true}); return true; },'confirmación de historial');
    await clean;
    await has('Tu historial está vacío');
    await go('#/lista','Mi lista de compras');
    const clearDraft = button('#shopping','Limpiar borrador');
    await until(async()=>{ await cdp.send('Page.handleJavaScriptDialog',{accept:true}); return true; },'confirmación del borrador');
    await clearDraft;
    await has('Tu lista está vacía');
    await cdp.send('Page.reload');
    await has('Tu lista está vacía');
    await go('#/producto/demo-01','Análisis de sostenibilidad');
    await button('.product-detail','Agregar');
    await go('#/lista','Arroz largo');
    await set('.shopping-settings > label input','5150');
    await set('.shopping-settings select','Sostenible');
    console.log('Flujo, concordancia HTTP, recuperación, comparador, historial, teclado y 42 verificaciones responsive completados.');
  } finally {
    await browser.close();
  }
  rmSync(join(profile,'DevToolsActivePort'),{force:true});
  const reopened = await openEdge(base + '/#/lista');
  try {
    await until(async()=>{
      const response = await reopened.cdp.send('Runtime.evaluate',{expression:`document.querySelector('.shopping-item legend')?.textContent === 'Arroz largo' &&
        document.querySelector('.shopping-settings > label input')?.value === '5150' &&
        document.querySelector('.shopping-settings select')?.value === 'Sostenible'`,returnByValue:true});
      return response.result.value === true;
    },'borrador conservado después de cerrar Edge');
    console.log('Lista, presupuesto y perfil recuperados tras cerrar y reabrir Edge.');
  } finally { await reopened.close(); }
}

function cleanup() {
  for(const child of children.reverse()) if(child.exitCode===null) child.kill();
  try { rmSync(profile,{recursive:true,force:true,maxRetries:5,retryDelay:250}); }
  catch(error) { console.error('No se pudo limpiar el perfil temporal propio', profile, error.code); }
}

module.exports = { openEdge, until, cleanup };
if (require.main === module) run().catch(error=>{console.error(error);process.exitCode=1;}).finally(cleanup);
