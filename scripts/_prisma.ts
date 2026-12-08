import dotenv from "dotenv";
dotenv.config({ path: ".env.local" });
dotenv.config();

import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { Pool } from "pg";

const DEFAULT_LOCAL_DATABASE_URL =
  "postgresql://postgres:postgres@localhost:5432/highschool_tutor_local?schema=public";

export interface ScriptPrismaContext {
  prisma: PrismaClient;
  pool: Pool;
  disconnect: () => Promise<void>;
}

/**
 * Creates a self-contained PrismaClient and pg.Pool for container/CLI scripts
 * without importing application source files outside the Docker runtime image.
 */
export function createScriptPrisma(): ScriptPrismaContext {
  const connectionString =
    process.env.DATABASE_URL || DEFAULT_LOCAL_DATABASE_URL;
  const pool = new Pool({ connectionString });
  const adapter = new PrismaPg(pool);
  const prisma = new PrismaClient({ adapter });

  const disconnect = async () => {
    await prisma.$disconnect();
    await pool.end();
  };

  return { prisma, pool, disconnect };
}
