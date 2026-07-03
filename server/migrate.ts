import { db } from "./db";
import { sql } from "drizzle-orm";

/**
 * Creates hi_sessions table if it doesn't exist.
 * Called at server startup so the VM never needs a manual db:push
 * after this table was added.
 */
export async function ensureTables(): Promise<void> {
  try {
    await db.execute(sql`
      CREATE TABLE IF NOT EXISTS hi_sessions (
        id                 TEXT PRIMARY KEY,
        workflow_count     INTEGER NOT NULL DEFAULT 0,
        avg_turns_per_step REAL    NOT NULL DEFAULT 5.0,
        trust_mode         TEXT    NOT NULL DEFAULT 'collaborative',
        scaffold_level     TEXT    NOT NULL DEFAULT 'detailed',
        session_context    TEXT    NOT NULL DEFAULT '',
        created_at         TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at         TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
      )
    `);
    console.log("[migrate] hi_sessions table ready");
  } catch (err) {
    console.warn("[migrate] ensureTables warning:", err instanceof Error ? err.message : String(err));
  }
}
