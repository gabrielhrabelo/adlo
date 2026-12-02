import 'dotenv/config';
import { defineConfig } from 'prisma/config';

export default defineConfig({
  schema: './src/prisma/schema.prisma',
  migrations: {
    path: './src/prisma/migrations',
  },
  ...(process.env['DATABASE_URL'] && {
    datasource: { url: process.env['DATABASE_URL'] },
  }),
});
