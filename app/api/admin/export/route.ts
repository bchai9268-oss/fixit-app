import { env } from "cloudflare:workers";
import { getAdminSession } from "../../../admin-auth";

function csvCell(value: unknown): string {
  const text = value === null || value === undefined ? "" : String(value);
  return `"${text.replace(/"/g, '""').replace(/\r?\n/g, " ")}"`;
}

export async function GET(request: Request) {
  if (!(await getAdminSession())) return new Response("Unauthorized", { status: 401 });
  if (!env.DB) return Response.json({ error: "ฐานข้อมูลไม่พร้อมใช้งาน" }, { status: 503 });
  const url = new URL(request.url);
  const type = url.searchParams.get("type") === "payments" ? "payments" : "repairs";
  const now = new Date().toISOString().slice(0, 10);
  if (type === "payments") {
    const result = await env.DB.prepare(`SELECT p.id, p.repair_id AS repair_id, c.name AS customer_name, c.phone,
      p.amount, p.method, p.status, p.created_at AS created_at, p.reviewed_at AS reviewed_at
      FROM payments p JOIN repair_jobs j ON j.id = p.repair_id JOIN customers c ON c.id = j.customer_id
      ORDER BY p.created_at DESC`).all<Record<string, unknown>>();
    const headers = ["id", "repair_id", "customer_name", "phone", "amount", "method", "status", "created_at", "reviewed_at"];
    const csv = [headers.map(csvCell).join(","), ...result.results.map(row => headers.map(header => csvCell(row[header])).join(","))].join("\r\n");
    return new Response(`\uFEFF${csv}`, { headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="fixit-payments-${now}.csv"`, "Cache-Control": "private, no-store" } });
  }
  const result = await env.DB.prepare(`SELECT j.id, c.name AS customer_name, c.phone, c.email,
    j.device_type, j.device_model, j.symptoms, j.status, j.priority, j.delivery_method,
    j.estimated_min, j.estimated_max, j.final_price, j.payment_status, j.created_at, j.updated_at
    FROM repair_jobs j JOIN customers c ON c.id = j.customer_id ORDER BY j.updated_at DESC`).all<Record<string, unknown>>();
  const headers = ["id", "customer_name", "phone", "email", "device_type", "device_model", "symptoms", "status", "priority", "delivery_method", "estimated_min", "estimated_max", "final_price", "payment_status", "created_at", "updated_at"];
  const csv = [headers.map(csvCell).join(","), ...result.results.map(row => headers.map(header => csvCell(row[header])).join(","))].join("\r\n");
  return new Response(`\uFEFF${csv}`, { headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="fixit-repairs-${now}.csv"`, "Cache-Control": "private, no-store" } });
}
