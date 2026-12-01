import { Controller, Get, Module } from '@nestjs/common';
import { CatalogModule } from './catalog';
import { AnalysisModule } from './analysis';
import { ShoppingModule } from './shopping';
import { SubstitutionModule } from './substitution';

@Controller('health')
class HealthController {
  @Get()
  health() { return { process: 'up' }; }
}

@Module({ imports: [CatalogModule, AnalysisModule, ShoppingModule, SubstitutionModule], controllers: [HealthController] })
export class AppModule {}
