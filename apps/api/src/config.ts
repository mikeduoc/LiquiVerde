import { config } from 'dotenv';
import { lstatSync, realpathSync } from 'node:fs';
import { resolve, join } from 'node:path';
import { pathToFileURL } from 'node:url';

const root = resolve(__dirname, '../../..');
export const databaseDirectory = join(root, 'apps/api/prisma');
config({ path: join(root, '.env'), quiet: true });

export function settings(env = process.env) {
  const storage = env.SQLITE_STORAGE ?? 'local';
  if (storage !== 'local' && storage !== 'volume') throw new Error('SQLITE_STORAGE debe ser local o volume.');
  const input = env.DATABASE_URL ?? 'file:./liquiverde.db';
  const match = /^file:\.\/(?:(test-[a-zA-Z0-9]{6})\/)?([a-zA-Z0-9][a-zA-Z0-9 _-]*\.db)$/.exec(input);
  if (!match || match[0] !== input || (match[1] && (env.NODE_ENV !== 'test' || storage !== 'local')) ||
      /^(con|prn|aux|nul|com[1-9]|lpt[1-9])\.db$/i.test(match[2])) {
    throw new Error('DATABASE_URL requiere file:./nombre.db en el directorio SQLite autorizado.');
  }
  const directory = storage === 'volume' ? join(root, 'storage') : join(databaseDirectory, match[1] ?? '');
  if (!lstatSync(directory, { throwIfNoEntry: false })?.isDirectory() || realpathSync(directory) !== directory) {
    throw new Error('Directorio SQLite ausente o redirigido.');
  }
  const file = join(directory, match[2]);
  for (const suffix of ['', '-journal', '-wal', '-shm']) {
    const stat = lstatSync(file + suffix, { throwIfNoEntry: false });
    if (stat && (!stat.isFile() || stat.nlink !== 1)) throw new Error('Archivo SQLite redirigido.');
  }
  const port = Number(env.PORT ?? 3000);
  if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error('PORT debe estar entre 1 y 65535.');
  const host = env.API_HOST ?? '127.0.0.1';
  if (host !== '127.0.0.1' && host !== '0.0.0.0') throw new Error('API_HOST debe ser 127.0.0.1 o 0.0.0.0.');
  const swagger = env.SWAGGER_ENABLED ?? 'true';
  if (swagger !== 'true' && swagger !== 'false') throw new Error('SWAGGER_ENABLED debe ser true o false.');
  return { port, host, swaggerEnabled: swagger === 'true', file, url: pathToFileURL(file).href, schemaUrl: input };
}
