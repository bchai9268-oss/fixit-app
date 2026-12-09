import { env } from "cloudflare:workers";
import { getAdminSession } from "../../../../../admin-auth";
import { getNews } from "../../../../../news";

export async function GET(_request: Request, { params }: { params: Promise<{ newsId: string }> }) {
  if (!(await getAdminSession())) return new Response("Unauthorized", { status: 401 });
  const { newsId } = await params;
  const news = await getNews(decodeURIComponent(newsId));
  if (!news?.imageKey) return new Response("Not found", { status: 404 });
  if (news.imageKey.startsWith("https://res.cloudinary.com/")) return Response.redirect(news.imageKey, 302);
  if (!env.UPLOADS) return new Response("Not found", { status: 404 });
  const image = await env.UPLOADS.get(news.imageKey);
  if (!image) return new Response("Not found", { status: 404 });
  return new Response(image.body, { headers: { "Content-Type": image.httpMetadata?.contentType ?? "image/jpeg", "Cache-Control": "private, max-age=3600" } });
}
