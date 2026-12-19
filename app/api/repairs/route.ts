import { createRepair } from "../../repairs";
import { calculateRepairEstimate } from "../../repair-pricing";
import { addRepairMedia, recordNotification } from "../../repairs";
import { sendLineText } from "../../line";
import { cloudinaryConfigured, uploadToCloudinary } from "../../cloudinary";

const allowedPhotoTypes = new Set(["image/jpeg", "image/png", "image/webp"]);
const maxPhotoSize = 8 * 1024 * 1024;

export async function POST(request: Request) {
  try {
    const contentType = request.headers.get("content-type") ?? "";
    let body: Record<string, unknown>;
    let photo: File | null = null;
    if (contentType.includes("multipart/form-data")) {
      const form = await request.formData();
      body = Object.fromEntries(form.entries());
      for (const key of ["symptoms", "symptomCodes"]) {
        const value = body[key];
        try { body[key] = typeof value === "string" ? JSON.parse(value) : []; } catch { body[key] = []; }
      }
      const candidate = form.get("photo");
      photo = candidate instanceof File && candidate.size > 0 ? candidate : null;
    } else {
      body = await request.json() as Record<string, unknown>;
    }
    const name = String(body.name ?? "").trim();
    const phone = String(body.phone ?? "").replace(/\D/g, "");
    const deviceType = String(body.deviceType ?? "").trim();
    const deviceModel = String(body.deviceModel ?? "").trim();
    const symptoms = Array.isArray(body.symptoms) ? body.symptoms.map(String).filter(Boolean) : [];
    const symptomCodes = Array.isArray(body.symptomCodes) ? body.symptomCodes.map(String).filter(Boolean) : [];
    const deviceCategory = String(body.deviceCategory ?? "other");
    const priority = String(body.priority ?? "normal");
    const deliveryMethod = String(body.deliveryMethod ?? "store");
    const returnAddress = String(body.returnAddress ?? "").trim();
    if (!name || phone.length < 9 || !deviceType || !deviceModel || symptoms.length === 0 || symptomCodes.length === 0 || !["normal", "urgent"].includes(priority) || !["store", "shipping"].includes(deliveryMethod) || (deliveryMethod === "shipping" && !returnAddress)) {
      return Response.json({ error: "กรุณากรอกข้อมูลให้ครบถ้วน" }, { status: 400 });
    }
    if (photo && (!allowedPhotoTypes.has(photo.type) || photo.size > maxPhotoSize)) {
      return Response.json({ error: "รูปประกอบต้องเป็น JPG, PNG หรือ WebP ขนาดไม่เกิน 8 MB" }, { status: 400 });
    }
    if (photo && !cloudinaryConfigured()) {
      return Response.json({ error: "ระบบจัดเก็บรูปภาพยังไม่พร้อมใช้งาน กรุณาลองใหม่ภายหลัง" }, { status: 503 });
    }
    const estimate = calculateRepairEstimate(deviceCategory, symptomCodes);
    const repair = await createRepair({
      name, phone, deviceType, deviceModel, symptoms,
      email: String(body.email ?? "").trim(), note: String(body.note ?? "").trim(), priority: priority as "normal" | "urgent",
      deliveryMethod: deliveryMethod as "store" | "shipping", returnAddress, estimatedMin: estimate.totalMin, estimatedMax: estimate.totalMax,
    });
    if (photo) {
      try {
        const uploaded = await uploadToCloudinary(photo, `fixit/repairs/${repair.id}`);
        await addRepairMedia({ repairId: repair.id, kind: "before", objectKey: uploaded.secureUrl, originalName: photo.name.slice(0, 180), contentType: photo.type, caption: "รูปจากลูกค้าก่อนซ่อม" });
      } catch (error) {
        console.error("customer repair photo upload failed", error);
        return Response.json({ repair, warning: "รับแจ้งซ่อมแล้ว แต่รูปประกอบอัปโหลดไม่สำเร็จ" }, { status: 201 });
      }
    }
    try {
      const notification = await sendLineText(`${priority === "urgent" ? "⚡ งานซ่อมด่วนใหม่" : "🔔 งานซ่อมใหม่"}\n#${repair.id}`);
      await recordNotification(repair.id, "line-admin", notification.ok ? "sent" : `failed:${notification.error ?? "unknown"}`);
      if (!notification.ok) console.error("LINE admin notification failed", notification.error);
    } catch (error) {
      console.error("LINE admin notification failed", error);
    }
    return Response.json({ repair }, { status: 201 });
  } catch (error) {
    console.error("create repair failed", error);
    return Response.json({ error: "ไม่สามารถบันทึกงานซ่อมได้ในขณะนี้" }, { status: 500 });
  }
}
