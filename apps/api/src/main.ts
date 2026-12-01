import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { SwaggerModule, DocumentBuilder } from '@nestjs/swagger';
import { AppModule } from './app';
import { settings } from './config';

async function start() {
  const { host, port, swaggerEnabled } = settings();
  const app = await NestFactory.create(AppModule);
  app.setGlobalPrefix('api');
  app.enableShutdownHooks();
  if (swaggerEnabled) {
    const spec = new DocumentBuilder().setTitle('LiquiVerde').setVersion('1').build();
    SwaggerModule.setup('api/docs', app, SwaggerModule.createDocument(app, spec));
  }
  await app.listen(port, host);
}
void start();
