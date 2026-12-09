import { findLatestRepairByLineUserId, linkCustomerLine, getRepair, listRepairs, searchRepair } from "../../../repairs";
import { listPayments } from "../../../payments";
import { isAdminLineUser, replyLineText, verifyLineSignature } from "../../../line";

type LineEvent = { type?: string; replyToken?: string; source?: { userId?: string }; message?: { type?: string; text?: string } };

const statusLabels: Record<string, string> = {
  received: "รับเรื่องแล้ว",
  checking: "กำลังตรวจเช็ก/รออะไหล่",
  repairing: "กำลังซ่อม",
  completed: "ซ่อมเสร็จแล้ว",
};

export async function POST(request: Request) {
  const body = await request.text();
  const signature = request.headers.get("x-line-signature") ?? "";
  if (!(await verifyLineSignature(body, signature))) return new Response("Invalid signature", { status: 401 });

  let payload: { events?: LineEvent[] };
  try {
    payload = JSON.parse(body) as { events?: LineEvent[] };
  } catch {
    return new Response("Invalid JSON", { status: 400 });
  }
  await Promise.all((payload.events ?? []).map(async (event) => {
    if (event.type !== "message" || event.message?.type !== "text" || !event.source?.userId || !event.replyToken) return;
    const text = event.message.text?.trim() ?? "";
    const normalized = text.toLowerCase().replace(/\s+/g, "");
    const siteOrigin = new URL(request.url).origin;
    if (isAdminLineUser(event.source.userId)) {
      try {
        const adminUrl = new URL("/admin", siteOrigin).toString();
        if (["งานใหม่", "แจ้งซ่อม", "งานด่วน"].includes(normalized)) {
          const jobs = (await listRepairs()).filter(job => job.status === "received");
          const ids = jobs.slice(0, 6).map(job => `#${job.id}${job.priority === "urgent" ? " ⚡" : ""}`).join("\n");
          await replyLineText(event.replyToken, `งานใหม่ ${jobs.length} งาน${ids ? `\n${ids}` : "\nไม่มีงานใหม่"}\n\nเปิดจัดการ: ${adminUrl}`);
        } else if (["กำลังซ่อม", "กำลังดำเนินการ", "เช็กสถานะ", "เช็คสถานะ"].includes(normalized)) {
          const jobs = (await listRepairs()).filter(job => job.status === "checking" || job.status === "repairing");
          const ids = jobs.slice(0, 6).map(job => `#${job.id}`).join("\n");
          await replyLineText(event.replyToken, `กำลังดำเนินการ ${jobs.length} งาน${ids ? `\n${ids}` : "\nไม่มีงานค้าง"}\n\nเปิดจัดการ: ${adminUrl}`);
        } else if (["รออนุมัติราคา", "อนุมัติราคา"].includes(normalized)) {
          const jobs = (await listRepairs()).filter(job => job.quote?.status === "pending");
          const ids = jobs.slice(0, 6).map(job => `#${job.id}`).join("\n");
          await replyLineText(event.replyToken, `รอลูกค้าอนุมัติราคา ${jobs.length} งาน${ids ? `\n${ids}` : "\nไม่มีรายการค้าง"}\n\nเปิดจัดการ: ${adminUrl}`);
        } else if (["รอตรวจสลิป", "ชำระเงิน", "ตรวจสลิป"].includes(normalized)) {
          const payments = (await listPayments()).filter(payment => payment.status === "pending");
          const ids = payments.slice(0, 6).map(payment => `#${payment.repairId}`).join("\n");
          await replyLineText(event.replyToken, `รอตรวจหลักฐานชำระเงิน ${payments.length} รายการ${ids ? `\n${ids}` : "\nไม่มีรายการค้าง"}\n\nเปิดจัดการ: ${adminUrl}`);
        } else if (["หน้าแอดมิน", "แอดมิน", "เมนูแอดมิน"].includes(normalized)) {
          await replyLineText(event.replyToken, `เปิดระบบจัดการงานซ่อมแอดมิน\n${adminUrl}`);
        } else {
          await replyLineText(event.replyToken, `เมนูแอดมิน\nพิมพ์: งานใหม่, กำลังซ่อม, รออนุมัติราคา, รอตรวจสลิป หรือ หน้าแอดมิน\n\nเปิดระบบ: ${adminUrl}`);
        }
      } catch (error) {
        console.error("LINE admin menu command failed", error);
        await replyLineText(event.replyToken, "ไม่สามารถโหลดข้อมูลแอดมินได้ กรุณาเปิดหน้าเว็บแอดมินเพื่อตรวจสอบ");
      }
      return;
    }
    if (["แจ้งซ่อม", "แจ้งซ่อมทันที", "repair"].includes(normalized)) {
      await replyLineText(event.replyToken, `เริ่มแจ้งซ่อมกับ FixIt Online ได้ที่นี่\n${new URL("/repair/new?device=phone&from=line", siteOrigin).toString()}\n\nกรอกข้อมูลอุปกรณ์ อาการเสีย และเลือกความเร่งด่วนได้ในหน้าเดียว`);
      return;
    }
    if (["เช็กสถานะ", "เช็คสถานะ", "สถานะ", "track"].includes(normalized)) {
      const linkedRepair = await findLatestRepairByLineUserId(event.source.userId);
      if (linkedRepair) {
        const status = statusLabels[linkedRepair.status] ?? linkedRepair.status;
        const price = linkedRepair.finalPrice ?? linkedRepair.estimatedMin;
        await replyLineText(event.replyToken, `งานซ่อมล่าสุด\n#${linkedRepair.id}\nอุปกรณ์: ${linkedRepair.deviceModel}\nสถานะ: ${status}${price ? `\nราคา: ${price.toLocaleString("th-TH")} บาท` : ""}\nดูรายละเอียด: ${new URL(`/repair/status/${encodeURIComponent(linkedRepair.id)}`, siteOrigin).toString()}`);
        return;
      }
      await replyLineText(event.replyToken, "เช็กสถานะงานซ่อมได้ทันที\nส่งเบอร์โทรหรือรหัสใบส่งซ่อม เช่น\n0812345678\nREP-260812-AB12\n\nหากต้องการรับแจ้งเตือนอัตโนมัติ พิมพ์ LINK รหัสงาน เลขท้ายเบอร์โทร 4 หลัก");
      return;
    }
    if (["ชำระเงิน", "ชำระ", "payment"].includes(normalized)) {
      const linkedRepair = await findLatestRepairByLineUserId(event.source.userId);
      if (!linkedRepair) {
        await replyLineText(event.replyToken, "ยังไม่พบงานที่ผูกกับบัญชี LINE นี้\nกรุณาส่ง LINK รหัสงาน เลขท้ายเบอร์โทร 4 หลักก่อน หรือส่งรหัสใบส่งซ่อมเพื่อค้นหางาน");
        return;
      }
      if (linkedRepair.paymentStatus === "paid") {
        await replyLineText(event.replyToken, `งาน #${linkedRepair.id} ชำระเงินแล้ว ขอบคุณครับ\nดูรายละเอียด: ${new URL(`/repair/status/${encodeURIComponent(linkedRepair.id)}`, siteOrigin).toString()}`);
        return;
      }
      if (!linkedRepair.finalPrice) {
        await replyLineText(event.replyToken, `งาน #${linkedRepair.id} ยังไม่มีราคาสุทธิจากช่าง\nเมื่อประเมินราคาแล้ว ระบบจะแจ้งเตือนผ่าน LINE`);
        return;
      }
      await replyLineText(event.replyToken, `ชำระเงินงาน #${linkedRepair.id} จำนวน ${linkedRepair.finalPrice.toLocaleString("th-TH")} บาท\n${new URL(`/payment?repairId=${encodeURIComponent(linkedRepair.id)}`, siteOrigin).toString()}\n\nระบบจะขอเลขท้ายเบอร์โทร 4 หลักเพื่อยืนยันก่อนส่งสลิป`);
      return;
    }
    if (["ติดต่อร้าน", "ติดต่อ", "contact"].includes(normalized)) {
      await replyLineText(event.replyToken, "ติดต่อ FixIt Online\nโทร 0924400919\nเปิดทุกวัน 08:00–18:00 น.\nบ้านเลขที่ 37 ม.7 ตำบลลาโละ อำเภอรือเสาะ จังหวัดนราธิวาส 96150\nโทรออก: tel:0924400919");
      return;
    }
    const digits = text.replace(/\D/g, "");
    const isPhone = /^\d[\d\s-]{7,13}\d$/.test(text) && digits.length >= 9 && digits.length <= 10;
    const isRepairId = /^REP-\d{6}-[A-Z0-9]{4}$/i.test(text);
    if (isPhone || isRepairId) {
      const repair = await searchRepair(isPhone ? digits : text);
      if (!repair) {
        await replyLineText(event.replyToken, "ไม่พบงานซ่อมจากข้อมูลนี้ กรุณาตรวจสอบเบอร์โทรหรือรหัสใบส่งซ่อมอีกครั้ง");
        return;
      }
      const status = statusLabels[repair.status] ?? repair.status;
      const price = repair.finalPrice ?? repair.estimatedMin;
      const statusUrl = new URL(`/repair/status/${encodeURIComponent(repair.id)}`, request.url).toString();
      if (isPhone) await linkCustomerLine(repair.customerId, event.source.userId);
      await replyLineText(event.replyToken, `พบงานซ่อมล่าสุด\n#${repair.id}\nอุปกรณ์: ${repair.deviceModel}\nสถานะ: ${status}${price ? `\nราคา: ${price.toLocaleString("th-TH")} บาท` : ""}\nดูรายละเอียด: ${statusUrl}${isPhone ? "\n\nเชื่อมบัญชี LINE แล้ว ครั้งต่อไปกดเช็กสถานะได้เลย" : `\n\nรับแจ้งเตือนอัตโนมัติ ส่ง: LINK ${repair.id} ตามด้วยเลขท้ายเบอร์โทร 4 หลัก`}`);
      return;
    }
    const match = text.match(/^(?:LINK|ผูก)\s+(REP-[A-Z0-9-]+)\s+(\d{4})$/i);
    if (!match) {
      await replyLineText(event.replyToken, "เช็กสถานะ: พิมพ์เบอร์โทรหรือรหัสใบส่งซ่อม\nตัวอย่าง: 0812345678 หรือ REP-260812-AB12\n\nรับแจ้งเตือนอัตโนมัติ: LINK รหัสงาน เลขท้ายเบอร์โทร 4 หลัก");
      return;
    }
    const repair = await getRepair(match[1]);
    if (!repair || !repair.phone.replace(/\D/g, "").endsWith(match[2])) {
      await replyLineText(event.replyToken, "ข้อมูลไม่ถูกต้อง กรุณาตรวจสอบรหัสงานและเลขท้ายเบอร์โทร / Verification failed");
      return;
    }
    await linkCustomerLine(repair.customerId, event.source.userId);
    await replyLineText(event.replyToken, `เชื่อมต่อ LINE กับงาน #${repair.id} สำเร็จแล้ว\nLINE linked to repair #${repair.id}`);
  }));
  return new Response("OK");
}
