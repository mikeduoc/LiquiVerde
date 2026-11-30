import { Controller, Get, Module } from '@nestjs/common';
import { ApiOkResponse } from '@nestjs/swagger';
import { Database, DatabaseModule } from './database';

@Controller('products')
class CatalogController {
  constructor(private readonly db: Database) {}
  @Get()
  @ApiOkResponse({ description: 'Productos con observaciones de precio CLP y evidencia disponible.' })
  list() {
    return this.db.product.findMany({ include: { prices: { orderBy: { id: 'asc' } }, evidence: { orderBy: { dimension: 'asc' } } }, orderBy: { name: 'asc' } });
  }
}
@Module({ imports: [DatabaseModule], controllers: [CatalogController] })
export class CatalogModule {}
