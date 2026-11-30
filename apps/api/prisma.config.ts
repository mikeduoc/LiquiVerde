import { defineConfig } from 'prisma/config';
import { settings } from './src/config';

export default defineConfig({
  schema: 'prisma/schema.prisma',
  datasource: { url: 'file:' + settings().file.replaceAll('\\', '/') }
});
