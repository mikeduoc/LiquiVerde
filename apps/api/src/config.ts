import { config } from 'dotenv';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const root = resolve(__dirname, '../../..');
config({ path: resolve(root, '.env'), quiet: true });
export function settings(env = process.env) {
  const url = env.DATABASE_URL;
  if (!url?.startsWith('file:') || !url.slice(5).trim()) throw new Error('DATABASE_URL debe indicar un archivo SQLite local.');
  const port = Number(env.PORT ?? 3000);
  if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error('PORT debe estar entre 1 y 65535.');
  return { port, url: pathToFileURL(resolve(root, 'apps/api/prisma', url.slice(5))).href };
}
