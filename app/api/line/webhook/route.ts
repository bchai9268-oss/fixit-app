import { env, waitUntil } from "cloudflare:workers";
import { assistantReply, statusSummary } from "../../../line-assistant";
import { ensureLineMemory, lineMemory } from "../../../line-memory";
import { findLatestRepairByLineUserId, linkCustomerLine, getRepair, listRepairs, searchRepair } from "../../../repairs";
import { listPayments } from "../../../payments";
import { isAdminLineUser, replyLineText, verifyLineSignature } from "../../../line";

type LineEvent = { type?: string; replyToken?: string; source?: { type?: string; userId?: string }; message?: { type?: string; text?: string } };

// Deployment readiness only. Don't fetch chat rows, call inference or send LINE messages.
export async function GET() {
  const memory = env.DB ? await ensureLineMemory(env.DB).then(() => true, () => false) : false;
  const ai = env.LINE_AI_ENABLED !== "0" && typeof env.AI?.run === "function";
  const searchConfigured = ai && Boolean(env.TAVILY_API_KEY?.trim());
  return Response.json({ memory, ai, searchConfigured }, {
    status: memory && ai ? 200 : 503,
    headers: { "Cache-Control": "no-store" },
  });
}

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
  if (!Array.isArray(payload?.events)) return new Response("Invalid events", { status: 400 });
  const origin = new URL(request.url).origin;
  // LINE may batch follow-ups. Keep each sender's turns in order within this delivery.
  const senders = new Map<string, Promise<void>>();
  for (const event of payload.events) {
    if (event.type !== "message" || event.source?.type !== "user" || event.message?.type !== "text" ||
        !event.source.userId || !event.replyToken || typeof event.message.text !== "string") continue;
    const userId = event.source.userId;
    const text = event.message.text.trim();
    const token = event.replyToken;
    const task = (senders.get(userId) ?? Promise.resolve())
      .then(() => handleMessage(text, userId, token, origin))
      .catch(() => console.error("LINE message processing failed"));
    senders.set(userId, task);
  }
  if (senders.size) waitUntil(Promise.all(senders.values()));
  return new Response("OK");
}

async function handleMessage(text: string, userId: string, replyToken: string, siteOrigin: string) {
  const normalized = text.toLowerCase().replace(/\s+/g, "");
  const admin = isAdminLineUser(userId);
  const preview = admin ? text.match(/^ai(?:\s+([\s\S]+))?$/i) : null;
  if (admin && !preview) {
    try {
      const adminUrl = new URL("/admin", siteOrigin).toString();
      if (["งานใหม่", "แจ้งซ่อม", "งานด่วน"].includes(normalized)) {
        const jobs = (await listRepairs()).filter(job => job.status === "received");
        const ids = jobs.slice(0, 6).map(job => `#${job.id}${job.priority === "urgent" ? " ⚡" : ""}`).join("\n");
        await replyLineText(replyToken, `งานใหม่ ${jobs.length} งาน${ids ? `\n${ids}` : "\nไม่มีงานใหม่"}\n\nเปิดจัดการ: ${adminUrl}`);
      } else if (["กำลังซ่อม", "กำลังดำเนินการ", "เช็กสถานะ", "เช็คสถานะ"].includes(normalized)) {
        const jobs = (await listRepairs()).filter(job => job.status === "checking" || job.status === "repairing");
        const ids = jobs.slice(0, 6).map(job => `#${job.id}`).join("\n");
        await replyLineText(replyToken, `กำลังดำเนินการ ${jobs.length} งาน${ids ? `\n${ids}` : "\nไม่มีงานค้าง"}\n\nเปิดจัดการ: ${adminUrl}`);
      } else if (["รอตรวจสลิป", "ชำระเงิน", "ตรวจสลิป"].includes(normalized)) {
        const payments = (await listPayments()).filter(payment => payment.status === "pending");
        const ids = payments.slice(0, 6).map(payment => `#${payment.repairId}`).join("\n");
        await replyLineText(replyToken, `รอตรวจหลักฐานชำระเงิน ${payments.length} รายการ${ids ? `\n${ids}` : "\nไม่มีรายการค้าง"}\n\nเปิดจัดการ: ${adminUrl}`);
      } else if (["หน้าแอดมิน", "แอดมิน", "เมนูแอดมิน"].includes(normalized)) {
        await replyLineText(replyToken, `เปิดระบบจัดการงานซ่อมแอดมิน\n${adminUrl}`);
      } else {
        await replyLineText(replyToken, `เมนูแอดมิน\nพิมพ์: งานใหม่, กำลังซ่อม, รอตรวจสลิป หรือ หน้าแอดมิน\nทดลองบอท: AI ตามด้วยคำถาม เช่น AI มือถือจอแตกซ่อมเท่าไหร่\n\nเปิดระบบ: ${adminUrl}`);
      }
    } catch (error) {
      console.error("LINE admin menu command failed", error);
      await replyLineText(replyToken, "ไม่สามารถโหลดข้อมูลแอดมินได้ กรุณาเปิดหน้าเว็บแอดมินเพื่อตรวจสอบ");
    }
    return;
  }
  if (!admin) {
    const digits = text.replace(/\D/g, "");
    const isPhone = /^\d[\d\s-]{7,13}\d$/.test(text) && digits.length >= 9 && digits.length <= 10;
    const isRepairId = /^REP-\d{6}-[A-Z0-9]{4}$/i.test(text);
    if (isPhone || isRepairId) {
      const repair = await searchRepair(isPhone ? digits : text);
      if (!repair) {
        await replyLineText(replyToken, "ไม่พบงานซ่อมจากข้อมูลนี้ กรุณาตรวจสอบเบอร์โทรหรือรหัสใบส่งซ่อมอีกครั้ง");
        return;
      }
      if (repair.lineUserId && repair.lineUserId !== userId) {
        await replyLineText(replyToken, "ไม่สามารถดูงานนี้จากบัญชี LINE นี้ได้ กรุณาติดต่อร้านเพื่อยืนยันข้อมูล");
        return;
      }
      if (isPhone && !repair.lineUserId) await linkCustomerLine(repair.customerId, userId);
      const hint = isPhone || repair.lineUserId ? "เชื่อมบัญชี LINE แล้ว ครั้งต่อไปกดเช็กสถานะได้เลย" : `รับแจ้งเตือนอัตโนมัติ ส่ง: LINK ${repair.id} ตามด้วยเลขท้ายเบอร์โทร 4 หลัก`;
      await replyLineText(replyToken, `พบงานซ่อมล่าสุด\n${statusSummary(repair, siteOrigin)}\n\n${hint}`);
      return;
    }
    const match = text.match(/^(?:LINK|ผูก)\s+(REP-[A-Z0-9-]+)\s+(\d{4})$/i);
    if (match) {
      const repair = await getRepair(match[1]);
      if (!repair || (repair.lineUserId && repair.lineUserId !== userId) || !repair.phone.replace(/\D/g, "").endsWith(match[2])) {
        await replyLineText(replyToken, "ไม่สามารถเชื่อมบัญชีได้ กรุณาตรวจสอบรหัสงานและเลขท้ายเบอร์โทร หรือติดต่อร้าน");
        return;
      }
      await linkCustomerLine(repair.customerId, userId);
      await replyLineText(replyToken, `เชื่อมต่อ LINE กับงาน #${repair.id} สำเร็จแล้ว\nLINE linked to repair #${repair.id}`);
      return;
    }
  }

  const question = preview ? preview[1] || "สวัสดี" : text;
  const db = env.DB;
  const memory = db ? await ensureLineMemory(db)
    .then(() => lineMemory(db, userId, Boolean(preview)))
    .catch(() => {
      console.warn("LINE chat storage unavailable");
      return undefined;
    }) : undefined;
  if (/^(เริ่มใหม่|ล้างความจำ|ล้างบทสนทนา|reset)$/i.test(question)) {
    const cleared = await memory?.clear().then(() => true, () => false);
    await replyLineText(replyToken, cleared
      ? "เริ่มคุยใหม่ได้เลยครับ ผมล้างความจำของแชทนี้แล้ว ข้อมูลงานซ่อมยังอยู่เหมือนเดิม"
      : "ล้างความจำแชทไม่ได้ในตอนนี้ครับ ลองอีกครั้งภายหลังนะครับ");
    return;
  }
  const reply = await assistantReply(question, {
    origin: siteOrigin,
    ai: env.LINE_AI_ENABLED === "0" ? undefined : env.AI,
    searchKey: env.TAVILY_API_KEY?.trim(),
    recent: memory?.recent,
    latest: () => findLatestRepairByLineUserId(userId),
    preview: Boolean(preview),
  }).catch(() => ({ text: "ตอนนี้ยังตรวจสอบข้อมูลไม่ได้ครับ กรุณาลองอีกครั้งหรือติดต่อร้าน", suggestions: ["ติดต่อร้าน"] }));
  if (!await replyLineText(replyToken, reply.text, reply.suggestions)) {
    console.error("LINE assistant reply failed");
  } else if (memory && "turn" in reply && reply.turn) {
    await memory.remember(reply.turn).catch(() => console.warn("LINE chat memory write failed"));
  }
}
