import { env } from "cloudflare:workers";
import { getAdminSession } from "../../../admin-auth";

const TABLES = ["admin_users", "customers", "repair_jobs", "repair_status_history", "notification_logs", "payments", "repair_media", "repair_parts", "repair_quotes", "warranties", "reviews", "news_posts"] as const;

export async function GET() {
  if (!(await getAdminSession())) return new Response("Unauthorized", { status: 401 });
  if (!env.DB) return Response.json({ error: "ฐานข้อมูลไม่พร้อมใช้งาน" }, { status: 503 });
  const tables: Record<string, unknown[]> = {};
  for (const table of TABLES) {
    const result = await env.DB.prepare(`SELECT * FROM ${table}`).all<Record<string, unknown>>();
    tables[table] = result.results;
  }
  const payload = JSON.stringify({ version: 1, exportedAt: new Date().toISOString(), tables });
  const date = new Date().toISOString().replace(/[:.]/g, "-");
  return new Response(payload, { headers: { "Content-Type": "application/json; charset=utf-8", "Content-Disposition": `attachment; filename="fixit-d1-backup-${date}.json"`, "Cache-Control": "private, no-store" } });
}

export async function POST(request: Request) {
  if (!(await getAdminSession())) return Response.json({ error: "Unauthorized" }, { status: 401 });
  if (!env.DB) return Response.json({ error: "ฐานข้อมูลไม่พร้อมใช้งาน" }, { status: 503 });
  const body = await request.json().catch(() => null) as { confirm?: string; version?: number; tables?: Record<string, unknown> } | null;
  if (!body || body.confirm !== "RESTORE_FIXIT_DB" || body.version !== 1 || !body.tables || JSON.stringify(body).length > 10 * 1024 * 1024) {
    return Response.json({ error: "ต้องยืนยัน RESTORE_FIXIT_DB และใช้ไฟล์สำรองเวอร์ชัน 1 ขนาดไม่เกิน 10 MB" }, { status: 400 });
  }
  const statements = [];
  for (const table of [...TABLES].reverse()) statements.push(env.DB.prepare(`DELETE FROM ${table}`));
  await env.DB.batch(statements);
  for (const table of TABLES) {
    const rows = body.tables[table];
    if (!Array.isArray(rows) || rows.length === 0) continue;
    const info = await env.DB.prepare(`PRAGMA table_info(${table})`).all<{ name: string }>();
    const columns = info.results.map(column => column.name).filter(name => /^[a-z_]+$/.test(name));
    if (columns.length === 0) continue;
    for (let index = 0; index < rows.length; index += 50) {
      const batch = rows.slice(index, index + 50).map(row => {
        const record = row as Record<string, unknown>;
        const placeholders = columns.map(() => "?").join(", ");
        return env.DB!.prepare(`INSERT INTO ${table} (${columns.join(", ")}) VALUES (${placeholders})`).bind(...columns.map(column => record[column] ?? null));
      });
      await env.DB.batch(batch);
    }
  }
  return Response.json({ ok: true });
}
