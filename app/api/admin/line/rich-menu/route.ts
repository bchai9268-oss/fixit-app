import { getAdminSession } from "../../../../admin-auth";
import { installDefaultRichMenu } from "../../../../line";

export async function POST(request: Request) {
  if (!(await getAdminSession())) return Response.json({ error: "กรุณาเข้าสู่ระบบแอดมิน" }, { status: 401 });
  const contentType = request.headers.get("content-type") ?? "";
  if (!contentType.startsWith("image/")) return Response.json({ error: "missing-image" }, { status: 400 });
  const imageBytes = await request.arrayBuffer();
  if (imageBytes.byteLength > 5 * 1024 * 1024) return Response.json({ error: "image-too-large" }, { status: 413 });
  const result = await installDefaultRichMenu(new URL(request.url).origin, imageBytes);
  return Response.json(result, { status: result.ok ? 200 : 502 });
}
