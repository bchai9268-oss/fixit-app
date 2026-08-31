import { listPublishedNews } from "../../news";

export async function GET() {
  try {
    return Response.json({ news: await listPublishedNews(6) }, { headers: { "Cache-Control": "public, max-age=60" } });
  } catch (error) {
    console.error("Unable to load published news", error);
    return Response.json({ news: [] });
  }
}
