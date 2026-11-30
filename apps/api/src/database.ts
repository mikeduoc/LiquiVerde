import { Injectable, Module, OnModuleDestroy } from '@nestjs/common';
import { PrismaClient } from '@prisma/client';
import { PrismaLibSQL } from '@prisma/adapter-libsql';
import { settings } from './config';

@Injectable()
export class Database extends PrismaClient implements OnModuleDestroy {
  constructor() {
    super({ adapter: new PrismaLibSQL({ url: settings().url }) });
  }
  async onModuleDestroy() { await this.$disconnect(); }
}

@Module({ providers: [Database], exports: [Database] })
export class DatabaseModule {}
