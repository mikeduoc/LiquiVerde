import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { SwaggerModule, DocumentBuilder } from '@nestjs/swagger';
import { AppModule } from './app';
import { settings } from './config';

async function start() {
  const { port } = settings();
  const app = await NestFactory.create(AppModule);
  app.setGlobalPrefix('api');
  app.enableShutdownHooks();
  const spec = new DocumentBuilder().setTitle('LiquiVerde').setVersion('1').build();
  SwaggerModule.setup('api/docs', app, SwaggerModule.createDocument(app, spec));
  await app.listen(port, '127.0.0.1');
}
void start();
