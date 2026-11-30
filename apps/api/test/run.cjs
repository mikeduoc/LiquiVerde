const { mkdtempSync, rmSync } = require('node:fs');
const { join, dirname, basename, resolve } = require('node:path');
const { spawnSync } = require('node:child_process');
const root = resolve(__dirname, '../prisma');
const dir = mkdtempSync(join(root, 'test-'));
try {
  const result = spawnSync(process.execPath, [require.resolve('jest/bin/jest'), '--runInBand'], {
    stdio: 'inherit', env: { ...process.env, NODE_ENV:'test', LIQUIVERDE_TEST_DIR:basename(dir) }
  });
  if (result.error) throw result.error;
  process.exitCode = result.status ?? 1;
} finally {
  if (dirname(dir) !== root || !/^test-[a-zA-Z0-9]{6}$/.test(basename(dir))) throw new Error('Directorio temporal inesperado');
  rmSync(dir,{recursive:true, maxRetries:3});
}
