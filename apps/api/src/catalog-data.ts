export const categories = {
  arroz: 'Arroz', pastas: 'Pastas', leche: 'Leche', huevos: 'Huevos',
  legumbres: 'Legumbres', aceites: 'Aceites', conservas: 'Conservas',
  cereales: 'Cereales', harinas: 'Harinas', otros: 'Otros alimentos'
} as const;

export function categoryExists(value: string): value is keyof typeof categories {
  return Object.hasOwn(categories, value);
}

const units = {
  g: ['kg', 0.001], kg: ['kg', 1], ml: ['L', 0.001], L: ['L', 1], unidad: ['unidad', 1]
} as const;

export function normalizeQuantity(quantity: number, unit: string) {
  if (!Object.hasOwn(units, unit) || !Number.isFinite(quantity) || quantity <= 0) return null;
  const [baseUnit, factor] = units[unit as keyof typeof units];
  const amount = quantity * factor;
  return amount > 0 ? { amount, unit: baseUnit } : null;
}

export function unitPrice(clp: number, quantity: number, unit: string) {
  const normalized = normalizeQuantity(quantity, unit);
  if (!normalized) return null;
  const value = clp / normalized.amount;
  return Number.isFinite(value) ? { clp: value, unit: normalized.unit } : null;
}

export function searchKey(value: string) {
  return value.normalize('NFC').toLocaleLowerCase('es-CL');
}

export const barcodePattern = /^(?:TEST-[0-9]{3}|[0-9]{8}|[0-9]{12,14})$/;
