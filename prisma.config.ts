import "dotenv/config";
import { defineConfig } from "prisma/config";

// The Prisma CLI (migrate, studio, seed) uses Neon's direct (unpooled)
// connection. The app uses the pooled DATABASE_URL — see src/lib/prisma.ts.
// The empty fallback lets `prisma generate` run without a database.
export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
    seed: "tsx prisma/seed.ts",
  },
  datasource: {
    url: process.env.DIRECT_URL ?? "",
  },
});
