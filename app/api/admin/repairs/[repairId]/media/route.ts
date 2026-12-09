import { getAdminSession } from "../../../../../admin-auth";
import { addRepairMedia, getRepair } from "../../../../../repairs";
import { cloudinaryConfigured, uploadToCloudinary } from "../../../../../cloudinary";

const allowedTypes = new Set(["image/jpeg", "image/png", "image/webp"]);

export async function POST(request: Request, { params }: { params: Promise<{ repairId: string }> }) {
  if (!(await getAdminSession())) return Response.json({ error: "กรุณาเข้าสู่ระบบแอดมิน" }, { status: 401 });
  const { repairId: encodedId } = await params;
  const repairId = decodeURIComponent(encodedId);
  if (!(await getRepair(repairId))) return Response.json({ error: "ไม่พบงานซ่อม" }, { status: 404 });
  if (!cloudinaryConfigured()) return Response.json({ error: "ระบบจัดเก็บรูปภาพยังไม่พร้อมใช้งาน กรุณาตั้งค่า Cloudinary" }, { status: 503 });
  const form = await request.formData();
  const file = form.get("file");
  const kind = String(form.get("kind") ?? "before") as "before" | "after" | "part";
  const caption = String(form.get("caption") ?? "").trim().slice(0, 160) || null;
  if (!(file instanceof File) || file.size <= 0 || !allowedTypes.has(file.type) || file.size > 8 * 1024 * 1024 || !["before", "after", "part"].includes(kind)) {
    return Response.json({ error: "รองรับ JPG, PNG หรือ WebP ขนาดไม่เกิน 8 MB" }, { status: 400 });
  }
  try {
    const uploaded = await uploadToCloudinary(file, `fixit/repairs/${repairId}`);
    const media = await addRepairMedia({ repairId, kind, objectKey: uploaded.secureUrl, originalName: file.name, contentType: file.type, caption });
    return Response.json({ media }, { status: 201 });
  } catch (error) {
    console.error("repair media upload failed", error);
    return Response.json({ error: error instanceof Error ? `อัปโหลดรูปไม่สำเร็จ: ${error.message}` : "อัปโหลดรูปไม่สำเร็จ" }, { status: 502 });
  }
}
