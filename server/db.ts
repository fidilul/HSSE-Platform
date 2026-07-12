import { drizzle } from "drizzle-orm/node-postgres";
import pg from "pg";
import * as schema from "@shared/schema";

const { Pool } = pg;

const databaseUrl = process.env.DATABASE_URL;

export const pool = databaseUrl ? new Pool({ connectionString: databaseUrl }) : undefined;
export const db = (databaseUrl ? drizzle(pool!, { schema }) : undefined) as ReturnType<typeof drizzle>;
