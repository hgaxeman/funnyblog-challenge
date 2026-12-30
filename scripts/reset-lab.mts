import { neon } from "@neondatabase/serverless";

const confirmation = "RESET_LAB_DATA";
const labDatabaseUrl = process.env.LAB_DATABASE_URL;

if (process.env.LAB_RESET_CONFIRMATION !== confirmation) {
  throw new Error(`Set LAB_RESET_CONFIRMATION=${confirmation} to reset lab data.`);
}
if (!labDatabaseUrl || process.env.DATABASE_URL !== labDatabaseUrl) {
  throw new Error("LAB_DATABASE_URL and DATABASE_URL must both name the same lab database.");
}
if (!process.env.ADMIN_EMAIL || !process.env.ADMIN_PASSWORD || process.env.ADMIN_PASSWORD.length < 8) {
  throw new Error("ADMIN_EMAIL and an ADMIN_PASSWORD of at least 8 characters are required.");
}
if (!process.env.BETTER_AUTH_SECRET || !process.env.BETTER_AUTH_URL) {
  throw new Error("BETTER_AUTH_SECRET and BETTER_AUTH_URL are required for reseeding.");
}

const url = new URL(labDatabaseUrl);
if (!["postgres:", "postgresql:"].includes(url.protocol) || !url.hostname || url.pathname.length < 2) {
  throw new Error("LAB_DATABASE_URL must be a PostgreSQL connection URL with a database name.");
}

if (process.argv.includes("--dry-run")) {
  console.log("Lab reset configuration is valid. No data was changed.");
} else {
  const sql = neon(labDatabaseUrl);
  const expectedTables = new Set([
    "account", "category", "comment", "post", "post_like", "rate_limit",
    "session", "upload_quota", "user", "verification",
  ]);
  const tables = await sql`
    SELECT tablename FROM pg_catalog.pg_tables WHERE schemaname = 'public'
  `;
  const actualTables = new Set(tables.map((row) => String(row.tablename)));
  if (actualTables.size !== expectedTables.size ||
      [...expectedTables].some((table) => !actualTables.has(table))) {
    throw new Error("Lab database tables do not match the expected application schema; reset aborted.");
  }

  await sql`
    TRUNCATE TABLE
      "comment", "post_like", "post", "category", "upload_quota",
      "session", "account", "verification", "rate_limit", "user"
    RESTART IDENTITY
  `;
  console.log("Application tables cleared. Run npm run db:seed to restore the initial data.");
}
