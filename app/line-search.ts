// Only a public query crosses this boundary. Never pass LINE events, chat history or D1 rows.
type Source = { url: string; title: string; content: string; published?: string };
export type SearchKind = "weather" | "news" | "general";

const provinces = `กรุงเทพมหานคร กระบี่ กาญจนบุรี กาฬสินธุ์ กำแพงเพชร ขอนแก่น จันทบุรี ฉะเชิงเทรา ชลบุรี ชัยนาท ชัยภูมิ ชุมพร
เชียงราย เชียงใหม่ ตรัง ตราด ตาก นครนายก นครปฐม นครพนม นครราชสีมา นครศรีธรรมราช นครสวรรค์ นนทบุรี นราธิวาส น่าน
บึงกาฬ บุรีรัมย์ ปทุมธานี ประจวบคีรีขันธ์ ปราจีนบุรี ปัตตานี พระนครศรีอยุธยา พะเยา พังงา พัทลุง พิจิตร พิษณุโลก
เพชรบุรี เพชรบูรณ์ แพร่ ภูเก็ต มหาสารคาม มุกดาหาร แม่ฮ่องสอน ยโสธร ยะลา ร้อยเอ็ด ระนอง ระยอง ราชบุรี ลพบุรี
ลำปาง ลำพูน เลย ศรีสะเกษ สกลนคร สงขลา สตูล สมุทรปราการ สมุทรสงคราม สมุทรสาคร สระแก้ว สระบุรี สิงห์บุรี สุโขทัย
สุพรรณบุรี สุราษฎร์ธานี สุรินทร์ หนองคาย หนองบัวลำภู อ่างทอง อำนาจเจริญ อุดรธานี อุตรดิตถ์ อุทัยธานี อุบลราชธานี
กรุงเทพ กทม อยุธยา โคราช หาดใหญ่ รือเสาะ`.split(/\s+/);

// Ask for a province rather than sending free-form address text to a third party.
export function weatherArea(text: string, followUp: boolean) {
  const area = text.replace(/^(?:ที่)?(?:จังหวัด|จ\.|อำเภอ)?/, "").replace(/(ครับ|ค่ะ|คะ|นะครับ|นะคะ)[?!]*$/, "");
  if (followUp) return provinces.includes(area) ? area : undefined;
  return provinces.find(name => name === "เลย" ? /จังหวัดเลย|จ\.เลย/.test(text) : text.includes(name));
}

const searchPrefix = /^(?:ช่วย)?(?:ค้น(?:หา)?(?:ใน|จาก)?(?:เว็บ|เน็ต|อินเทอร์เน็ต)|ค้นหา|เสิร์ช|search\b)[:：\s]*/i;
export function searchIntent(question: string, normalized: string): SearchKind | undefined {
  if (/ข่าว(?!สารของร้าน)|\bnews\b/i.test(question)) return "news";
  if (searchPrefix.test(question) || /ล่าสุด|รุ่นใหม่สุด|เพิ่งเปิดตัว|ผลบอลสด|ผลบอลวันนี้|อัปเดตวันนี้|วันนี้มีอะไรใหม่|latest|currently/.test(normalized)) return "general";
  if (/มือถือ|สมาร์ตโฟน|โทรศัพท์|โน้ตบุ๊ก|iphone/.test(normalized) && /งบ|รุ่นไหนดี|แนะนำรุ่น/.test(normalized)) return "general";
}

// A tightly scoped shopping budget is not a phone/PIN. Don't relax the guard for other numbers.
export const budgetPattern = /งบ(?:ประมาณ|ไม่เกิน)?\s*[1-9]\d{0,2},?\d{3}\s*บาท/;

export function publicQuery(question: string) {
  const query = question.normalize("NFKC").replace(/\u0e4d\u0e32/g, "ำ").replace(/[\u200b-\u200f\ufeff]/g, "").replace(searchPrefix, "").trim();
  const compact = query.toLowerCase().replace(budgetPattern, "").replace(/\s+/g, "");
  if (!compact || query.length > 180 || /[^\p{L}\p{M}\p{N}\s.,!?%()-]/u.test(query)) return;
  if (/\p{N}{4}|[a-z0-9-]+\.[a-z]{2,}|[a-z0-9]{24}/u.test(compact.replace(/[,()-]/g, ""))) return;
  if (/รหัส|บัตร|ชื่อจริง|นามสกุล|เบอร์|ที่อยู่|หมู่บ้าน|ถนน|ซอย|บัญชี|โอน|จ่าย|ชำระ|สลิป|พร้อมเพย์|พัสดุ|ผู้ใช้|ไลน์ไอดี|เลขที่|พาสเวิร์ด|อีเมล|password|secret|token|otp|lineid|email|address|pin\b|promptpay|payment|bank|invoice|tracking/.test(compact)) return;
  if (/ซ่อม|ประเมิน|อะไหล่|เคลม|ประกัน|ค่าแรง|สถานะ|ใบงาน|ส่งเครื่อง|ทางร้าน|ร้านเรา|fixit|repair|warranty|จอแตก|จอร้าว|เปลี่ยนจอ|แบตเสื่อม|เปิดไม่ติด|ชาร์จไม่เข้า/.test(compact)) return;
  return query;
}

function snippet(value: unknown, limit: number) {
  return typeof value === "string" ? value.replace(/\s+/g, " ").trim().slice(0, limit) : "";
}

// Citations can come only from search metadata, never from a model or snippet.
function sourcesFrom(results: unknown): Source[] {
  if (!Array.isArray(results)) return [];
  const sources: Source[] = [];
  for (const item of results.slice(0, 3)) {
    if (typeof item?.url !== "string" || item.url.length > 500) continue;
    let url: URL;
    try { url = new URL(item.url); } catch { continue; }
    if (url.protocol !== "https:" || url.username || url.password || url.port ||
      !/\.[a-z]{2,}$/i.test(url.hostname) || /\.(local|localhost|internal)$/i.test(url.hostname) ||
      Array.from(url.searchParams).some(([key, value]) => /token|secret|password|api_key|redirect/i.test(key) || /https?:/i.test(value))) continue;
    url.hash = "";
    const content = snippet(item.content, 600);
    if (!content || sources.some(s => s.url === url.href)) continue;
    sources.push({ url: url.href, title: snippet(item.title, 120), content, published: snippet(item.published_date, 40) });
  }
  return sources;
}

export function bangkokDate(tomorrow = false) {
  return new Date(Date.now() + (tomorrow ? 31 : 7) * 3600_000).toISOString().slice(0, 10);
}

export async function searchWeb(key: string, query: string, kind: SearchKind): Promise<Source[]> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 4500);
  try {
    const response = await fetch("https://api.tavily.com/search", {
      method: "POST",
      redirect: "error",
      signal: controller.signal,
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        query, search_depth: "basic", auto_parameters: false, max_results: 3,
        include_answer: false, include_raw_content: false, safe_search: true,
        topic: kind === "news" ? "news" : "general",
        ...(kind === "news" ? { time_range: "week" } : {}),
      }),
    });
    if (!response.ok) return [];
    const data = await response.json() as { results?: unknown };
    return sourcesFrom(data?.results);
  } catch {
    // Quota, timeout and invalid responses must not trigger a retry or leak user data.
    return [];
  } finally {
    clearTimeout(timer);
  }
}
