const { settings, databaseDirectory } = require('../dist/config');
const { NestFactory } = require('@nestjs/core');
const { SwaggerModule, DocumentBuilder } = require('@nestjs/swagger');
const { AppModule } = require('../dist/app');
const { Database } = require('../dist/database');
const { OpenFoodFacts, OffFailure } = require('../dist/open-food-facts');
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
  try {
    for (const name of ['0001_catalog', '0002_catalog_details'])
      sqlite.exec(fs.readFileSync(path.join(databaseDirectory,'migrations',name,'migration.sql'),'utf8'));
  }
  finally { sqlite.close(); }
  db = new Database();
}
test('ruta por defecto y validación del puerto', () => {
  expect(settings({}).file).toBe(path.join(databaseDirectory,'liquiverde.db'));
  expect(() => settings({ PORT:'0' })).toThrow('PORT');
});
test('escucha en loopback por defecto y admite solo el comodín IPv4 explícito', () => {
  expect(settings({}).host).toBe('127.0.0.1');
  expect(settings({API_HOST:'0.0.0.0'}).host).toBe('0.0.0.0');
  for (const host of ['localhost', '::', '192.168.1.10', '0.0.0.0\n', '']) {
    expect(() => settings({API_HOST:host})).toThrow('API_HOST');
  }
});
test('el modo de volumen admite un directorio fijo y rechaza rutas redirigidas', () => {
  const root = fs.mkdtempSync(path.join(databaseDirectory, process.env.LIQUIVERDE_TEST_DIR, 'fixture-'));
  const dist = path.join(root, 'apps/api/dist');
  const storage = path.join(root, 'storage');
  fs.mkdirSync(dist, {recursive:true});
  fs.copyFileSync(require.resolve('../dist/config'), path.join(dist,'config.cjs'));
  const configure = require(path.join(dist,'config.cjs')).settings;
  const env = { SQLITE_STORAGE:'volume' };
  expect(() => configure({...env,SQLITE_STORAGE:'/tmp'})).toThrow('SQLITE_STORAGE');
  expect(() => configure(env)).toThrow('Directorio SQLite');
  fs.symlinkSync(dist, storage, 'junction');
  expect(() => configure(env)).toThrow('Directorio SQLite');
  fs.rmSync(storage);
  fs.mkdirSync(storage);
  expect(configure(env).file).toBe(path.join(storage, 'liquiverde.db'));
  for (const name of ['file:/tmp/a.db','file:../a.db','file:./test-abcdef/a.db']) {
    expect(() => configure({...env, NODE_ENV:'test', DATABASE_URL:name})).toThrow('DATABASE_URL');
  }
  fs.writeFileSync(path.join(root,'outside'), '');
  fs.linkSync(path.join(root,'outside'), path.join(storage,'liquiverde.db-wal'));
  expect(() => configure(env)).toThrow('Archivo SQLite redirigido');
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
test('la inicialización agrega productos faltantes y conserva los registros existentes', async () => {
  initialize();
  await loadDataset(db, [rows[0]]);
  const id = rows[0].id;
  await db.product.update({where:{id},data:{name:'Nombre conservado'}});
  await db.priceObservation.update({where:{id:id+'-price'},data:{clp:4111}});
  await db.product.create({data:{id:'testigo',name:'Testigo',group:'test',quantity:1,unit:'kg',
    source:'Prueba aislada',classification:'simulado'}});
  await loadDataset(db,rows,true);
  await loadDataset(db,rows,true);
  expect(await db.product.count()).toBe(101);
  expect(await db.product.findUniqueOrThrow({where:{id:'testigo'}})).toMatchObject({name:'Testigo'});
  expect(await db.product.findUniqueOrThrow({where:{id}})).toMatchObject({name:'Nombre conservado'});
  expect(await db.priceObservation.findUniqueOrThrow({where:{id:id+'-price'}})).toMatchObject({clp:4111});
  expect(await db.sustainabilityEvidence.count()).toBe(200);
});
test.each([
  ['duplicado',{id:rows[0].id}], ['precio',{clp:-1}], ['unidad',{unit:'cm'}],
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
    expect(res.body.total).toBe(rows.length);
    expect(res.body.items).toHaveLength(20);
  } finally { await app.close(); }
});
describe('catálogo ampliado', () => {
  let app;
  beforeAll(async () => {
    const old = process.env.DATABASE_URL;
    process.env.DATABASE_URL = 'file:./' + process.env.LIQUIVERDE_TEST_DIR + '/catalog suite.db';
    try {
      initialize();
      try { await loadDataset(db, rows); } finally { await db.$disconnect(); db = undefined; }
      app = await NestFactory.create(AppModule,{logger:false});
      app.setGlobalPrefix('api');
      await app.init();
    } finally {
      if (old === undefined) delete process.env.DATABASE_URL;
      else process.env.DATABASE_URL = old;
    }
  });
  afterAll(async () => { if (app) await app.close(); });
  const get = path => request(app.getHttpServer()).get('/api/' + path);

  test('análisis local completo y parcial con pesos personalizados', async () => {
    const { body } = await get('products/demo-01/analysis').expect(200);
    expect(body.origin).toBe('local');
    expect(body.analysis).toMatchObject({ coverage:1, status:'complete' });
    expect(body.analysis.dimensions.environmental.value).toBe(50);
    expect(body.analysis.dimensions.social.value).toBe(40);
    const partial = await get('products/demo-02/analysis?economic=0.5&environmental=0.3&social=0.2').expect(200);
    expect(partial.body.analysis).toMatchObject({ coverage:0.5, status:'partial', eligibleByCoverage:false });
    await get('products/demo-01/analysis?economic=1').expect(400);
    await get('products/demo-01/analysis?economic=0&environmental=0&social=0').expect(400);
    await get('products/no-existe/analysis').expect(404);
  });
  test('códigos locales y errores externos conservan el catálogo', async () => {
    const off = app.get(OpenFoodFacts);
    const lookup = jest.spyOn(off,'lookup').mockRejectedValue(new OffFailure('unavailable'));
    try {
      expect((await get('products/barcode/TEST-001/analysis').expect(200)).body.origin).toBe('local');
      await get('products/barcode/TEST-999/analysis').expect(404);
      await get('products/barcode/3274080005004/analysis').expect(400);
      expect(lookup).not.toHaveBeenCalled();
      await get('products/barcode/3274080005003/analysis').expect(503);
      lookup.mockRejectedValueOnce(new OffFailure('limited'));
      await get('products/barcode/3274080005003/analysis').expect(429);
      lookup.mockRejectedValueOnce(new OffFailure('not-found'));
      await get('products/barcode/3274080005003/analysis').expect(404);
      expect((await get('products').expect(200)).body.total).toBe(100);
    } finally { lookup.mockRestore(); }
  });
  test('Green-Score externo se reporta sin asignar precio o señal social', async () => {
    const lookup = jest.spyOn(app.get(OpenFoodFacts),'lookup').mockResolvedValue({
      code:'3274080005003', attributes:{greenScore:72}
    });
    try {
      const { body } = await get('products/barcode/3274080005003/analysis').expect(200);
      expect(body).toMatchObject({ origin:'open-food-facts', classification:'reportado', analysis:{
        status:'partial', coverage:0.35, eligibleByCoverage:false, score:72,
        dimensions:{ economic:{value:null}, social:{value:null}, environmental:{value:72} }
      } });
      expect(body.product.id).toBeUndefined();
      expect((await get('products').expect(200)).body.total).toBe(100);
    } finally { lookup.mockRestore(); }
  });
  test('busca nombre en mayúsculas y minúsculas', async () => {
    const first = await get('products?q=ma%C3%ADz').expect(200);
    const upper = await get('products?q=MA%C3%8DZ').expect(200);
    expect(first.body.total).toBe(5);
    expect(upper.body).toEqual(first.body);
  });
  test('busca por marca', async () => {
    const res = await get('products?q=VALLE').expect(200);
    expect(res.body.total).toBeGreaterThan(0);
    expect(res.body.items.every(item => item.brand.includes('Valle'))).toBe(true);
  });
  test('búsqueda vacía', async () => {
    const res = await get('products?q=inexistente').expect(200);
    expect(res.body).toEqual({items:[], page:1, pageSize:20, total:0});
  });
  test('categorías y filtro', async () => {
    expect((await get('categories').expect(200)).body).toHaveLength(10);
    const res = await get('products?category=aceites').expect(200);
    expect(res.body.total).toBe(10);
    expect(res.body.items.every(item => item.category === 'aceites')).toBe(true);
  });
  test('paginación y desempate estable por id', async () => {
    const first = await get('products?q=penne&pageSize=2').expect(200);
    const second = await get('products?q=penne&pageSize=2&page=2').expect(200);
    const ids = [...first.body.items,...second.body.items].map(item => item.id);
    expect(ids).toHaveLength(4);
    expect(ids).toEqual([...new Set(ids)].sort());
  });
  test.each(['page=0','pageSize=51','sort=unknown','category=unknown','q=%25'])('rechaza %s',async query => {
    await get('products?' + query).expect(400);
  });
  test('detalle con precio unitario, fecha, procedencia y evidencia desconocida', async () => {
    const res = await get('products/demo-02').expect(200);
    expect(res.body.prices[0]).toMatchObject({ observedOn: rows[1].observedOn, source: rows[1].priceSource,
      comparable:{clp:1790,unit:'kg'} });
    expect(res.body.evidence.map(item => item.value)).toEqual([null,null]);
    expect(res.body.source).toBe(rows[1].source);
  });
  test('detalle inexistente', async () => { await get('products/demo-inexistente').expect(404); });
  test('código local', async () => {
    expect((await get('products/barcode/test-001').expect(200)).body.id).toBe('demo-01');
  });
  test('código inexistente y formato inválido', async () => {
    await get('products/barcode/TEST-999').expect(404);
    await get('products/barcode/invalid').expect(400);
  });

  test('ranking calcula todos los candidatos antes del límite y conserva el catálogo', async () => {
    const path = 'products/demo-01/substitutes?quantity=1&unit=kg';
    const full = (await get(path).expect(200)).body;
    const one = (await get(path+'&limit=1').expect(200)).body;
    expect(full.evaluated).toBe(9);
    expect(full.recommended.length + full.insufficient.length).toBe(9);
    expect([...full.recommended,...full.insufficient].every(row => row.candidate.productId !== 'demo-01')).toBe(true);
    expect(one).toMatchObject({ evaluated: full.evaluated, eligibleCount:full.eligibleCount, range:full.range,
      highlights:full.highlights, recommended:full.recommended.slice(0,1),insufficient:[] });
    expect((await get('products').expect(200)).body.total).toBe(100);
  });
  test('contrato del ranking valida producto, unidad, cantidad, pesos y límite',async () => {
    await get('products/no-existe/substitutes').expect(404);
    for (const query of ['quantity=1','quantity=0&unit=kg','quantity=1&unit=L','quantity=0.0000001&unit=kg',
      'limit=0','limit=51','economic=1','economic=1&environmental=1&social=0','q=arroz','quantity=1&quantity=2&unit=kg'])
      await get('products/demo-01/substitutes?'+query).expect(400);
    const result=await get('products/demo-01/substitutes?quantity=500&unit=g&economic=0.8&environmental=0.15&social=0.05').expect(200);
    expect(result.body.requested).toEqual({quantity:500,unit:'g'});
    expect(result.body.weights).toEqual({economic:.8,environmental:.15,social:.05});
  });
  test('sin alternativas o sin precio original devuelve vacío y una causa',async () => {
    const database = app.get(Database);
    const base={name:'Prueba',category:'otros',group:'ranking-prueba',quantity:1,unit:'kg',source:'Prueba',classification:'simulado'};
    await database.product.create({data:{...base,id:'rank-no-price'}});
    const missing=(await get('products/rank-no-price/substitutes').expect(200)).body;
    expect(missing).toMatchObject({reason:'missing-reference',original:null,recommended:[],insufficient:[]});
    await database.product.create({data:{...base,id:'rank-priced',prices:{create:[{
      id:'rank-price',clp:100,source:'Prueba',observedOn:'2026-11-30',classification:'simulado'
    }]}}});
    const alone=(await get('products/rank-priced/substitutes').expect(200)).body;
    expect(alone).toMatchObject({reason:'no-compatible',evaluated:0,recommended:[],insufficient:[]});
  });
  test('Open Food Facts sin identificador local ni precio queda fuera del ranking',async () => {
    const lookup=jest.spyOn(app.get(OpenFoodFacts),'lookup').mockResolvedValue({
      code:'3274080005003',attributes:{greenScore:72}
    });
    try {
      expect((await get('products/barcode/3274080005003/analysis').expect(200)).body).toMatchObject({origin:'open-food-facts'});
      await get('products/3274080005003/substitutes').expect(404);
      expect(lookup).toHaveBeenCalledTimes(1);
    } finally {lookup.mockRestore();}
  });

  test('OpenAPI enumera las operaciones y distingue las dos respuestas de optimización', () => {
    const paths = SwaggerModule.createDocument(app,new DocumentBuilder().setTitle('LiquiVerde').build()).paths;
    const gets = ['health','products','categories','products/{id}','products/barcode/{code}',
      'products/{id}/analysis','products/barcode/{code}/analysis','products/{id}/substitutes','comparisons/products'];
    expect(Object.keys(paths).sort()).toEqual([...gets,'shopping-lists/optimize'].map(route=>'/api/'+route).sort());
    expect(gets.filter(route => !paths['/api/'+route].get.responses['200'].content?.['application/json']?.schema)).toEqual([]);
    expect(paths['/api/health'].get.responses['200'].content['application/json'].schema.required).toEqual(['process']);
    const optimize = paths['/api/shopping-lists/optimize'].post;
    const alternatives = optimize.responses['200'].content['application/json'].schema.oneOf;
    expect(alternatives[0].required).toEqual(expect.arrayContaining(['status','optimizedCost','impact']));
    expect(alternatives[1].required).toEqual(expect.arrayContaining(['status','minimumBudget','missing']));
    expect(alternatives[1].required).not.toContain('optimizedCost');
  });

  test('compara dos formatos con cantidades enteras y destaca medidas diferentes', async () => {
    const { body } = await get('comparisons/products?ids=demo-01,demo-arroz-1-1&quantity=900&unit=g').expect(200);
    expect(body).toMatchObject({ equivalent:true, dimension:'kg', requested:.9, pricesComparable:true,
      highlights:{package:['demo-arroz-1-1'],unit:['demo-01'],cost:['demo-01'],environmental:[],social:['demo-01','demo-arroz-1-1']} });
    expect(body.items.map(row => row.purchase)).toEqual([
      expect.objectContaining({productId:'demo-01',packages:1,cost:1490,acquired:1,excess:.1}),
      expect.objectContaining({productId:'demo-arroz-1-1',packages:4,cost:1720,acquired:1,excess:.1,environmentalEvidence:null})
    ]);
  });

  test('acepta cuatro productos y describe unidades y grupos incompatibles sin destacados', async () => {
    const { body } = await get('comparisons/products?ids=demo-01,demo-05,demo-02,demo-03').expect(200);
    expect(body).toMatchObject({equivalent:false,dimension:null,pricesComparable:false,requested:null});
    expect(body.items.map(row => row.purchase.unit)).toEqual(['kg','L','kg','kg']);
    expect(Object.values(body.highlights).flat()).toEqual([]);
    const sameUnit = await get('comparisons/products?ids=demo-01,demo-03').expect(200);
    expect(sameUnit.body.equivalent).toBe(false);
  });

  test.each(['ids=demo-01','ids=demo-01,demo-01','ids=demo-01,demo-02,demo-03,demo-04,demo-05',
    'ids=demo-01,demo-02&unit=kg','ids=demo-01,demo-02&quantity=1&unit=L',
    'ids=demo-01,demo-02&quantity=1001&unit=kg','ids=demo-01,demo-02&quantity=0.0000001&unit=kg'])
  ('rechaza una comparación inválida %s', async query => { await get('comparisons/products?' + query).expect(400); });

  test('el comparador solo consulta productos locales existentes', async () => {
    await get('comparisons/products?ids=demo-01,3274080005003').expect(404);
  });

  const line = { productId:'demo-01',quantity:1,unit:'kg',required:true,allowAlternatives:true };
  const post = body => request(app.getHttpServer()).post('/api/shopping-lists/optimize').send(body);
  test('optimiza con Prisma y SQLite sin depender de Open Food Facts',async () => {
    const lookup = jest.spyOn(app.get(OpenFoodFacts),'lookup').mockRejectedValue(new OffFailure('unavailable'));
    try {
      const {body} = await post({budget:1500,needs:[line]}).expect(200);
      expect(body).toMatchObject({status:'feasible',classification:'simulado',originalCost:1490,
        lines:[{original:{productId:'demo-01'},selected:{requested:1,unit:'kg',price:{currency:'CLP'}}}]});
      expect(body.optimizedCost).toBeLessThanOrEqual(1500);
      expect(body.remainingBudget+body.optimizedCost).toBe(1500);
      expect(body.saving).toBe(1490-body.optimizedCost);
      expect(lookup).not.toHaveBeenCalled();
    } finally { lookup.mockRestore(); }
  });
  test('respeta permiso, envases, opciones omitidas y devuelve inviabilidad con mínimo',async () => {
    const needs=[{...line,quantity:1.1,allowAlternatives:false},
      {...line,productId:'demo-05',unit:'L',required:false,priority:5}];
    const {body} = await post({budget:2980,needs}).expect(200);
    expect(body).toMatchObject({status:'feasible',optimizedCost:2980,saving:0,omitted:['demo-05'],omittedOriginalCost:1190,
      lines:[{selected:{packages:2,acquired:2,excess:.9}}, {selected:null}]});
    expect((await post({budget:2979,needs}).expect(200)).body).toMatchObject({status:'infeasible',minimumBudget:2980});
  });
  test('rechaza entrada inválida, solapamiento o producto inexistente',async () => {
    for (const body of [
      {budget:1000,needs:[]}, {budget:500001,needs:[line]}, {budget:1000,needs:[{...line,quantity:0}]},
      {budget:1000,needs:[{...line,quantity:1/3}]}, {budget:1000,needs:[{...line,unit:'L'}]},
      {budget:1000,needs:[line,line]}, {budget:1000,needs:[line,{...line,productId:'demo-02'}]},
      {budget:1000,needs:[{...line,clp:0}]}, {budget:1000,needs:[line],weights:{economic:1,environmental:.1,social:0}},
      {budget:1000,needs:Array.from({length:31},(_,i)=>({...line,productId:'demo-'+i}))}
    ]) await post(body).expect(400);
    await post({budget:1000,needs:[{...line,productId:'no-existe'}]}).expect(404);
    await post({budget:1000,needs:[line],oversize:'x'.repeat(105000)}).expect(413);
  });
  test('faltan precios y exceso de alternativas tienen resultados explícitos',async () => {
    const database = app.get(Database);
    const make = (id, prices) => ({id,name:id,category:'otros',group:'grupo-prueba',quantity:1,unit:'kg',
      source:'Prueba',classification:'simulado',prices});
    await database.product.create({data:make('no-price',undefined)});
    const missing = await post({budget:1000,needs:[{...line,productId:'no-price'}]}).expect(200);
    expect(missing.body).toMatchObject({status:'infeasible',minimumBudget:null,missing:['no-price'],originalCost:null});
    const create = i => ({create:[{id:'price-'+i,clp:100,source:'Prueba',observedOn:'2026-11-30',classification:'simulado'}]});
    for (let i=0;i<11;i++) await database.product.create({data:make('option-'+i,create(i))});
    await post({budget:1000,needs:[{...line,productId:'option-0'}]}).expect(422);
  });
});
test('dataset de 100 productos con diez por categoría', () => {
  expect(rows).toHaveLength(100);
  const counts = Object.groupBy(rows,row => row.category);
  expect(Object.keys(counts)).toHaveLength(10);
  expect(Object.values(counts).every(group => group.length === 10)).toBe(true);
});
test('código duplicado se rechaza antes de persistir', async () => {
  initialize();
  await expect(loadDataset(db,[rows[0],{...rows[1],barcode:rows[0].barcode}])).rejects.toThrow('Código duplicado');
  expect(await db.product.count()).toBe(0);
});
test('normalización de envases y precio comparable', () => {
  const { normalizeQuantity, unitPrice } = require('../dist/catalog-data');
  expect(normalizeQuantity(750,'ml')).toEqual({amount:0.75,unit:'L'});
  expect(normalizeQuantity(1,'kg')).toEqual(normalizeQuantity(1000,'g'));
  expect(unitPrice(1290,500,'g')).toEqual({clp:2580,unit:'kg'});
  expect(unitPrice(1290,6,'unidad')).toEqual({clp:215,unit:'unidad'});
  expect(unitPrice(1290,1,'cm')).toBeNull();
});
