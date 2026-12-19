import { getAdminSession } from "../../../../admin-auth";
import { recordNotification, repairStatuses, updateRepairStatus } from "../../../../repairs";
import { notifyRepairStatus, sendLineText } from "../../../../line";

export async function PATCH(request: Request, { params }: { params: Promise<{ repairId: string }> }) {
  if (!(await getAdminSession())) return Response.json({ error: "กรุณาเข้าสู่ระบบแอดมิน" }, { status: 401 });
  const body = await request.json() as { status?: string; note?: string };
  if (!body.status || !repairStatuses.includes(body.status as (typeof repairStatuses)[number])) {
    return Response.json({ error: "สถานะไม่ถูกต้อง" }, { status: 400 });
  }
  try {
    const { repairId } = await params;
    const repair = await updateRepairStatus(decodeURIComponent(repairId), body.status as (typeof repairStatuses)[number], body.note);
    if (repair?.lineUserId) {
      try {
        const notification = await notifyRepairStatus(repair);
        await recordNotification(repair.id, "line", notification.ok ? "sent" : `failed:${notification.error ?? "unknown"}`);
      } catch (notificationError) {
        console.error("LINE status notification failed", notificationError);
      }
    }
    if (repair?.status === "completed") {
      try {
        const notification = await sendLineText(`🎉 งานซ่อมเสร็จแล้ว\n#${repair.id}`);
        await recordNotification(repair.id, "line-admin", notification.ok ? "sent" : `failed:${notification.error ?? "unknown"}`);
        if (!notification.ok) console.error("LINE admin completion notification failed", notification.error);
      } catch (error) {
        console.error("LINE admin completion notification failed", error);
      }
    }
    return repair ? Response.json({ repair }) : Response.json({ error: "ไม่พบงานซ่อม" }, { status: 404 });
  } catch (error) {
    console.error("update repair status failed", error);
    return Response.json({ error: "ไม่สามารถอัปเดตสถานะได้" }, { status: 500 });
  }
}
