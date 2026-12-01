import { Module } from '@nestjs/common';

export const OFF_SOURCE = 'Open Food Facts';
export const OFF_VERSION = 'v3.6';
const base = 'https://world.openfoodfacts.org';
const gradeField = 'environmental_score_grade';
const scoreField = 'environmental_score_score';
const grades = new Set(['a+', 'a', 'b', 'c', 'd', 'e', 'f']);
const fields = {
  name: 'product_name', brand: 'brands', categoryTags: 'categories_tags', quantity: 'quantity',
  ingredients: 'ingredients_text', labelTags: 'labels_tags', countryTags: 'countries_tags',
  updatedAt: 'last_modified_t', greenGrade: gradeField, greenScore: scoreField
} as const;
const record = (value: unknown): value is Record<string, unknown> => value !== null && typeof value === 'object' && !Array.isArray(value);

export function commercialCode(value: string) {
  if (![8, 12, 13, 14].includes(value.length) || /[^0-9]/.test(value)) return false;
  const digits = [...value].reverse().map(Number);
  return digits.some(Boolean) && digits.reduce((sum, digit, index) => sum + digit * (index % 2 ? 3 : 1), 0) % 10 === 0;
}

function text(value: unknown) {
  return typeof value === 'string' && value.trim() ? value.trim() : null;
}
function tags(value: unknown) {
  return Array.isArray(value) && value.length && value.every(item => text(item) !== null)
    ? value.map(item => item.trim() as string) : null;
}

export class OffFailure extends Error {
  constructor(readonly reason: 'not-found' | 'unavailable' | 'limited' | 'invalid') { super(reason); }
}

function decode(body: unknown, requested: string, queriedAt: string) {
  if (!record(body) || !record(body.result)) throw new OffFailure('unavailable');
  if (body.result.id === 'product_not_found' && body.status === 'failure') throw new OffFailure('not-found');
  if ((body.status !== 'success' && body.status !== 'success_with_warnings') ||
      body.result.id !== 'product_found' || !record(body.product)) throw new OffFailure('unavailable');
  const p = body.product;
  const code = text(p.code) ?? text(body.code);
  if (!code || !commercialCode(code) || code.padStart(14, '0') !== requested.padStart(14, '0'))
    throw new OffFailure('unavailable');
  const greenGrade = text(p[gradeField]);
  const rawScore = p[scoreField];
  const greenScore = greenGrade && grades.has(greenGrade) && typeof rawScore === 'number' &&
    Number.isFinite(rawScore) && rawScore >= 0 && rawScore <= 100 ? rawScore : null;
  const timestamp = p.last_modified_t;
  const updatedAt = typeof timestamp === 'number' && Number.isInteger(timestamp) && timestamp > 0 && timestamp < 253402300800
    ? new Date(timestamp * 1000).toISOString() : null;
  const attributes = {
    name: text(p.product_name), brand: text(p.brands), categoryTags: tags(p.categories_tags),
    quantity: text(p.quantity), ingredients: text(p.ingredients_text), labelTags: tags(p.labels_tags),
    countryTags: tags(p.countries_tags), updatedAt, greenGrade, greenScore
  };
  const provenance = {
    source: OFF_SOURCE, queriedAt, method: 'GET /api/' + OFF_VERSION + '/product/{code}.json',
    classification: 'reportado' as const,
    limitations: 'Datos colaborativos. Cobertura y verificación independiente variables.' +
      (body.status === 'success_with_warnings' ? ' El proveedor informó advertencias.' : '')
  };
  return { code, attributes, attributionUrl: base + '/product/' + code, provenance,
    attributeSources: Object.fromEntries(Object.entries(fields).map(([key, field]) => [key, {
      field, available: attributes[key as keyof typeof attributes] !== null
    }])) };
}

async function boundedJson(response: Response): Promise<unknown> {
  const reader = response.body?.getReader();
  if (!reader) throw new OffFailure('unavailable');
  const decoder = new TextDecoder('utf-8', { fatal: true });
  let total = 0;
  let data = '';
  try {
    while (true) {
      const chunk = await reader.read();
      if (chunk.done) break;
      total += chunk.value.byteLength;
      if (total > 65536) throw new OffFailure('unavailable');
      data += decoder.decode(chunk.value, { stream: true });
    }
    return JSON.parse(data + decoder.decode());
  } finally {
    void reader.cancel().catch(() => {});
  }
}

type Result = ReturnType<typeof decode>;
export class OpenFoodFacts {
  private readonly cache = new Map<string, { expires: number; result: Result | null }>();
  private readonly pending = new Map<string, Promise<Result>>();
  private recent: number[] = [];
  private blockedUntil = 0;
  private blockedReason: 'limited' | 'unavailable' = 'limited';

  constructor(private readonly timeout: number, private readonly userAgent: string,
    private readonly send: typeof fetch = fetch, private readonly now: () => number = Date.now) {}

  async lookup(code: string): Promise<Result> {
    if (!commercialCode(code)) throw new OffFailure('invalid');
    const key = code.padStart(14, '0');
    const now = this.now();
    const entry = this.cache.get(key);
    if (entry) {
      this.cache.delete(key);
      if (entry.expires > now) {
        this.cache.set(key, entry);
        if (!entry.result) throw new OffFailure('not-found');
        return entry.result;
      }
    }
    const pending = this.pending.get(key);
    if (pending) return pending;
    this.recent = this.recent.filter(time => now - time < 60000);
    if (now < this.blockedUntil) throw new OffFailure(this.blockedReason);
    if (this.recent.length >= 12) throw new OffFailure('limited');
    this.recent.push(now);
    const request = this.fetchProduct(code).then(result => {
      this.remember(key, result, 600000);
      return result;
    }).catch((error: unknown) => {
      if (error instanceof OffFailure && error.reason === 'not-found') this.remember(key, null, 60000);
      throw error;
    }).finally(() => this.pending.delete(key));
    this.pending.set(key, request);
    return request;
  }

  private remember(key: string, result: Result | null, ttl: number) {
    this.cache.set(key, { result, expires: this.now() + ttl });
    if (this.cache.size > 128) this.cache.delete(this.cache.keys().next().value!);
  }

  private async fetchProduct(code: string) {
    const url = new URL('/api/' + OFF_VERSION + '/product/' + code + '.json', base);
    url.searchParams.set('fields', ['code', ...Object.values(fields)].join(','));
    url.searchParams.set('product_type', 'food');
    url.searchParams.set('cc', 'cl');
    url.searchParams.set('lc', 'es');
    try {
      const response = await this.send(url, { redirect: 'error', signal: AbortSignal.timeout(this.timeout),
        headers: { 'User-Agent': this.userAgent, Accept: 'application/json' } });
      if (!response.ok) void response.body?.cancel().catch(() => {});
      if (response.status === 404) throw new OffFailure('not-found');
      if (response.status === 429 || response.status === 503) {
        const retry = response.headers.get('Retry-After');
        const delay = retry && /^\d+$/.test(retry) ? Number(retry) * 1000 : Date.parse(retry ?? '') - this.now();
        const cooldown = Number.isFinite(delay) ? Math.max(1000, Math.min(300000, delay)) : 60000;
        this.blockedUntil = Math.max(this.blockedUntil, this.now() + cooldown);
        this.blockedReason = response.status === 429 ? 'limited' : 'unavailable';
        throw new OffFailure(this.blockedReason);
      }
      if (!response.ok) throw new OffFailure('unavailable');
      return decode(await boundedJson(response), code, new Date(this.now()).toISOString());
    } catch (error) {
      if (error instanceof OffFailure) throw error;
      throw new OffFailure('unavailable');
    }
  }
}

@Module({
  providers: [{ provide: OpenFoodFacts, useFactory: () => {
    const timeout = Number(process.env.OFF_TIMEOUT_MS ?? 4000);
    if (!Number.isInteger(timeout) || timeout < 100 || timeout > 15000)
      throw new Error('OFF_TIMEOUT_MS debe ser un entero entre 100 y 15000.');
    const contact = process.env.OFF_CONTACT_EMAIL ?? 'https://github.com/mikeduoc/LiquiVerde/issues';
    if (process.env.OFF_CONTACT_EMAIL !== undefined && !/^[\w.+-]+@[\w.-]+\.[a-zA-Z]{2,}$/.test(contact))
      throw new Error('OFF_CONTACT_EMAIL debe ser un correo de contacto.');
    return new OpenFoodFacts(timeout, 'LiquiVerde/1.0 (' + contact + ')');
  } }],
  exports: [OpenFoodFacts]
})
export class OpenFoodFactsModule {}
