import { Controller, Get, Module } from '@nestjs/common';
import { ApiOkResponse } from '@nestjs/swagger';
import { CatalogModule } from './catalog';
import { AnalysisModule } from './analysis';
import { ShoppingModule } from './shopping';
import { SubstitutionModule } from './substitution';
import { ComparisonModule } from './comparison';

@Controller('health')
class HealthController {
  @Get()
  @ApiOkResponse({ schema: { type: 'object', required: ['process'], properties: {
    process: { type: 'string', enum: ['up'], example: 'up' }
  } } })
  health() { return { process: 'up' }; }
}

@Module({ imports: [CatalogModule, AnalysisModule, ShoppingModule, SubstitutionModule, ComparisonModule], controllers: [HealthController] })
export class AppModule {}
