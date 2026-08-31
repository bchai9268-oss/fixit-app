import { listPublishedNews } from "../../news";

export async function GET() {
  try {
    const news = (await listPublishedNews(12)).map(({ imageKey, ...item }) => ({ ...item, imageUrl: imageKey ? `/api/news/${encodeURIComponent(item.id)}/image` : null }));
    return Response.json({ news }, { headers: { "Cache-Control": "public, max-age=60" } });
  } catch (error) {
    console.error("Unable to load published news", error);
    return Response.json({ news: [] });
  }
}
