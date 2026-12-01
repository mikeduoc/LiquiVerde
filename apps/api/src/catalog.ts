import { BadRequestException, Controller, Get, Module, NotFoundException, Param, Query } from '@nestjs/common';
import { ApiBadRequestResponse, ApiNotFoundResponse, ApiOkResponse, ApiParam, ApiQuery } from '@nestjs/swagger';
import type { Prisma } from '@prisma/client';
import { barcodePattern, categories, categoryExists, searchKey, unitPrice } from './catalog-data';
import { Database, DatabaseModule } from './database';

const relations = { prices: { orderBy: [{ observedOn: 'desc' }, { id: 'asc' }] }, evidence: { orderBy: { dimension: 'asc' } } } as const;
export const include = { prices: { orderBy: [...relations.prices.orderBy] }, evidence: relations.evidence };
export type Product = Prisma.ProductGetPayload<{ include: typeof include }>;
const string = { type: 'string' } as const;
const nullable = { ...string, nullable: true };
const number = { type: 'number' } as const;
const integer = { type: 'integer' } as const;
const origin = { source: string, classification: string };
const productFields = {
  id: { ...string, example: 'demo-01' }, name: { ...string, example: 'Arroz largo' },
  brand: nullable, category: nullable, description: nullable, barcode: { ...nullable, example: 'TEST-001' },
  group: string, quantity: number, unit: string, ...origin,
  prices: { type: 'array' as const, items: { type: 'object' as const, properties: {
    id: string, productId: string, clp: { ...integer, example: 1490 }, observedOn: nullable, ...origin,
    comparable: { type: 'object' as const, nullable: true, properties: { clp: number, unit: string } }
  } } },
  evidence: { type: 'array' as const, items: { type: 'object' as const, properties: {
    id: string, productId: string, dimension: string, value: { ...number, nullable: true }, ...origin
  } } }
};
export const productSchema = { type: 'object' as const, properties: productFields, required: Object.keys(productFields) };

export function serialize(row: Product) {
  const { searchName, searchBrand, ...product } = row;
  void searchName;
  void searchBrand;
  return { ...product, prices: row.prices.map(price => ({
    ...price, comparable: unitPrice(price.clp, row.quantity, row.unit)
  })) };
}

function positive(input: unknown, fallback: number, max: number) {
  if (input === undefined) return fallback;
  if (typeof input !== 'string' || !/^[1-9][0-9]*$/.test(input) || Number(input) > max)
    throw new BadRequestException('Paginación inválida');
  return Number(input);
}

@Controller('products')
class CatalogController {
  constructor(private readonly db: Database) {}

  @Get()
  @ApiQuery({ name: 'q', required: false, schema: { ...string, maxLength: 80, example: 'arroz' } })
  @ApiQuery({ name: 'category', required: false, enum: Object.keys(categories) })
  @ApiQuery({ name: 'page', required: false, schema: { ...integer, minimum: 1, maximum: 10000, default: 1 } })
  @ApiQuery({ name: 'pageSize', required: false, schema: { ...integer, minimum: 1, maximum: 50, default: 20 } })
  @ApiQuery({ name: 'sort', required: false, enum: ['name-asc', 'name-desc'] })
  @ApiBadRequestResponse({ description: 'Búsqueda, categoría, página u orden inválidos.' })
  @ApiOkResponse({ schema: { type: 'object', required: ['items', 'page', 'pageSize', 'total'], properties: {
    items: { type: 'array', items: productSchema }, page: integer, pageSize: integer, total: integer
  } } })
  async list(@Query() query: Record<string, unknown>) {
    const { q, category, sort = 'name-asc' } = query;
    if (q !== undefined && (typeof q !== 'string' || q.length > 80 || /[%_\\\u0000-\u001f]/.test(q)))
      throw new BadRequestException('Búsqueda inválida');
    if (category !== undefined && (typeof category !== 'string' || !categoryExists(category)))
      throw new BadRequestException('Categoría inválida');
    if (sort !== 'name-asc' && sort !== 'name-desc') throw new BadRequestException('Orden inválido');
    const page = positive(query.page, 1, 10000);
    const pageSize = positive(query.pageSize, 20, 50);
    const term = typeof q === 'string' ? q.trim() : '';
    const where: Prisma.ProductWhereInput = {
      category: typeof category === 'string' ? category : undefined,
      OR: term ? [
        { searchName: { contains: searchKey(term) } }, { searchBrand: { contains: searchKey(term) } },
        { searchName: null, name: { contains: term } }, { searchBrand: null, brand: { contains: term } }
      ] : undefined
    };
    const [items, total] = await this.db.$transaction([
      this.db.product.findMany({ where, include, skip: (page - 1) * pageSize, take: pageSize,
        orderBy: [{ name: sort === 'name-asc' ? 'asc' : 'desc' }, { id: 'asc' }] }),
      this.db.product.count({ where })
    ]);
    return { items: items.map(serialize), page, pageSize, total };
  }

  @Get('barcode/:code')
  @ApiParam({ name: 'code', example: 'TEST-001', description: 'Código local. TEST-001 es ficticio.' })
  @ApiOkResponse({ schema: productSchema })
  @ApiBadRequestResponse({ description: 'Formato de código inválido.' })
  @ApiNotFoundResponse({ description: 'Código inexistente.' })
  async barcode(@Param('code') code: string) {
    code = code.toUpperCase();
    if (!barcodePattern.test(code)) throw new BadRequestException('Código inválido');
    const item = await this.db.product.findUnique({ where: { barcode: code }, include });
    if (!item) throw new NotFoundException('Código inexistente');
    return serialize(item);
  }

  @Get(':id')
  @ApiParam({ name: 'id', example: 'demo-01' })
  @ApiOkResponse({ schema: productSchema })
  @ApiBadRequestResponse({ description: 'Identificador inválido.' })
  @ApiNotFoundResponse({ description: 'Producto inexistente.' })
  async detail(@Param('id') id: string) {
    if (!/^[a-zA-Z0-9][a-zA-Z0-9_-]{0,79}$/.test(id)) throw new BadRequestException('Identificador inválido');
    const item = await this.db.product.findUnique({ where: { id }, include });
    if (!item) throw new NotFoundException('Producto inexistente');
    return serialize(item);
  }
}

@Controller('categories')
class CategoriesController {
  @Get()
  @ApiOkResponse({ schema: { type: 'array', items: { type: 'object', required: ['id', 'name'],
    properties: { id: { ...string, example: 'arroz' }, name: { ...string, example: 'Arroz' } } } } })
  list() {
    return Object.entries(categories).map(([id, name]) => ({ id, name }));
  }
}

@Module({ imports: [DatabaseModule], controllers: [CatalogController, CategoriesController] })
export class CatalogModule {}
