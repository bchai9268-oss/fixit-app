import migration from "../drizzle/0008_line_chat_turns.sql?raw";

export type ChatTurn = { question: string; answer: string };

const maxTurns = 3;
const retention = 30 * 60 * 1000;
const initialized = new WeakSet<D1Database>();

// Workers Builds deploys the code, not Drizzle migrations. Bootstrap only this
// additive schema once per binding. Never accept SQL or table names from a request.
export async function ensureLineMemory(db: D1Database) {
  if (initialized.has(db)) return;
  const schema = await db.prepare(
    "SELECT count(*) AS n FROM sqlite_master WHERE tbl_name = 'line_chat_turns' AND name IN ('line_chat_turns','idx_line_chat_recent','idx_line_chat_expiry')"
  ).first<number>("n");
  if (schema !== 3) {
    const [createTable, ...indexes] = migration.split("--> statement-breakpoint");
    // SQLite must be able to resolve the table when it prepares CREATE INDEX.
    await db.prepare(createTable.trim()).run();
    await db.batch(indexes.map(sql => db.prepare(sql.trim())));
  }
  await db.prepare("SELECT id, chat_key, question, answer, created_at FROM line_chat_turns LIMIT 0").all();
  initialized.add(db);
}

// Never include LINE identifiers or request credentials in the conversation.
export async function lineMemory(db: D1Database, userId: string, preview: boolean) {
  const identity = (preview ? "preview:" : "customer:") + userId;
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(identity));
  const key = Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, "0")).join("");

  return {
    async recent(): Promise<ChatTurn[]> {
      const rows = await db.prepare(
        "SELECT question, answer FROM line_chat_turns WHERE chat_key = ? AND created_at > ? ORDER BY id DESC LIMIT ?"
      ).bind(key, Date.now() - retention, maxTurns).all<ChatTurn>();
      return rows.results.reverse();
    },
    async remember({ question, answer }: ChatTurn) {
      const now = Date.now();
      // Append, don't replace a stale copy of the conversation from a different request.
      await db.batch([
        db.prepare("INSERT INTO line_chat_turns (chat_key, question, answer, created_at) VALUES (?, ?, ?, ?)")
          .bind(key, question.slice(0, 320), answer.slice(0, 320), now),
        db.prepare(`DELETE FROM line_chat_turns WHERE chat_key = ? AND id NOT IN (
          SELECT id FROM line_chat_turns WHERE chat_key = ? ORDER BY id DESC LIMIT ?
        )`).bind(key, key, maxTurns),
        db.prepare("DELETE FROM line_chat_turns WHERE created_at <= ?").bind(now - retention),
      ]);
    },
    async clear() {
      await db.prepare("DELETE FROM line_chat_turns WHERE chat_key = ?").bind(key).run();
    },
  };
}
