interface Product { id: string; name: string; quantity: number; unit: string; prices: { clp: number; classification: string }[] }
async function read<T>(path: string, signal?: AbortSignal): Promise<T> {
  const res = await fetch('/api/' + path, { signal });
  if (!res.ok) throw new Error('Error HTTP ' + res.status);
  return res.json();
}
export async function catalog(signal?: AbortSignal) {
  const health = await read<{process: string}>('health', signal);
  if (health.process !== 'up') throw new Error('Proceso no disponible');
  return read<Product[]>('products', signal);
}
