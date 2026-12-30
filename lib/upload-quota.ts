import "server-only";
import { sql } from "drizzle-orm";
import { db } from "./db";
import { uploadQuota } from "./db/schema";

const DAILY_UPLOAD_LIMIT = 20;

/** Atomically reserve one upload token for this UTC day across instances. */
export async function reserveUploadSlot(userId: string): Promise<boolean> {
  const day = new Date().toISOString().slice(0, 10);
  const rows = await db
    .insert(uploadQuota)
    .values({ userId, day, issued: 1 })
    .onConflictDoUpdate({
      target: [uploadQuota.userId, uploadQuota.day],
      set: { issued: sql`${uploadQuota.issued} + 1` },
      setWhere: sql`${uploadQuota.issued} < ${DAILY_UPLOAD_LIMIT}`,
    })
    .returning({ issued: uploadQuota.issued });

  return rows.length > 0;
}
