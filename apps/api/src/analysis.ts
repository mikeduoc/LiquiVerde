import { BadRequestException, Controller, Get, HttpException, Injectable, Module, NotFoundException, Param, Query } from '@nestjs/common';
import { ApiBadRequestResponse, ApiNotFoundResponse, ApiOkResponse, ApiParam, ApiQuery, ApiResponse } from '@nestjs/swagger';
import { include, productSchema, serialize, type Product } from './catalog';
import { unitPrice } from './catalog-data';
import { Database, DatabaseModule } from './database';
import { commercialCode, OffFailure, OpenFoodFacts, OpenFoodFactsModule, OFF_SOURCE } from './open-food-facts';
import { combine, defaults, dimensions, economicScore, scaleEvidence, validWeights, type ComparablePrice, type Dimension, type Weights } from './scoring';

const simulatedMethod = 'Indicador simulado del escenario LiquiVerde, escala 0–1';
const economicMethod = 'Mínimo y máximo de precios unitarios comparables del mismo escenario';
const offMethod = 'Green-Score numérico publicado por Open Food Facts';
const unknownMethod = 'Sin evidencia compatible';
type Assessment = { value: number | null; source: string | null; method: string; explanation: string };
type Assessments = Record<Dimension, Assessment>;
const unknown = (explanation: string, source: string | null = null): Assessment =>
  ({ value: null, source, method: unknownMethod, explanation });

function weightsFrom(query: Record<string, unknown>): Weights {
  if (Object.keys(query).length === 0) return { ...defaults };
  const valid = Object.keys(query).length === 3 && dimensions.every(key => {
    const value = query[key];
    return typeof value === 'string' && /^(?:0(?:\.\d{1,16})?|1(?:\.0{1,16})?)$/.test(value);
  });
  if (!valid) throw new BadRequestException('Indique economic, environmental y social con decimales entre 0 y 1.');
  const weights = { economic: Number(query.economic), environmental: Number(query.environmental), social: Number(query.social) };
  if (!validWeights(weights)) throw new BadRequestException('La suma de pesos debe ser 1.');
  return weights;
}

function comparable(product: Pick<Product, 'id' | 'quantity' | 'unit' | 'category' | 'group' | 'classification'>,
  price: Product['prices'][number] | undefined): ComparablePrice | null {
  if (!price || price.classification !== 'simulado' || product.classification !== 'simulado' ||
      !product.category || !price.observedOn || !price.source) return null;
  const normalized = unitPrice(price.clp, product.quantity, product.unit);
  return normalized && { ...normalized, productId: product.id, currency: 'CLP', market: 'CL',
    date: price.observedOn, source: price.source, category: product.category, group: product.group, classification: price.classification };
}

function localEvidence(product: Product, dimension: 'environmental' | 'social'): Assessment {
  const row = product.evidence.find(item => item.dimension === (dimension === 'environmental' ? 'environment' : 'social'));
  const method = product.classification === 'simulado' && row?.classification === 'simulado' && row.source === product.source
    ? simulatedMethod : unknownMethod;
  const value = scaleEvidence(row?.value ?? null, method, simulatedMethod, 1);
  return value === null ? unknown('Evidencia simulada ausente o incompatible.', row?.source) :
    { value, source: row!.source, method, explanation: 'Valor del escenario multiplicado por 100.' };
}

function result(values: Assessments, weights: Weights) {
  return { ...combine({ economic: values.economic.value, environmental: values.environmental.value, social: values.social.value }, weights),
    dimensions: values, limitations: [
      'La cobertura mide qué dimensiones tienen datos. El umbral preliminar de 70 % no certifica sostenibilidad.',
      'Las puntuaciones parciales requieren iguales dimensiones, pesos y metodologías para poder compararse.',
      'Una puntuación ambiental se expresa en puntos y no representa kg de CO₂e.'
    ] };
}

@Injectable()
class AnalysisService {
  constructor(private readonly db: Database, private readonly off: OpenFoodFacts) {}

  async byId(id: string, weights: Weights) {
    if (!/^[a-zA-Z0-9][a-zA-Z0-9_-]{0,79}$/.test(id)) throw new BadRequestException('Identificador inválido');
    const product = await this.db.product.findUnique({ where: { id }, include });
    if (!product) throw new NotFoundException('Producto inexistente');
    return this.local(product, weights);
  }

  async byCode(code: string, weights: Weights) {
    code = code.trim().toUpperCase();
    const test = /^TEST-[0-9]{3}$/.test(code);
    if (!test && !commercialCode(code)) throw new BadRequestException('Código inválido o dígito de control incorrecto');
    const equivalent = [8,12,13,14].map(size => code.padStart(14,'0').slice(-size))
      .filter(candidate => candidate.padStart(14, '0') === code.padStart(14, '0'));
    const local = await this.db.product.findUnique({ where: { barcode: code }, include }) ??
      (test ? null : await this.db.product.findFirst({
        where: { barcode: { in: equivalent } }, orderBy: { id: 'asc' }, include
      }));
    if (local) return this.local(local, weights);
    if (test) throw new NotFoundException('Código inexistente');

    try {
      const product = await this.off.lookup(code);
      const environmental = scaleEvidence(product.attributes.greenScore, offMethod, offMethod, 100);
      return { origin: 'open-food-facts', classification: 'reportado', product, analysis: result({
        economic: unknown('Sin precio por unidad comparable en Chile.'),
        environmental: environmental === null ? unknown('Green-Score numérico ausente o no aplicable.', OFF_SOURCE) :
          { value: environmental, source: OFF_SOURCE, method: offMethod, explanation: 'Indicador reportado en puntos de 0 a 100.' },
        social: unknown('Etiquetas reportadas sin metodología social comparable.')
      }, weights) };
    } catch (error) {
      if (!(error instanceof OffFailure)) throw error;
      if (error.reason === 'not-found') throw new NotFoundException('Código inexistente en Open Food Facts');
      if (error.reason === 'limited') throw new HttpException('Límite temporal de consultas a Open Food Facts', 429);
      throw new HttpException('Open Food Facts no está disponible temporalmente', 503);
    }
  }

  private async local(product: Product, weights: Weights) {
    const target = comparable(product, product.prices[0]);
    let economic = unknown('Se requieren dos productos con precios unitarios distintos del mismo escenario.');
    if (target) {
      const peers = await this.db.product.findMany({
        where: { group: target.group, category: target.category, classification: target.classification, id: { not: product.id } },
        include: { prices: { where: { observedOn: target.date, classification: target.classification, source: target.source },
          orderBy: { id: 'asc' }, take: 1 } }
      });
      const refs = peers.map(peer => comparable(peer, peer.prices[0])).filter(peer => peer !== null);
      const range = economicScore(target, refs);
      economic = range ? { value: range.value, source: target.source, method: economicMethod,
        explanation: `${range.samples} productos de ${target.group}, ${target.market}, ${target.date}. Precio ${target.clp.toFixed(2)} CLP/${target.unit}. Referencias ${range.lower.toFixed(2)}–${range.upper.toFixed(2)} CLP/${target.unit}.` } :
        { ...economic, source: target.source };
    }
    return { origin: 'local', classification: product.classification, product: serialize(product), analysis: result({
      economic, environmental: localEvidence(product, 'environmental'), social: localEvidence(product, 'social')
    }, weights) };
  }
}

const str = { type: 'string' } as const;
const num = { type: 'number' } as const;
const strings = { type: 'array', items: str } as const;
const nullableText = { ...str, nullable: true };
const assessment = { type: 'object' as const, required: ['value', 'source', 'method', 'explanation'], properties: {
  value: { ...num, nullable: true, minimum: 0, maximum: 100 }, source: nullableText, method: str, explanation: str
} };
const externalFields = {
  name: nullableText, brand: nullableText, categoryTags: { ...strings, nullable: true }, quantity: nullableText,
  ingredients: nullableText, labelTags: { ...strings, nullable: true }, countryTags: { ...strings, nullable: true },
  updatedAt: nullableText, greenGrade: nullableText, greenScore: { ...num, nullable: true }
};
const externalSchema = { type: 'object' as const, required: ['code', 'attributes', 'provenance', 'attributionUrl', 'attributeSources'],
  properties: { code: str, attributionUrl: str, attributes: { type: 'object' as const, required: Object.keys(externalFields), properties: externalFields },
    provenance: { type: 'object' as const, properties: { source: str, queriedAt: str, method: str, classification: str, limitations: str } },
    attributeSources: { type: 'object' as const, additionalProperties: { type: 'object' as const,
      properties: { field: str, available: { type: 'boolean' as const } } } }
  }
};
const schema = { type: 'object' as const, required: ['origin', 'classification', 'product', 'analysis'], properties: {
  origin: { ...str, enum: ['local', 'open-food-facts'] }, classification: str, product: { oneOf: [productSchema, externalSchema] },
  analysis: { type: 'object' as const, properties: {
    score: { ...num, nullable: true, example: 62 }, coverage: { ...num, example: 0.85 }, status: { ...str, enum: ['complete', 'partial', 'unavailable'] },
    evaluated: strings, limitations: strings, eligibleByCoverage: { type: 'boolean' as const },
    weights: { type: 'object' as const, properties: { economic: num, environmental: num, social: num } },
    dimensions: { type: 'object' as const, properties: { economic: assessment, environmental: assessment, social: assessment } }
  } }
} };

@Controller('products')
@ApiQuery({ name: 'economic', required: false, type: Number, example: 0.50, description: 'Enviar los tres pesos juntos.' })
@ApiQuery({ name: 'environmental', required: false, type: Number, example: 0.35 })
@ApiQuery({ name: 'social', required: false, type: Number, example: 0.15 })
@ApiBadRequestResponse({ description: 'Código, identificador o pesos inválidos.' })
@ApiNotFoundResponse({ description: 'Producto o código inexistente.' })
@ApiOkResponse({ schema })
class AnalysisController {
  constructor(private readonly service: AnalysisService) {}

  @Get('barcode/:code/analysis')
  @ApiParam({ name: 'code', example: 'TEST-001' })
  @ApiResponse({ status: 429, description: 'Límite temporal de consultas.' })
  @ApiResponse({ status: 503, description: 'Proveedor temporalmente indisponible.' })
  barcode(@Param('code') code: string, @Query() query: Record<string, unknown>) {
    return this.service.byCode(code, weightsFrom(query));
  }

  @Get(':id/analysis')
  @ApiParam({ name: 'id', example: 'demo-01' })
  detail(@Param('id') id: string, @Query() query: Record<string, unknown>) {
    return this.service.byId(id, weightsFrom(query));
  }
}

@Module({ imports: [DatabaseModule, OpenFoodFactsModule], controllers: [AnalysisController], providers: [AnalysisService] })
export class AnalysisModule {}
