const { settings } = require('../dist/config');
const { NestFactory } = require('@nestjs/core');
const { AppModule } = require('../dist/app');
const { Database } = require('../dist/database');
const request = require('supertest');
const { mkdtempSync } = require('node:fs');
const { tmpdir } = require('node:os');
const { join } = require('node:path');
const { DatabaseSync } = require('node:sqlite');
const { readFileSync } = require('node:fs');

test('rechaza puerto inválido', () => {
  expect(() => settings({ DATABASE_URL: 'file:./test.db', PORT: '0' })).toThrow('PORT');
});
test('salud del proceso y catálogo persistido', async () => {
  const file = join(mkdtempSync(join(tmpdir(), 'liquiverde-test-')), 'test.db');
  process.env.DATABASE_URL = 'file:' + file;
  const sqlite = new DatabaseSync(file);
  sqlite.exec(readFileSync(join(__dirname, '../prisma/migrations/0001_catalog/migration.sql'), 'utf8'));
  sqlite.close();
  const app = await NestFactory.create(AppModule, { logger: false });
  try {
    app.setGlobalPrefix('api');
    await app.init();
    await app.get(Database).product.create({ data: { id:'test', name:'Prueba', group:'demo', quantity:1, unit:'kg', classification:'simulado', source:'test' } });
    await request(app.getHttpServer()).get('/api/health').expect(200, { process:'up' });
    const res = await request(app.getHttpServer()).get('/api/products').expect(200);
    expect(res.body.map(p => p.id)).toEqual(['test']);
  } finally { await app.close(); }
});
