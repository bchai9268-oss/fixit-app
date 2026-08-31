import { env } from "cloudflare:workers";

export type NewsPost = {
  id: string;
  title: string;
  summary: string;
  content: string;
  status: "draft" | "published";
  createdAt: number;
  updatedAt: number;
  publishedAt: number | null;
};

function db() {
  if (!env.DB) throw new Error("News database is unavailable");
  return env.DB;
}

export async function listNews(): Promise<NewsPost[]> {
  const rows = await db().prepare("SELECT id, title, summary, content, status, created_at AS createdAt, updated_at AS updatedAt, published_at AS publishedAt FROM news_posts ORDER BY created_at DESC LIMIT 100").all<NewsPost>();
  return rows.results;
}

export async function listPublishedNews(limit = 6): Promise<NewsPost[]> {
  const rows = await db().prepare("SELECT id, title, summary, content, status, created_at AS createdAt, updated_at AS updatedAt, published_at AS publishedAt FROM news_posts WHERE status = 'published' ORDER BY published_at DESC LIMIT ?")
    .bind(Math.max(1, Math.min(12, limit))).all<NewsPost>();
  return rows.results;
}

export async function createNews(input: { title: string; summary: string; content: string; publish: boolean }): Promise<NewsPost> {
  const id = crypto.randomUUID();
  const now = Math.floor(Date.now() / 1000);
  const status = input.publish ? "published" : "draft";
  await db().prepare("INSERT INTO news_posts (id, title, summary, content, status, created_at, updated_at, published_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)")
    .bind(id, input.title, input.summary, input.content, status, now, now, input.publish ? now : null).run();
  return (await db().prepare("SELECT id, title, summary, content, status, created_at AS createdAt, updated_at AS updatedAt, published_at AS publishedAt FROM news_posts WHERE id = ? LIMIT 1").bind(id).first<NewsPost>())!;
}

export async function updateNewsStatus(id: string, status: "draft" | "published"): Promise<NewsPost | null> {
  const now = Math.floor(Date.now() / 1000);
  await db().prepare("UPDATE news_posts SET status = ?, published_at = CASE WHEN ? = 'published' THEN COALESCE(published_at, ?) ELSE NULL END, updated_at = ? WHERE id = ?")
    .bind(status, status, now, now, id).run();
  return db().prepare("SELECT id, title, summary, content, status, created_at AS createdAt, updated_at AS updatedAt, published_at AS publishedAt FROM news_posts WHERE id = ? LIMIT 1").bind(id).first<NewsPost>();
}

export async function deleteNews(id: string): Promise<void> {
  await db().prepare("DELETE FROM news_posts WHERE id = ?").bind(id).run();
}
