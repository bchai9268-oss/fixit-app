import { env } from "cloudflare:workers";
import { getPublishedNews } from "../../../../news";

export async function GET(_request: Request, { params }: { params: Promise<{ newsId: string }> }) {
  const { newsId } = await params;
  const news = await getPublishedNews(decodeURIComponent(newsId));
  if (!news?.imageKey) return new Response("Not found", { status: 404 });
  if (news.imageKey.startsWith("https://res.cloudinary.com/")) return Response.redirect(news.imageKey, 302);
  if (!env.UPLOADS) return new Response("Not found", { status: 404 });
  const image = await env.UPLOADS.get(news.imageKey);
  if (!image) return new Response("Not found", { status: 404 });
  return new Response(image.body, { headers: { "Content-Type": image.httpMetadata?.contentType ?? "image/jpeg", "Cache-Control": "public, max-age=86400" } });
}
