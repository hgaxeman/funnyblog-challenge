import { neon } from "@neondatabase/serverless";
import { drizzle } from "drizzle-orm/neon-http";
import * as schema from "./schema";

// A placeholder URL keeps imports/builds working before DATABASE_URL is
// configured; real queries will fail loudly until a Neon URL is set.
const connectionString =
  process.env.DATABASE_URL ??
  "postgresql://user:password@localhost:5432/funnyblog";

const sql = neon(connectionString);

export const db = drizzle(sql, { schema });

export type Database = typeof db;
