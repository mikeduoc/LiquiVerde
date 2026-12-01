import { createHash } from 'node:crypto';
import { readFile, readdir, writeFile, copyFile } from 'node:fs/promises';

const source = name => new URL(name, import.meta.url);
const output = name => new URL('../dist/' + name, import.meta.url);
const manifestFiles = ['manifest.webmanifest', 'icon-192.png', 'icon-512.png'];
await Promise.all(manifestFiles.map(name => copyFile(source(name), output(name))));

const html = await readFile(output('index.html'), 'utf8');
if (!html.includes('</head>')) throw new Error('HTML de entrada sin cabecera.');
await writeFile(output('index.html'), html.replace('</head>', [
  '<link rel="manifest" href="/manifest.webmanifest">',
  '<link rel="icon" type="image/png" href="/icon-192.png">',
  '<link rel="apple-touch-icon" href="/icon-192.png">',
  '<meta name="theme-color" content="#14532d">',
  '</head>'
].join('\n')));

const bundled = await readdir(output('assets/'), { withFileTypes: true });
// El lector WebAssembly se carga desde este origen al usar la cámara. No forma parte de la descarga inicial sin conexión.
const files = ['index.html', ...manifestFiles, ...bundled.filter(item => item.isFile() && /\.(js|css|jpg)$/.test(item.name))
  .map(item => 'assets/' + item.name)].sort();
const assets = await Promise.all(files.map(async name => ({
  path: '/' + name, integrity: 'sha256-' + createHash('sha256').update(await readFile(output(name))).digest('base64')
})));
const worker = await readFile(source('worker.js'), 'utf8');
const version = createHash('sha256').update(worker).update(JSON.stringify(assets)).digest('hex').slice(0, 20);
await writeFile(output('sw.js'), 'const precache = ' + JSON.stringify({ version, assets }) + ';\n' + worker);
