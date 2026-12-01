import { Controller, Get, Module } from '@nestjs/common';
import { CatalogModule } from './catalog';
import { AnalysisModule } from './analysis';

@Controller('health')
class HealthController {
  @Get()
  health() { return { process: 'up' }; }
}

@Module({ imports: [CatalogModule, AnalysisModule], controllers: [HealthController] })
export class AppModule {}
