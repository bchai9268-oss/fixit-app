import { getAdminSession } from "../../../../admin-auth";
import { deleteNews, updateNewsStatus } from "../../../../news";

export async function PATCH(request: Request, { params }: { params: Promise<{ newsId: string }> }) {
  if (!(await getAdminSession())) return Response.json({ error: "กรุณาเข้าสู่ระบบแอดมิน" }, { status: 401 });
  const body = await request.json() as Record<string, unknown>;
  const status = String(body.status ?? "");
  if (!['draft', 'published'].includes(status)) return Response.json({ error: "สถานะไม่ถูกต้อง" }, { status: 400 });
  const { newsId } = await params;
  const news = await updateNewsStatus(decodeURIComponent(newsId), status as "draft" | "published");
  return news ? Response.json({ news }) : Response.json({ error: "ไม่พบข่าว" }, { status: 404 });
}

export async function DELETE(_request: Request, { params }: { params: Promise<{ newsId: string }> }) {
  if (!(await getAdminSession())) return Response.json({ error: "กรุณาเข้าสู่ระบบแอดมิน" }, { status: 401 });
  const { newsId } = await params;
  await deleteNews(decodeURIComponent(newsId));
  return Response.json({ ok: true });
}
