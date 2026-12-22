import { PGlite } from "@electric-sql/pglite";
import { drizzle as drizzleNodePostgres } from "drizzle-orm/node-postgres";
import { drizzle as drizzlePGlite } from "drizzle-orm/pglite";
import pg from "pg";
import furnitureMigration from "../migrations/furniture.sql";
import * as schema from "./schema";

const { Pool } = pg;
const databaseUrl = process.env.DATABASE_URL?.trim();

export const databaseMode = databaseUrl ? "postgres" : "demo-memory";

const pool = databaseUrl ? new Pool({ connectionString: databaseUrl }) : undefined;
const memoryDatabase = databaseUrl ? undefined : new PGlite();
const makeNodeDatabase = (client: pg.Pool) => drizzleNodePostgres(client, { schema });
export const db = (
  pool
    ? makeNodeDatabase(pool)
    : drizzlePGlite(memoryDatabase!, { schema })
) as ReturnType<typeof makeNodeDatabase>;
let schemaReady: Promise<void> | undefined;
export function ensureFurnitureSchema(): Promise<void> {
  if (!schemaReady) {
    schemaReady =
      databaseMode === "postgres"
        ? pool!.query(furnitureMigration).then(() => undefined)
        : memoryDatabase!.exec(furnitureMigration).then(() => undefined);
  }
  return schemaReady;
}

export * from "./schema";
