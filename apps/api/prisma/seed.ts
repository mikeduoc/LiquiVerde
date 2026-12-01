import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { Database } from '../src/database';
import { loadDataset } from '../src/dataset';

async function seed() {
  const input: unknown = JSON.parse(readFileSync(resolve(__dirname, '../../../data/products.json'), 'utf8'));
  const initialize = process.argv.includes('--initialize');
  if (initialize && (!Array.isArray(input) || input.length !== 100)) {
    throw new Error('El dataset inicial debe contener 100 productos.');
  }
  const db = new Database();
  try {
    await loadDataset(db, input, initialize);
    console.log('Productos en SQLite:', await db.product.count());
  } finally { await db.$disconnect(); }
}
void seed();
