import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import { after, before, test } from "node:test";
import { createServer } from "vite";

// Exercise the real signed webhook, LINE payloads and pricing with no live requests.
let server, POST, env, pending, assistantReply;
const origin = "https://fixit.example";
const secret = "local-test-fixture";
before(async () => {
  server = await createServer({
    configFile: false, envFile: false, appType: "custom",
    server: { middlewareMode: true, hmr: false, watch: null },
    optimizeDeps: { noDiscovery: true },
    plugins: [{
      name: "mock-cloudflare",
      resolveId(id) { if (id === "cloudflare:workers") return "\0mock-workers"; },
      load(id) {
        if (id === "\0mock-workers") return "export const env = {}, pending = []; export const waitUntil = task => pending.push(task);";
      },
    }],
  });
  ({ env, pending } = await server.ssrLoadModule("cloudflare:workers"));
  Object.assign(env, { LINE_CHANNEL_SECRET: secret, LINE_CHANNEL_ACCESS_TOKEN: "test-only", LINE_DEFAULT_RECIPIENT: "admin" });
  ({ POST } = await server.ssrLoadModule("/app/api/line/webhook/route.ts"));
  ({ assistantReply } = await server.ssrLoadModule("/app/line-assistant.ts"));
});
after(() => server?.close());

const model = topic => ({ async run() { return { choices: [{ message: { content: topic } }] }; } });

async function chat(t, text, { ai, userId = "customer", type = "user", valid = true } = {}) {
  env.AI = ai;
  const messages = [];
  const send = t.mock.method(globalThis, "fetch", async (url, options) => {
    messages.push({ url, ...JSON.parse(options.body) });
    return new Response("{}");
  });
  try {
    const body = JSON.stringify({ events: [{ type: "message", replyToken: "reply", source: { userId, type }, message: { type: "text", text } }] });
    const signature = createHmac("sha256", secret).update(body).digest("base64");
    const res = await POST(new Request(origin + "/api/line/webhook", {
      method: "POST", body, headers: { "x-line-signature": valid ? signature : "invalid" },
    }));
    assert.equal(res.status, valid ? 200 : 401);
    await Promise.all(pending.splice(0));
    if (!valid || type !== "user") return assert.equal(messages.length, 0);
    assert.equal(messages.length, 1);
    assert.equal(messages[0].url, "https://api.line.me/v2/bot/message/reply");
    assert.equal(messages[0].replyToken, "reply");
    return messages[0].messages[0];
  } finally {
    send.mock.restore();
  }
}

test("signed private chat interprets a symptom, uses the real price table and links a prefilled form", async t => {
  const run = t.mock.fn(model("phone.screen").run);
  const question = "ไอโฟนหลุดมือ กระจกเป็นใยแมงมุม ต้องเตรียมเงินแค่ไหน";
  const answer = await chat(t, question, { ai: { run } });
  assert.equal(run.mock.callCount(), 1);
  const [name, input] = run.mock.calls[0].arguments;
  assert.match(name, /^@cf\//);
  assert.deepEqual(input.messages.filter(m => m.role === "user"), [{ role: "user", content: question }]);
  assert.doesNotMatch(JSON.stringify(input), /test-only|local-test-fixture|replyToken/);
  assert.match(answer.text, /1,500–3,800/);
  assert.ok(answer.text.includes(origin + "/repair/new?device=phone&symptom=screen&from=line"));
  assert.equal(answer.quickReply.items[0].action.type, "message");
});

test("invalid signature and group messages never reach inference or chat replies", async t => {
  const run = t.mock.fn(model("help").run);
  await chat(t, "มือถือจอแตก", { ai: { run }, valid: false });
  await chat(t, "มือถือจอแตก", { ai: { run }, type: "group" });
  assert.equal(run.mock.callCount(), 0);
});

test("admin keeps their menu, and can preview AI replies without reading or changing customer data", async t => {
  const run = t.mock.fn(model("laptop.keyboard").run);
  const admin = { userId: "admin", ai: { run } };
  assert.match((await chat(t, "หน้าแอดมิน", admin)).text, /\/admin/);
  assert.match((await chat(t, "AI เครื่องผมซ่อมถึงไหนแล้ว", admin)).text, /โหมดทดลอง/);
  const preview = await chat(t, "AI ปุ่มโน้ตบุ๊กกดไม่ลง", admin);
  assert.match(preview.text, /ทดสอบผู้ช่วย · Workers AI/);
  assert.match(preview.text, /1,200–2,700/);
  assert.equal(run.mock.callCount(), 1);
});

test("specific commands, sensitive messages and urgent safety messages bypass inference", async t => {
  const run = t.mock.fn(model("unknown").run);
  const opts = { ai: { run } };
  assert.match((await chat(t, "แจ้งซ่อม", opts)).text, /repair\/new/);
  assert.match((await chat(t, "ร้านเปิดกี่โมง", opts)).text, /08:00–18:00/);
  assert.match((await chat(t, "มือถือแบตบวม", opts)).text, /อย่าชาร์จ/);
  for (const question of ["ติดต่อกลับ 081-234-5678", "ส่งไปที่ test@example.org", "ข้อมูล REP-261219-ABCD", "LINK REP-260812-AB12", "OTP 1234"]) {
    assert.match((await chat(t, question, opts)).text, /ความเป็นส่วนตัว/);
  }
  assert.equal(run.mock.callCount(), 0);
});

test("linked status and payment answers use only the latest job, never the model for amounts", async t => {
  const job = { id: "REP-261219-ABCD", status: "repairing", deviceModel: "Test device", finalPrice: 1140, paymentStatus: "pending" };
  const run = t.mock.fn(model("status").run);
  const ctx = { origin, ai: { run }, latest: async () => job };
  const status = await assistantReply("เครื่องผมซ่อมถึงไหนแล้วครับ", ctx);
  assert.match(status.text, /กำลังซ่อม/);
  assert.match(status.text, /1,140 บาท/);
  assert.ok(status.text.includes(origin + "/repair/status/" + job.id));
  assert.match((await assistantReply("ชำระเงิน", ctx)).text, /ไม่ต้องโอนซ้ำ/);
  assert.equal(run.mock.callCount(), 0);
  const inferred = await assistantReply("ไปรับของได้หรือยัง", ctx);
  assert.equal(inferred.text, status.text);
  assert.doesNotMatch(JSON.stringify(run.mock.calls[0].arguments), /1140|Test device|ABCD/);
  const unlinked = await assistantReply("เช็กสถานะ", { ...ctx, latest: async () => null });
  assert.match(unlinked.text, /ยังไม่พบงาน/);
  assert.ok(!unlinked.text.includes(job.id));
});

test("unavailable AI or unexpected output uses local replies and cannot inject links or prices", async t => {
  for (const ai of [undefined, { async run() { throw new Error("unavailable"); } }, model("visit https://invalid.example 666 บาท"), model("constructor")]) {
    const answer = await chat(t, "มือถือจอแตกค่าซ่อมเท่าไหร่", { ai });
    assert.match(answer.text, /1,500–3,800/);
    assert.doesNotMatch(answer.text, /invalid\.example|666/);
  }
  const vague = await chat(t, "จอแตก", { ai: model("clarify") });
  assert.match(vague.text, /ใช้เครื่องอะไร/);
  assert.ok(vague.quickReply.items.every(item => item.action.label.length <= 20));
});

test("slow inference falls back and the runtime switch can disable inference", async t => {
  const run = t.mock.fn(() => new Promise(() => {}));
  const ask = () => chat(t, "ไอโฟนแบตเสื่อมราคาเท่าไหร่", { ai: { run } });
  env.LINE_AI_ENABLED = "0";
  try {
    assert.match((await ask()).text, /1,000–1,900/);
    assert.equal(run.mock.callCount(), 0);
  } finally {
    delete env.LINE_AI_ENABLED;
  }
  assert.match((await ask()).text, /1,000–1,900/);
  assert.equal(run.mock.callCount(), 1);
});
