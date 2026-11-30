const { settings, databaseDirectory } = require('../dist/config');
const { NestFactory } = require('@nestjs/core');
const { AppModule } = require('../dist/app');
const { Database } = require('../dist/database');
const { loadDataset } = require('../dist/dataset');
const rows = require('../../../data/products.json');
const request = require('supertest');
const fs = require('node:fs');
const path = require('node:path');
const { DatabaseSync } = require('node:sqlite');
const { execFileSync } = require('node:child_process');

let db, oldUrl, sequence = 0;
const prepare = () => execFileSync(process.execPath, ['-r','ts-node/register','prisma/prepare.ts'], {cwd:path.resolve(__dirname,'..'), env:{ ...process.env }});
beforeEach(() => {
  oldUrl = process.env.DATABASE_URL;
  if (!/^test-[a-zA-Z0-9]{6}$/.test(process.env.LIQUIVERDE_TEST_DIR ?? '')) throw new Error('Directorio de pruebas requerido');
  process.env.DATABASE_URL = 'file:./' + process.env.LIQUIVERDE_TEST_DIR + '/with spaces ' + (++sequence) + '.db';
});
afterEach(async () => {
  try { if (db) await db.$disconnect(); }
  finally {
    db = undefined;
    if (oldUrl === undefined) delete process.env.DATABASE_URL;
    else process.env.DATABASE_URL = oldUrl;
  }
});
function initialize() {
  const sqlite = new DatabaseSync(settings().file);
  try { sqlite.exec(fs.readFileSync(path.join(databaseDirectory,'migrations/0001_catalog/migration.sql'),'utf8')); }
  finally { sqlite.close(); }
  db = new Database();
}
test('ruta por defecto y validación del puerto', () => {
  expect(settings({}).file).toBe(path.join(databaseDirectory,'liquiverde.db'));
  expect(() => settings({ PORT:'0' })).toThrow('PORT');
});
test.each(['file:../escape.db','file:/outside.db','file:./a.db?x','file:./CON.db','file:./test-abcdef/a.db'])('rechaza %s fuera de contrato', url => {
  expect(() => settings({ DATABASE_URL:url })).toThrow('DATABASE_URL');
});
test('prepara un archivo ausente con espacios y conserva una base existente', async () => {
  expect(fs.existsSync(settings().file)).toBe(false);
  prepare();
  expect(fs.existsSync(settings().file)).toBe(true);
  initialize();
  await loadDataset(db, rows);
  prepare();
  expect(await db.product.count()).toBe(rows.length);
},15000);
test('carga idempotente con evidencia ausente',async () => {
  initialize();
  await loadDataset(db,rows);
  await loadDataset(db,rows);
  expect(await db.product.count()).toBe(rows.length);
  expect(await db.priceObservation.count()).toBe(rows.length);
  expect(await db.sustainabilityEvidence.count()).toBe(rows.length*2);
  expect(await db.sustainabilityEvidence.count({where:{value:null}})).toBeGreaterThan(0);
});
test.each([
  ['duplicado',{id:rows[0].id}], ['precio',{clp:-1}], ['unidad',{unit:'g'}],
  ['grupo incompatible',{unit:'L'}], ['evidencia',{environment:1.5}],
  ['cantidad',{quantity:0}], ['clasificación',{classification:'real'}], ['fuente',{source:''}]
])('rechaza %s y conserva filas',async (_, invalid) => {
  initialize();
  await loadDataset(db,rows);
  await expect(loadDataset(db,[{...rows[0],name:'Cambio pendiente'},{...rows[1],...invalid}])).rejects.toThrow();
  expect((await db.product.findUniqueOrThrow({where:{id:rows[0].id}})).name).toBe(rows[0].name);
  expect(await db.product.count()).toBe(rows.length);
});
test('salud y catálogo persistido',async () => {
  initialize();
  await loadDataset(db, rows);
  const app = await NestFactory.create(AppModule,{logger:false});
  try {
    app.setGlobalPrefix('api');
    await app.init();
    await request(app.getHttpServer()).get('/api/health').expect(200,{process:'up'});
    const res = await request(app.getHttpServer()).get('/api/products').expect(200);
    expect(res.body).toHaveLength(rows.length);
  } finally { await app.close(); }
});
