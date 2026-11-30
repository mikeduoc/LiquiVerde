import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { Database } from '../src/database';

async function seed() {
  const db = new Database();
  try {
    const rows = JSON.parse(readFileSync(resolve(__dirname, '../../../data/products.json'), 'utf8'));
    await db.$transaction(async tx => {
      for (const { clp, environment, social, ...product } of rows) {
        await tx.product.upsert({ where: { id: product.id }, create: product, update: product });
        const origin = { classification: product.classification, source: product.source, productId: product.id };
        const price = { ...origin, id: product.id + '-price', clp };
        await tx.priceObservation.upsert({ where: { id: price.id }, create: price, update: price });
        for (const [dimension, value] of Object.entries<number | null>({ environment, social })) {
          const evidence = { ...origin, dimension, value, id: product.id + '-' + dimension };
          await tx.sustainabilityEvidence.upsert({ where: { id: evidence.id }, create: evidence, update: evidence });
        }
      }
    });
    console.log('Productos en SQLite:', await db.product.count());
  } finally { await db.$disconnect(); }
}
void seed();
