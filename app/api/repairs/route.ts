import { createRepair } from "../../repairs";
import { calculateRepairEstimate } from "../../repair-pricing";
import { sendLineText } from "../../line";

export async function POST(request: Request) {
  try {
    const body = await request.json() as Record<string, unknown>;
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
    const estimate = calculateRepairEstimate(deviceCategory, symptomCodes);
    const repair = await createRepair({
      name, phone, deviceType, deviceModel, symptoms,
      email: String(body.email ?? "").trim(), note: String(body.note ?? "").trim(), priority: priority as "normal" | "urgent",
      deliveryMethod: deliveryMethod as "store" | "shipping", returnAddress, estimatedMin: estimate.totalMin, estimatedMax: estimate.totalMax,
    });
    try {
      const notification = await sendLineText(`${priority === "urgent" ? "⚡ งานซ่อมด่วนใหม่" : "🔔 งานซ่อมใหม่"}\n#${repair.id}`);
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
