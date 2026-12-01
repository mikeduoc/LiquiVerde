const assert = require('node:assert/strict');

const args = process.argv.slice(2);
const publicProfile = args.includes('--public');
const [base = 'http://127.0.0.1:8080', productCount = '100'] = args.filter(arg => arg !== '--public');
const expectedProducts = Number(productCount);

async function get(path, options = {}, status = 200) {
  const response = await fetch(new URL(path, base), { signal: AbortSignal.timeout(5000), ...options });
  assert.equal(response.status, status, path);
  return response;
}

async function json(path, options) {
  return (await get(path, options)).json();
}

async function run() {
  const home = await get('/');
  assert.equal(home.headers.get('x-content-type-options'), 'nosniff');
  const html = await home.text();
  assert.match(html, /LiquiVerde/);
  assert.match(html, /rel="manifest" href="\/manifest\.webmanifest"/);
  const manifestResponse = await get('/manifest.webmanifest');
  assert.match(manifestResponse.headers.get('content-type'), /^application\/manifest\+json/);
  const manifest = await manifestResponse.json();
  assert.equal(manifest.display, 'standalone');
  for (const size of [192,512]) {
    const icon = manifest.icons.find(icon => icon.sizes === size + 'x' + size);
    const data = Buffer.from(await (await get(icon.src)).arrayBuffer());
    assert.deepEqual([data.readUInt32BE(16),data.readUInt32BE(20)],[size,size]);
  }
  const worker = await get('/sw.js');
  assert.equal(worker.headers.get('cache-control'), 'no-cache');
  assert.match(await worker.text(), /liquiverde-static-/);
  const script = html.match(/src="(\/assets\/[^"]+\.js)"/)?.[1];
  assert.ok(script);
  assert.doesNotMatch(await (await get(script)).text(), /(?:localhost|127\.0\.0\.1):3000/);

  assert.deepEqual(await json('/api/health'), { process: 'up' });
  const products = await json('/api/products?pageSize=1');
  assert.equal(products.total, expectedProducts);
  assert.equal(products.items.length, 1);
  const categories = await json('/api/categories');
  assert.equal(categories.length, 10);
  const product = await json('/api/products/demo-01');
  assert.equal(product.id, 'demo-01');
  assert.equal((await json('/api/products/barcode/TEST-001')).id, product.id);
  const { analysis } = await json('/api/products/demo-01/analysis');
  assert.equal(analysis.coverage, 1);
  assert.equal((await json('/api/products/barcode/TEST-001/analysis')).origin, 'local');
  const substitutions = await json('/api/products/demo-01/substitutes?quantity=1&unit=kg');
  assert.ok(substitutions.recommended.length > 0);
  const comparison = await json('/api/comparisons/products?ids=demo-01,demo-arroz-1-1&quantity=900&unit=g');
  assert.deepEqual(comparison.highlights.cost, ['demo-01']);
  assert.deepEqual(comparison.items.map(item => item.purchase.cost), [1490, 1720]);

  const needs = [{ productId: product.id, quantity: 1, unit: 'kg', required: true, priority: 1,
    allowAlternatives: true }];
  const optimize = budget => json('/api/shopping-lists/optimize', {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ budget, needs })
  });
  assert.equal((await optimize(1500)).status, 'feasible');
  assert.equal((await optimize(0)).status, 'infeasible');

  if (publicProfile) {
    assert.equal(new URL(base).protocol, 'https:');
    for (const response of [home, manifestResponse, worker, await get('/api/health')]) {
      assert.match(response.headers.get('strict-transport-security'), /max-age=2592000/);
      const policy = response.headers.get('content-security-policy');
      assert.match(policy, /script-src 'self' 'wasm-unsafe-eval'/);
      assert.match(policy, /frame-ancestors 'none'/);
      assert.equal(response.headers.get('permissions-policy'), 'camera=(self), microphone=(), geolocation=()');
      assert.equal(response.headers.get('referrer-policy'), 'no-referrer');
      assert.equal(response.headers.get('x-content-type-options'), 'nosniff');
      assert.equal(response.headers.get('x-powered-by'), null);
    }
    for (const path of ['/api/docs', '/api/docs/swagger-ui.css', '/api/docs-json', '/api/docs-yaml']) {
      await get(path, {}, 404);
    }
    await get('/api/shopping-lists/optimize', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ignored: 'a'.repeat(102400) })
    }, 413);
  } else {
    assert.match(await (await get('/api/docs')).text(), /Swagger UI/i);
    await get('/api/docs/swagger-ui.css');
    const spec = await json('/api/docs-json');
    assert.equal(Object.keys(spec.paths).length, 10);
  }
  await get('/.env', {}, 404);
  await get('/references/Test_tecnico_Software_Engineer_I.txt', {}, 404);
  await get('/apps/api/prisma/liquiverde.db', {}, 404);
  console.log(publicProfile ? 'Frontend, proxy, API, PWA, cabeceras HTTPS y Swagger desactivado verificados.'
    : 'Frontend, proxy, diez operaciones, Swagger, comparador y rutas privadas verificados.');
}

run().catch(error => { console.error(error); process.exitCode = 1; });
