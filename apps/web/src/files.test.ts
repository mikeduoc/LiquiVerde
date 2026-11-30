import { expect, it } from 'vitest';
import { createServer } from 'vite';
import { mkdtemp, mkdir, writeFile, rm } from 'node:fs/promises';
import { basename, resolve, dirname } from 'node:path';

it('protege archivos ficticios y sirve los módulos compartidos',async () => {
  const root = process.cwd();
  const folder = await mkdtemp(resolve(root,'fixture-'));
  const marker = 'contenido ficticio para verificar exclusiones';
  const server = await createServer({ root, logLevel:'silent', server:{port:0,strictPort:false} });
  try {
    await mkdir(resolve(folder,'references'));
    const files = ['references/demo.txt','demo.db','demo.sqlite-wal','.env.private','demo.pem'];
    for (const name of files) await writeFile(resolve(folder,name),marker);
    await server.listen();
    const base = server.resolvedUrls!.local[0];
    for (const name of files) {
      const res = await fetch(new URL(basename(folder) + '/' + name, base));
      expect(res.status).toBe(403);
      expect(await res.text()).not.toContain(marker);
    }
    const entry = await fetch(new URL('src/main.tsx',base));
    expect(entry.ok).toBe(true);
    const imports = (await entry.text()).match(/["']([^"']*\/react-dom_client\.js[^"']*)["']/);
    expect(imports).toBeTruthy();
    expect((await fetch(new URL(imports![1],base))).ok).toBe(true);
  } finally {
    await server.close();
    if (dirname(folder) === root) await rm(folder,{recursive:true});
  }
},20000);
