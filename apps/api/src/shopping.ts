import { BadRequestException, Body, Controller, HttpCode, Injectable, Module, NotFoundException, Post, UnprocessableEntityException } from '@nestjs/common';
import { ApiBody, ApiOkResponse, ApiResponse } from '@nestjs/swagger';
import { include } from './catalog';
import { Database, DatabaseModule } from './database';
import { limits, OptimizationLimit, optimizerWeights } from './knapsack';
import { defaults, type Weights } from './scoring';
import { maximumDemandTicks, prepareGroup, quantityTicks, shoppingResult, type Need, type ShoppingRequest } from './shopping-model';

const record = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);
const only = (value: Record<string, unknown>, keys: string[]) => Object.keys(value).every(key => keys.includes(key));
const units = ['g', 'kg', 'ml', 'L', 'unidad'];
function parse(input: unknown): ShoppingRequest {
  if (!record(input) || !only(input, ['budget','weights','needs']) || typeof input.budget !== 'number' ||
      !Number.isInteger(input.budget) || input.budget < 0 || input.budget > limits.budget ||
      !Array.isArray(input.needs) || !input.needs.length || input.needs.length > limits.needs)
    throw new BadRequestException('Indique presupuesto entero de 0 a 500000 CLP y entre 1 y 30 necesidades.');

  let weights: Weights = { ...defaults };
  if (input.weights !== undefined) {
    const w = input.weights;
    if (!record(w) || !only(w, ['economic','environmental','social']) ||
        typeof w.economic !== 'number' || typeof w.environmental !== 'number' || typeof w.social !== 'number')
      throw new BadRequestException('Indique los tres pesos numéricos.');
    weights = { economic: w.economic, environmental: w.environmental, social: w.social };
    try { optimizerWeights(weights); }
    catch (error) { throw new BadRequestException((error as Error).message); }
  }
  const ids = new Set<string>();
  const needs = input.needs.map((row: unknown, index): Need => {
    if (!record(row) || !only(row, ['productId','quantity','unit','required','priority','allowAlternatives']) ||
        typeof row.productId !== 'string' || !/^[a-zA-Z0-9][a-zA-Z0-9_-]{0,79}$/.test(row.productId) ||
        typeof row.quantity !== 'number' || typeof row.unit !== 'string' || !units.includes(row.unit) ||
        typeof row.required !== 'boolean' || typeof row.allowAlternatives !== 'boolean')
      throw new BadRequestException('Necesidad inválida en posición ' + (index + 1));
    const demand = quantityTicks(row.quantity, row.unit);
    if (!demand || demand.ticks > maximumDemandTicks)
      throw new BadRequestException('Cantidad o precisión inválida en posición ' + (index + 1));
    const priority = row.priority ?? 1;
    if (typeof priority !== 'number' || !Number.isInteger(priority) || priority < 1 || priority > 1000 || row.priority === null)
      throw new BadRequestException('La prioridad debe ser entera entre 1 y 1000.');
    if (ids.has(row.productId)) throw new BadRequestException('Producto repetido. Consolide las cantidades en una necesidad.');
    ids.add(row.productId);
    return { productId: row.productId, quantity: row.quantity, unit: row.unit, required: row.required,
      priority, allowAlternatives: row.allowAlternatives };
  });
  return { budget: input.budget, weights, needs };
}

@Injectable()
class ShoppingService {
  constructor(private readonly db: Database) {}
  async optimize(input: ShoppingRequest) {
    const prepared = await this.db.$transaction(async tx => {
      const originalRows = await tx.product.findMany({ where: { id: { in: input.needs.map(need => need.productId) } }, include });
      const originals = new Map(originalRows.map(row => [row.id,row]));
      const seenGroups = new Set<string>();
      const demands = input.needs.map(need => {
        const product = originals.get(need.productId);
        if (!product) throw new NotFoundException('Producto inexistente: ' + need.productId);
        const demand = quantityTicks(need.quantity, need.unit)!;
        const pack = quantityTicks(product.quantity, product.unit);
        if (pack && pack.unit !== demand.unit)
          throw new BadRequestException('Unidad incompatible con ' + need.productId);
        const key = JSON.stringify([product.category, product.group, pack?.unit ?? demand.unit]);
        if (seenGroups.has(key)) throw new BadRequestException('Necesidades de un mismo grupo. Consolide las cantidades.');
        seenGroups.add(key);
        return { need, product, demand };
      });
      const eligible = demands.filter(({ need, product }) => need.allowAlternatives && product.category !== null);
      const peers = eligible.length ? await tx.product.findMany({
        where: { OR: eligible.map(({ product }) => ({ group: product.group, category: product.category,
          classification: product.classification, source: product.source })) },
        include, orderBy: { id: 'asc' }
      }) : [];
      return demands.map(({ need, product, demand }) => prepareGroup(need, product,
        [product, ...peers.filter(peer => peer.id !== product.id)], demand));
    });
    try { return shoppingResult(input, prepared); }
    catch (error) {
      if (!(error instanceof OptimizationLimit)) throw error;
      throw new UnprocessableEntityException(error.message);
    }
  }
}

const str = { type: 'string' } as const;
const num = { type: 'number' } as const;
const int = { type: 'integer' } as const;
const bool = { type: 'boolean' } as const;
const nullable = { ...num, nullable: true };
const strings = { type: 'array', items: str } as const;
const itemFields = { productId: { ...str, example: 'demo-01' }, quantity: { ...num, example: 1 },
  unit: { ...str, enum: units, example: 'kg' }, required: { ...bool, example: true },
  priority: { ...int, minimum: 1, maximum: 1000, default: 1 }, allowAlternatives: { ...bool, example: true } };
const weights = { type: 'object' as const, required: ['economic','environmental','social'], properties: {
  economic: { ...num, example: 0.5 }, environmental: { ...num, example: 0.35 }, social: { ...num, example: 0.15 }
} };
const evidence = { type: 'object' as const, nullable: true, properties: { value: num, source: str, classification: str, method: str } };
export const purchaseSchema = { type: 'object' as const, nullable: true, properties: {
  productId: str, name: str, packages: int, packageQuantity: num, packageUnit: str, requested: num, acquired: num, excess: num,
  unit: str, packagePrice: int, unitPrice: num, cost: int,
  price: { type: 'object' as const, properties: { source: str, observedOn: str, classification: str, currency: str, market: str } },
  environmentalEvidence: evidence, socialEvidence: evidence
} };
const impact = { type: 'object' as const, properties: {
  originalPoints: nullable, optimizedPoints: nullable, differencePoints: nullable,
  originalCoverage: num, optimizedCoverage: num, pairedCoverage: num
} };
const commonResult = { budget: int, weights, classification: str, methodology: str,
  lines: { type: 'array' as const, items: { type: 'object' as const, properties: {
    ...itemFields, name: str, original: purchaseSchema, selected: purchaseSchema
  } } }, originalCost: nullable, minimumBudget: nullable, explanation: str, limitations: strings
};
function outcome<T extends Record<string, unknown>>(properties: T) {
  return { type: 'object' as const, properties, required: Object.keys(properties) };
}
const feasible = outcome({ ...commonResult, status: { ...str, enum: ['feasible'] }, covered: strings, omitted: strings,
  optimizedCost: int, remainingBudget: int, comparableOriginalCost: nullable, saving: nullable, savingPercent: nullable,
  omittedOriginalCost: nullable, optionalPriority: int, objective: weights, utility: num,
  impact: { type: 'object' as const, properties: { environmental: impact, social: impact } },
  evidenceCoverage: { type: 'object' as const, properties: { environmental: num, social: num } },
  diagnostics: { type: 'object' as const, properties: { transitions: int, peakStates: int, retained: int } }
});
const infeasible = outcome({ ...commonResult, status: { ...str, enum: ['infeasible'] }, missing: strings });
const result = { oneOf: [feasible, infeasible] };

@Controller('shopping-lists')
class ShoppingController {
  constructor(private readonly service: ShoppingService) {}
  @Post('optimize')
  @HttpCode(200)
  @ApiBody({ schema: { type: 'object', required: ['budget','needs'], properties: {
    budget: { ...int, minimum: 0, maximum: limits.budget, example: 2000 }, weights,
    needs: { type: 'array', minItems: 1, maxItems: limits.needs, items: { type: 'object',
      required: ['productId','quantity','unit','required','allowAlternatives'], properties: itemFields } }
  } } })
  @ApiOkResponse({ schema: result, description: 'Estado factible o inviable para una solicitud válida.' })
  @ApiResponse({ status: 400, description: 'Entrada inválida o necesidades solapadas.' })
  @ApiResponse({ status: 404, description: 'Producto original inexistente.' })
  @ApiResponse({ status: 413, description: 'Cuerpo superior al límite HTTP.' })
  @ApiResponse({ status: 422, description: 'Instancia superior a los límites de alternativas o cómputo exacto.' })
  optimize(@Body() body: unknown) {
    return this.service.optimize(parse(body));
  }
}
@Module({ imports: [DatabaseModule], controllers: [ShoppingController], providers: [ShoppingService] })
export class ShoppingModule {}
