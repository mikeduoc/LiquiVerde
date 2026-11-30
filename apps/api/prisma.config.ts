import { defineConfig } from 'prisma/config';
import { config } from 'dotenv';
config({ path: '../../.env', quiet: true });
export default defineConfig({ schema: 'prisma/schema.prisma' });
