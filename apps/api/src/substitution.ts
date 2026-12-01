import { BadRequestException, Controller, Get, Injectable, Module, NotFoundException, Param, Query } from '@nestjs/common';
import { ApiBadRequestResponse, ApiNotFoundResponse, ApiOkResponse, ApiParam, ApiQuery } from '@nestjs/swagger';
import { include } from './catalog';
import { Database, DatabaseModule } from './database';
import { weightsFrom } from './query-weights';
import { compatibleAlternative, maximumDemandTicks, purchase, quantityTicks } from './shopping-model';
import { purchaseSchema } from './shopping';
import { methodology, rankSubstitutes, threshold } from './substitution-ranking';

function parse(query: Record<string, unknown>) {
  const { quantity, unit, limit, ...weights } = query;
  if ((quantity === undefined) !== (unit === undefined) ||
      (quantity !== undefined && (typeof quantity !== 'string' || quantity.length > 24 ||
        !/^[0-9]+(?:\.[0-9]{1,6})?$/.test(quantity) || typeof unit !== 'string')))
    throw new BadRequestException('Envíe cantidad y unidad juntas, con hasta seis decimales.');
  if (limit !== undefined && (typeof limit !== 'string' || !/^(?:[1-9]|[1-4][0-9]|50)$/.test(limit)))
    throw new BadRequestException('El límite debe ser un entero entre 1 y 50.');
  return { quantity: quantity === undefined ? undefined : Number(quantity), unit: unit as string | undefined,
    limit: limit === undefined ? 10 : Number(limit), weights: weightsFrom(weights) };
}

const limitations = [
  'Precios y evidencias simulados para Chile. Cada opción usa un único producto en envases enteros.',
  'La equivalencia es de uso dentro del escenario. El catálogo no acredita restricciones alimentarias ni alérgenos.',
  'Los puntos son indicadores del modelo y no representan emisiones. El ranking evalúa una sola necesidad.',
  'La evidencia no comparable queda desconocida y aporta cero únicamente a la utilidad conservadora del ranking.'
];
const noHighlights = { cheapest: null, environmental: null, social: null, preferences: null };

@Injectable()
class SubstitutionService {
  constructor(private readonly db: Database) {}
  async recommend(id: string, query: ReturnType<typeof parse>) {
    if (!/^[a-zA-Z0-9][a-zA-Z0-9_-]{0,79}$/.test(id)) throw new BadRequestException('Identificador inválido');
    const { product, peers } = await this.db.$transaction(async tx => {
      const product = await tx.product.findUnique({ where: { id }, include });
      if (!product) throw new NotFoundException('Producto local inexistente');
      const peers = product.category && product.classification === 'simulado' ? await tx.product.findMany({
        where: { id: { not: id }, category: product.category, group: product.group,
          classification: product.classification, source: product.source }, include
      }) : [];
      return { product, peers };
    });
    const quantity = query.quantity ?? product.quantity;
    const unit = query.unit ?? product.unit;
    const demand = quantityTicks(quantity, unit);
    const originalMeasure = quantityTicks(product.quantity, product.unit);
    if (!demand || demand.ticks > maximumDemandTicks || (originalMeasure && originalMeasure.unit !== demand.unit))
      throw new BadRequestException('Cantidad, precisión o unidad incompatible con el producto.');

    const original = purchase(product, demand);
    const common = { product: { id: product.id, name: product.name, group: product.group, category: product.category },
      original, requested: { quantity, unit }, weights: query.weights, limit: query.limit, threshold, methodology, limitations };
    if (!original) return { ...common, reason: 'missing-reference', evaluated: 0, eligibleCount: 0,
      baselineScore: null, range: null, recommended: [], insufficient: [], highlights: noHighlights, hasImprovement: false };
    const purchases = peers.filter(peer => compatibleAlternative(product, peer))
      .map(peer => purchase(peer, demand)).filter(option => option !== null);
    const { ordered, baselineScore, range, highlights } = rankSubstitutes(original, purchases, query.weights);
    const visible = ordered.slice(0, query.limit);
    return {
      ...common, reason: ordered.length ? 'evaluated' : 'no-compatible',
      evaluated: ordered.length, eligibleCount: ordered.filter(row => row.eligible).length, baselineScore, range,
      recommended: visible.filter(row => row.eligible), insufficient: visible.filter(row => !row.eligible),
      highlights, hasImprovement: Object.values(highlights).some(value => value !== null)
    };
  }
}

const str = { type: 'string' } as const;
const num = { type: 'number' } as const;
const int = { type: 'integer' } as const;
const bool = { type: 'boolean' } as const;
const strings = { type: 'array' as const, items: str };
const object = <T extends Record<string, unknown>>(properties: T) => ({ type: 'object' as const, properties, required: Object.keys(properties) });
const scoreFields = object({ economic: num, environmental: { ...num, nullable: true }, social: { ...num, nullable: true } });
const comparison = { ...object({ originalPoints: num, alternativePoints: num, difference: num }), nullable: true };
const option = object({ candidate: { ...purchaseSchema, nullable: false }, saving: int, savingPercent: { ...num, nullable: true },
  environmental: comparison, social: comparison, scores: scoreFields, score: num, compared: strings, coverage: num,
  eligible: bool, betterByPreferences: bool, explanation: strings });
const highlight = { ...object({ productId: str, name: str }), nullable: true };
const schema = object({
  product: object({ id: str, name: str, group: str, category: { ...str, nullable: true } }), original: purchaseSchema,
  requested: object({ quantity: num, unit: str }), weights: object({ economic: num, environmental: num, social: num }),
  limit: int, threshold: { ...num, example: 0.7 }, methodology: { ...str, example: methodology }, limitations: strings,
  reason: { ...str, enum: ['evaluated','no-compatible','missing-reference'] },
  evaluated: int, eligibleCount: int, baselineScore: { ...num, nullable: true }, range: { ...object({ lower: int, upper: int }), nullable: true },
  recommended: { type: 'array' as const, items: option }, insufficient: { type: 'array' as const, items: option },
  highlights: object({ cheapest: highlight, environmental: highlight, social: highlight, preferences: highlight }),
  hasImprovement: bool
});

@Controller('products')
class SubstitutionController {
  constructor(private readonly service: SubstitutionService) {}
  @Get(':id/substitutes')
  @ApiParam({ name: 'id', example: 'demo-01' })
  @ApiQuery({ name: 'quantity', required: false, type: Number, example: 1, description: 'Enviar con unit. Por defecto, un envase original.' })
  @ApiQuery({ name: 'unit', required: false, enum: ['g','kg','ml','L','unidad'] })
  @ApiQuery({ name: 'economic', required: false, type: Number, example: 0.5, description: 'Enviar los tres pesos juntos.' })
  @ApiQuery({ name: 'environmental', required: false, type: Number, example: 0.35 })
  @ApiQuery({ name: 'social', required: false, type: Number, example: 0.15 })
  @ApiQuery({ name: 'limit', required: false, schema: { ...int, minimum: 1, maximum: 50, default: 10 } })
  @ApiOkResponse({ schema, description: 'Alternativas ordenadas. Lista vacía si no se puede comparar.' })
  @ApiBadRequestResponse({ description: 'Identificador, cantidad, unidad, pesos o límite inválidos.' })
  @ApiNotFoundResponse({ description: 'Producto local inexistente.' })
  substitutes(@Param('id') id: string, @Query() query: Record<string, unknown>) {
    return this.service.recommend(id, parse(query));
  }
}

@Module({ imports: [DatabaseModule], providers: [SubstitutionService], controllers: [SubstitutionController] })
export class SubstitutionModule {}
