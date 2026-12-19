import { env } from "cloudflare:workers";

export type LineConnection = {
  tokenConfigured: boolean;
  connected: boolean;
  recipientConfigured: boolean;
  displayName?: string;
  basicId?: string;
  error?: string;
};

function channelToken(): string {
  return typeof env.LINE_CHANNEL_ACCESS_TOKEN === "string" ? env.LINE_CHANNEL_ACCESS_TOKEN.trim() : "";
}

function defaultRecipient(): string {
  return typeof env.LINE_DEFAULT_RECIPIENT === "string" ? env.LINE_DEFAULT_RECIPIENT.trim() : "";
}

function channelSecret(): string {
  return typeof env.LINE_CHANNEL_SECRET === "string" ? env.LINE_CHANNEL_SECRET.trim() : "";
}

export async function getLineConnection(): Promise<LineConnection> {
  const token = channelToken();
  const recipientConfigured = Boolean(defaultRecipient());
  if (!token) return { tokenConfigured: false, connected: false, recipientConfigured };
  try {
    const response = await fetch("https://api.line.me/v2/bot/info", { headers: { Authorization: `Bearer ${token}` } });
    if (!response.ok) return { tokenConfigured: true, connected: false, recipientConfigured, error: `LINE API ${response.status}` };
    const profile = await response.json() as { displayName?: string; basicId?: string };
    return { tokenConfigured: true, connected: true, recipientConfigured, displayName: profile.displayName, basicId: profile.basicId };
  } catch {
    return { tokenConfigured: true, connected: false, recipientConfigured, error: "ไม่สามารถติดต่อ LINE API ได้" };
  }
}

export async function sendLineText(text: string): Promise<{ ok: boolean; error?: string }> {
  const to = defaultRecipient();
  if (!to) return { ok: false, error: "missing-recipient" };
  return sendLineTextTo(to, text);
}

export async function sendLineTextTo(to: string, text: string): Promise<{ ok: boolean; error?: string }> {
  const token = channelToken();
  if (!token) return { ok: false, error: "missing-token" };
  const response = await fetch("https://api.line.me/v2/bot/message/push", {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify({ to, messages: [{ type: "text", text: text.slice(0, 5000) }] }),
  });
  if (response.ok) return { ok: true };
  const detail = (await response.text()).slice(0, 300);
  return { ok: false, error: `LINE API ${response.status}${detail ? ` ${detail}` : ""}` };
}

export function isAdminLineUser(userId: string): boolean {
  return Boolean(userId && defaultRecipient() && userId === defaultRecipient());
}

export async function replyLineText(replyToken: string, text: string, suggestions: string[] = []): Promise<boolean> {
  const token = channelToken();
  if (!token) return false;
  const quickReply = suggestions.length ? {
    items: suggestions.map(label => ({ type: "action", action: { type: "message", label, text: label } })),
  } : undefined;
  const response = await fetch("https://api.line.me/v2/bot/message/reply", {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify({ replyToken, messages: [{ type: "text", text: text.slice(0, 5000), quickReply }] }),
  });
  return response.ok;
}

function decodeBase64(value: string): Uint8Array {
  return Uint8Array.from(atob(value), (character) => character.charCodeAt(0));
}

export async function verifyLineSignature(body: string, signature: string): Promise<boolean> {
  const secret = channelSecret();
  if (!secret || !signature) return false;
  try {
    const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["verify"]);
    return crypto.subtle.verify("HMAC", key, decodeBase64(signature).buffer as ArrayBuffer, new TextEncoder().encode(body));
  } catch {
    return false;
  }
}

const statusMessages: Record<string, string> = {
  received: "ร้านได้รับเรื่องซ่อมแล้ว / Repair request received",
  checking: "ช่างกำลังตรวจเช็กอุปกรณ์ / Device inspection in progress",
  repairing: "อุปกรณ์กำลังซ่อม / Repair in progress",
  completed: "งานซ่อมเสร็จสิ้นแล้ว / Repair completed",
};

export async function notifyRepairStatus(repair: { id: string; deviceModel: string; status: string; lineUserId: string | null }, origin?: string, note?: string) {
  if (!repair.lineUserId) return { ok: false, error: "not-linked" };
  const status = statusMessages[repair.status] ?? repair.status;
  const detail = note?.trim() ? `\nรายละเอียด: ${note.trim().slice(0, 500)}` : "";
  const statusUrl = origin ? `\nดูรายละเอียด: ${new URL(`/repair/status/${encodeURIComponent(repair.id)}`, origin).toString()}` : "";
  return sendLineTextTo(repair.lineUserId, `🔔 อัปเดตงานซ่อม\n#${repair.id}\n${repair.deviceModel}\nสถานะใหม่: ${status}${detail}${statusUrl}`);
}

export async function installDefaultRichMenu(origin: string, imageBytes?: ArrayBuffer): Promise<{ ok: boolean; error?: string; richMenuId?: string }> {
  // The previous customer-menu path used env.ASSETS.fetch; the dashboard now uploads bytes directly.
  const token = channelToken();
  if (!token) return { ok: false, error: "missing-token" };
  const headers = { Authorization: `Bearer ${token}`, "Content-Type": "application/json" };
  const width = 1920;
  const height = 819;
  const cellWidths = [480, 480, 480, 480];
  let x = 0;
  const areas = cellWidths.map((cellWidth, index) => {
    const menuCommands = ["แจ้งซ่อม", "เช็กสถานะ", "ชำระเงิน", "ติดต่อร้าน"];
    const actions = [
      { type: "uri", label: menuCommands[index], uri: new URL("/repair/new?device=phone&from=line", origin).toString() },
      { type: "message", label: menuCommands[index], text: menuCommands[index] },
      { type: "uri", label: menuCommands[index], uri: new URL("/payment", origin).toString() },
      { type: "message", label: menuCommands[index], text: menuCommands[index] },
    ];
    const area = { bounds: { x, y: 0, width: cellWidth, height }, action: actions[index] };
    x += cellWidth;
    return area;
  });
  const lineError = async (response: Response, step: string) => {
    const detail = (await response.text()).slice(0, 500);
    return `${step}:${response.status}${detail ? ` ${detail}` : ""}`;
  };
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 30000);
  let richMenuId = "";
  const removeIncompleteMenu = () => richMenuId ? fetch(`https://api.line.me/v2/bot/richmenu/${encodeURIComponent(richMenuId)}`, { method: "DELETE", headers: { Authorization: `Bearer ${token}` } }).catch(() => undefined) : Promise.resolve();
  try {
    const create = await fetch("https://api.line.me/v2/bot/richmenu", { method: "POST", headers, signal: controller.signal, body: JSON.stringify({ size: { width, height }, selected: true, name: "FixIt Online Main Menu v2", chatBarText: "เมนู FixIt", areas }) });
    if (!create.ok) return { ok: false, error: await lineError(create, "create") };
    ({ richMenuId } = await create.json() as { richMenuId: string });
    if (!imageBytes || imageBytes.byteLength === 0) { await removeIncompleteMenu(); return { ok: false, error: "missing-image", richMenuId }; }
    const upload = await fetch(`https://api-data.line.me/v2/bot/richmenu/${encodeURIComponent(richMenuId)}/content`, { method: "POST", headers: { Authorization: `Bearer ${token}`, "Content-Type": "image/jpeg" }, signal: controller.signal, body: imageBytes });
    if (!upload.ok) { const error = await lineError(upload, "upload"); await removeIncompleteMenu(); return { ok: false, error, richMenuId }; }
    const setDefault = await fetch(`https://api.line.me/v2/bot/user/all/richmenu/${encodeURIComponent(richMenuId)}`, { method: "POST", headers: { Authorization: `Bearer ${token}` }, signal: controller.signal });
    return setDefault.ok ? { ok: true, richMenuId } : { ok: false, error: await lineError(setDefault, "default"), richMenuId };
  } catch (error) {
    await removeIncompleteMenu();
    const errorName = typeof error === "object" && error && "name" in error ? String((error as { name?: unknown }).name) : "";
    const errorMessage = error instanceof Error ? error.message : "";
    return { ok: false, error: errorName === "AbortError" || errorMessage.toLowerCase().includes("abort") ? "timeout: LINE API ใช้เวลานานเกินไป" : `network-error: ติดต่อ LINE API ไม่สำเร็จ${errorMessage ? ` (${errorMessage.slice(0, 120)})` : ""}`, richMenuId: richMenuId || undefined };
  } finally {
    clearTimeout(timeout);
  }
}

export async function installAdminRichMenu(origin: string, imageBytes?: ArrayBuffer): Promise<{ ok: boolean; error?: string; richMenuId?: string }> {
  const token = channelToken();
  const recipient = defaultRecipient();
  if (!token) return { ok: false, error: "missing-token" };
  if (!recipient) return { ok: false, error: "missing-recipient" };
  const headers = { Authorization: `Bearer ${token}`, "Content-Type": "application/json" };
  const width = 1920;
  const height = 819;
  const cellWidth = 480;
  // Admin rich-menu actions intentionally open the admin web app directly.
  const labels = ["แจ้งซ่อม", "เช็กสถานะ", "ชำระเงิน", "หน้าแอดมิน"];
  const areas = labels.map((label, index) => ({
    bounds: { x: index * cellWidth, y: 0, width: cellWidth, height },
    action: { type: "uri", label, uri: new URL("/admin", origin).toString() },
  }));
  const lineError = async (response: Response, step: string) => {
    const detail = (await response.text()).slice(0, 500);
    return `${step}:${response.status}${detail ? ` ${detail}` : ""}`;
  };
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 30000);
  let richMenuId = "";
  const removeIncompleteMenu = () => richMenuId ? fetch(`https://api.line.me/v2/bot/richmenu/${encodeURIComponent(richMenuId)}`, { method: "DELETE", headers: { Authorization: `Bearer ${token}` } }).catch(() => undefined) : Promise.resolve();
  try {
    const create = await fetch("https://api.line.me/v2/bot/richmenu", {
      method: "POST",
      headers,
      signal: controller.signal,
      body: JSON.stringify({ size: { width, height }, selected: false, name: "FixIt Online Admin Menu", chatBarText: "เมนูแอดมิน", areas }),
    });
    if (!create.ok) return { ok: false, error: await lineError(create, "create") };
    ({ richMenuId } = await create.json() as { richMenuId: string });
    if (!imageBytes || imageBytes.byteLength === 0) { await removeIncompleteMenu(); return { ok: false, error: "missing-image", richMenuId }; }
    const upload = await fetch(`https://api-data.line.me/v2/bot/richmenu/${encodeURIComponent(richMenuId)}/content`, {
      method: "POST", headers: { Authorization: `Bearer ${token}`, "Content-Type": "image/jpeg" }, signal: controller.signal, body: imageBytes,
    });
    if (!upload.ok) { const error = await lineError(upload, "upload"); await removeIncompleteMenu(); return { ok: false, error, richMenuId }; }
    const assign = await fetch(`https://api.line.me/v2/bot/user/${encodeURIComponent(recipient)}/richmenu/${encodeURIComponent(richMenuId)}`, { method: "POST", headers: { Authorization: `Bearer ${token}` }, signal: controller.signal });
    return assign.ok ? { ok: true, richMenuId } : { ok: false, error: await lineError(assign, "assign"), richMenuId };
  } catch (error) {
    await removeIncompleteMenu();
    const errorName = typeof error === "object" && error && "name" in error ? String((error as { name?: unknown }).name) : "";
    const errorMessage = error instanceof Error ? error.message : "";
    return { ok: false, error: errorName === "AbortError" || errorMessage.toLowerCase().includes("abort") ? "timeout: LINE API ใช้เวลานานเกินไป" : `network-error: ติดต่อ LINE API ไม่สำเร็จ${errorMessage ? ` (${errorMessage.slice(0, 120)})` : ""}`, richMenuId: richMenuId || undefined };
  } finally {
    clearTimeout(timeout);
  }
}
