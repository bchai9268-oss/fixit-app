import { getAdminSession } from "../../../admin-auth";
import { createNews } from "../../../news";
import { env } from "cloudflare:workers";

const allowedTypes = new Set(["image/jpeg", "image/png", "image/webp"]);

export async function POST(request: Request) {
  if (!(await getAdminSession())) return Response.json({ error: "กรุณาเข้าสู่ระบบแอดมิน" }, { status: 401 });
  const body = await request.formData();
  const title = String(body.get("title") ?? "").trim();
  const summary = String(body.get("summary") ?? "").trim();
  const content = String(body.get("content") ?? "").trim();
  if (!title || !summary || !content || title.length > 160 || summary.length > 300 || content.length > 5000) return Response.json({ error: "กรุณากรอกข้อมูลข่าวให้ครบถ้วน" }, { status: 400 });
  const image = body.get("image");
  if (image instanceof File && image.size > 0 && (!allowedTypes.has(image.type) || image.size > 5 * 1024 * 1024)) return Response.json({ error: "รองรับรูป JPG, PNG หรือ WebP ขนาดไม่เกิน 5 MB" }, { status: 400 });
  let imageKey: string | null = null;
  try {
    if (image instanceof File && image.size > 0) {
      if (!env.UPLOADS) return Response.json({ error: "พื้นที่เก็บรูปยังไม่พร้อมใช้งาน" }, { status: 503 });
      imageKey = `news/${crypto.randomUUID()}`;
      await env.UPLOADS.put(imageKey, image.stream(), { httpMetadata: { contentType: image.type }, customMetadata: { originalName: image.name } });
    }
    const news = await createNews({ title, summary, content, publish: body.get("publish") === "on", imageKey });
    return Response.json({ news }, { status: 201 });
  } catch (error) {
    if (imageKey && env.UPLOADS) await env.UPLOADS.delete(imageKey);
    throw error;
  }
}
