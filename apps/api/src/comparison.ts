import { BadRequestException, Controller, Get, Module, NotFoundException, Query } from '@nestjs/common';
import { ApiBadRequestResponse, ApiNotFoundResponse, ApiOkResponse, ApiQuery } from '@nestjs/swagger';
import { include, productSchema, serialize, type Product } from './catalog';
import { Database, DatabaseModule } from './database';
import { normalizeQuantity } from './catalog-data';
import { comparableEvidence, compatibleAlternative, maximumDemandTicks, purchase, quantityTicks, samePriceScenario,
  type Purchase } from './shopping-model';
import { purchaseSchema } from './shopping';

function highlights(rows: Purchase[], value: (purchase: Purchase) => number, best: (...values: number[]) => number) {
  const target = best(...rows.map(value));
  return rows.filter(row => value(row) === target).map(row => row.productId);
}

export function compareProducts(products: Product[], request?: { quantity: number; unit: string }) {
  const packs = products.map(product => quantityTicks(product.quantity, product.unit));
  const anchor = packs[0];
  const equivalent = !!anchor && products.slice(1).every((product, i) =>
    packs[i + 1]?.unit === anchor.unit && compatibleAlternative(products[0], product));
  const input = request ?? { quantity: products[0].quantity, unit: products[0].unit };
  const demand = quantityTicks(input.quantity, input.unit);
  if (request && (!demand || demand.ticks > maximumDemandTicks))
    throw new BadRequestException('Cantidad o precisión inválida.');
  const common = equivalent && demand?.unit === anchor.unit ? demand : null;
  if (request && !common) throw new BadRequestException('La unidad o los productos no son compatibles para una cantidad común.');
  const items = products.map((product, i) => {
    const measure = common ?? packs[i];
    return { product: serialize(product), purchase: measure ? purchase(product, measure) : null };
  });
  const purchases = items.flatMap(item => item.purchase ? [item.purchase] : []);
  const pricesComparable = !!common && purchases.length === items.length &&
    purchases.every(item => samePriceScenario(purchases[0], item));
  function evidence(key: 'environmentalEvidence' | 'socialEvidence') {
    if (!equivalent || purchases.length !== items.length ||
        !purchases.every(item => comparableEvidence(purchases[0][key], item[key]))) return [];
    return highlights(purchases, item => item[key]!.value, Math.max);
  }
  return { equivalent, dimension: equivalent ? anchor.unit : null, pricesComparable,
    requested: common ? normalizeQuantity(input.quantity, input.unit)!.amount : null, items,
    highlights: {
      package: pricesComparable ? highlights(purchases, item => item.packagePrice, Math.min) : [],
      unit: pricesComparable ? highlights(purchases, item => item.unitPrice, Math.min) : [],
      cost: pricesComparable ? highlights(purchases, item => item.cost, Math.min) : [],
      environmental: evidence('environmentalEvidence'), social: evidence('socialEvidence')
    }
  };
}

const str = { type: 'string' } as const;
const bool = { type: 'boolean' } as const;
const idsSchema = { type: 'array' as const, items: str };
const schema = {
  type: 'object' as const, required: ['equivalent', 'dimension', 'pricesComparable', 'requested', 'items', 'highlights'],
  properties: { equivalent: bool, dimension: { ...str, nullable: true }, pricesComparable: bool,
    requested: { type: 'number' as const, nullable: true },
    items: { type: 'array' as const, items: { type: 'object' as const, required: ['product','purchase'],
      properties: { product: productSchema, purchase: purchaseSchema } } },
    highlights: { type: 'object' as const, required: ['package','unit','cost','environmental','social'],
      properties: { package: idsSchema, unit: idsSchema, cost: idsSchema, environmental: idsSchema, social: idsSchema } }
  }
};

@Controller('comparisons')
class ComparisonController {
  constructor(private readonly db: Database) {}

  @Get('products')
  @ApiQuery({ name: 'ids', example: 'demo-01,demo-02' })
  @ApiQuery({ name: 'quantity', required: false, type: Number })
  @ApiQuery({ name: 'unit', required: false, enum: ['g','kg','ml','L','unidad'] })
  @ApiOkResponse({ schema })
  @ApiBadRequestResponse({ description: 'Selección, cantidad o unidad inválida.' })
  @ApiNotFoundResponse({ description: 'Producto local inexistente.' })
  async compare(@Query() query: Record<string, unknown>) {
    const { ids, quantity, unit } = query;
    const selection = typeof ids === 'string' && ids.length <= 323 ? ids.split(',') : [];
    if (selection.length < 2 || selection.length > 4 || new Set(selection).size !== selection.length ||
        !selection.every(id => /^[a-zA-Z0-9][a-zA-Z0-9_-]{0,79}$/.test(id)) ||
        Object.keys(query).some(key => !['ids','quantity','unit'].includes(key)))
      throw new BadRequestException('Selecciona entre dos y cuatro productos locales distintos.');
    if ((quantity === undefined) !== (unit === undefined) || (quantity !== undefined &&
        (typeof quantity !== 'string' || quantity.length > 24 || !/^\d+(?:\.\d{1,6})?$/.test(quantity) || typeof unit !== 'string')))
      throw new BadRequestException('Envía cantidad y unidad juntas, con hasta seis decimales.');
    const products = await this.db.product.findMany({ where: { id: { in: selection } }, include });
    const byId = new Map(products.map(product => [product.id, product]));
    if (products.length !== selection.length) throw new NotFoundException('Uno de los productos ya no está en el catálogo.');
    return compareProducts(selection.map(id => byId.get(id)!), typeof unit === 'string'
      ? { quantity: Number(quantity), unit } : undefined);
  }
}

@Module({ imports: [DatabaseModule], controllers: [ComparisonController] })
export class ComparisonModule {}
