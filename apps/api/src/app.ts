import { Controller, Get, Module } from '@nestjs/common';
import { CatalogModule } from './catalog';

@Controller('health')
class HealthController {
  @Get()
  health() { return { process: 'up' }; }
}

@Module({ imports: [CatalogModule], controllers: [HealthController] })
export class AppModule {}
