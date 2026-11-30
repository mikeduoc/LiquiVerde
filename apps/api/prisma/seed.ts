import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { Database } from '../src/database';
import { loadDataset } from '../src/dataset';

async function seed() {
  const input: unknown = JSON.parse(readFileSync(resolve(__dirname, '../../../data/products.json'), 'utf8'));
  const db = new Database();
  try {
    await loadDataset(db, input);
    console.log('Productos en SQLite:', await db.product.count());
  } finally { await db.$disconnect(); }
}
void seed();
