import { getAdminSession } from "../../../admin-auth";
import { createNews } from "../../../news";

export async function POST(request: Request) {
  if (!(await getAdminSession())) return Response.json({ error: "กรุณาเข้าสู่ระบบแอดมิน" }, { status: 401 });
  const body = await request.json() as Record<string, unknown>;
  const title = String(body.title ?? "").trim();
  const summary = String(body.summary ?? "").trim();
  const content = String(body.content ?? "").trim();
  if (!title || !summary || !content || title.length > 160 || summary.length > 300 || content.length > 5000) return Response.json({ error: "กรุณากรอกข้อมูลข่าวให้ครบถ้วน" }, { status: 400 });
  return Response.json({ news: await createNews({ title, summary, content, publish: body.publish === true }) }, { status: 201 });
}
