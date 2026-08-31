"use client";
/* eslint-disable @next/next/no-html-link-for-pages -- Vinext client navigation is unstable for these routes. */

import { FormEvent, useEffect, useState } from "react";
import { useLanguage } from "./useLanguage";
import ThemeToggle from "./ThemeToggle";
import CustomerNavigation from "./CustomerNavigation";

type PublicReview = { id:string; rating:number; comment:string|null; createdAt:number; customerName:string; deviceModel:string };
type PublicNews = { id:string; title:string; summary:string; content:string; publishedAt:number|null };

const categories = [
  { id: "phone", icon: "📱", th: { title: "โทรศัพท์มือถือ", detail: "หน้าจอ แบตเตอรี่ กล้อง" }, en: { title: "Mobile phone", detail: "Screen, battery, camera" } },
  { id: "laptop", icon: "💻", th: { title: "โน้ตบุ๊ก", detail: "คีย์บอร์ด บอร์ด จอ" }, en: { title: "Laptop", detail: "Keyboard, mainboard, display" } },
  { id: "desktop", icon: "🖥️", th: { title: "คอมพิวเตอร์ประกอบ", detail: "อัปเกรด จัดสเปก ซ่อมบอร์ด" }, en: { title: "Desktop computer", detail: "Upgrade, custom build, board repair" } },
  { id: "other", icon: "⌚", th: { title: "อุปกรณ์อื่นๆ", detail: "แท็บเล็ต Apple Watch หูฟัง" }, en: { title: "Other devices", detail: "Tablet, Apple Watch, headphones" } },
];

const copy = {
  th: {
    homeLabel: "FixIt Online หน้าหลัก", adminLabel: "เข้าสู่ระบบแอดมิน", languageLabel: "เปลี่ยนภาษาเป็นอังกฤษ",
    kicker: "บริการแจ้งซ่อมออนไลน์", subtitle: "ซ่อมไว รู้ราคาประเมินทันที", expert: "ด้วยช่างมืออาชีพ",
    searchLabel: "⌕ เช็กสถานะงานซ่อมของคุณ", searchPlaceholder: "กรอกเบอร์โทร หรือ รหัสใบส่งซ่อม", searching: "กำลังค้นหา", search: "ค้นหา", notFound: "ไม่พบงานซ่อม", invalidSearch: "กรุณากรอกเบอร์โทร 9–10 หลัก หรือรหัสงาน เช่น REP-260815-AF9B",
    categoryLabel: "เลือกอุปกรณ์", categoryTitle: "เลือกประเภทอุปกรณ์ที่ต้องการซ่อม", repairNow: "แจ้งซ่อมทันที →", assess: "เริ่มประเมินอาการ →",
    benefits: [
      ["ประเมินอาการง่าย", "เลือกอาการเบื้องต้นได้ภายในไม่กี่ขั้นตอน"],
      ["ติดตามได้ตลอด", "รู้ความคืบหน้าของเครื่องโดยใช้รหัสงานซ่อม"],
      ["ข้อมูลโปร่งใส", "แสดงสถานะและช่วงราคาประเมินอย่างชัดเจน"],
    ],
    lineLabel: "แชตกับร้านทางไลน์", chat: "แชตกับเรา", storeKicker: "หน้าร้านของเรา", storeTitle: "FixIt Online พร้อมดูแลอุปกรณ์ของคุณ", storeIllustration: "ภาพอินโฟกราฟิกประกอบร้าน FixIt Online", illustrationNote: "ภาพประกอบเพื่อแสดงบรรยากาศการให้บริการ", addressLabel: "ที่อยู่ร้าน", address: "บ้านเลขที่ 37 ม.7 ตำบลลาโละ อำเภอรือเสาะ จังหวัดนราธิวาส 96150", hoursLabel: "เวลาเปิด–ปิด", hours: "ทุกวัน 08:00–18:00 น.", map: "เปิดแผนที่ →", reviewKicker: "รีวิวสั้นจากลูกค้า", reviewTitle: "เสียงจริงจากงานซ่อมที่ยืนยันแล้ว", newsKicker: "ข่าวสารจากร้าน", newsTitle: "อัปเดตบริการและคำแนะนำล่าสุด", readMore: "อ่านรายละเอียด",
  },
  en: {
    homeLabel: "FixIt Online home", adminLabel: "Admin sign in", languageLabel: "Switch language to Thai",
    kicker: "Online repair service", subtitle: "Fast repairs with an instant estimate", expert: "by professional technicians",
    searchLabel: "⌕ Check your repair status", searchPlaceholder: "Enter phone number or repair ID", searching: "Searching", search: "Search", notFound: "Repair job not found", invalidSearch: "Enter a 9–10 digit phone number or a repair ID such as REP-260815-AF9B",
    categoryLabel: "Choose a device", categoryTitle: "What type of device needs repair?", repairNow: "Request a repair →", assess: "Start assessment →",
    benefits: [
      ["Simple assessment", "Select the initial symptoms in just a few steps"],
      ["Track every step", "Use your repair ID to follow the latest progress"],
      ["Clear information", "See repair status and estimated price range clearly"],
    ],
    lineLabel: "Chat with the shop on LINE", chat: "Chat with us", storeKicker: "Our service location", storeTitle: "FixIt Online is ready to care for your devices", storeIllustration: "FixIt Online storefront infographic illustration", illustrationNote: "Illustration representing our service atmosphere", addressLabel: "Shop address", address: "37 Moo 7, Lalo Subdistrict, Rueso District, Narathiwat 96150", hoursLabel: "Opening hours", hours: "Daily, 08:00–18:00", map: "Open map →", reviewKicker: "Quick customer reviews", reviewTitle: "Verified voices from real repairs", newsKicker: "Shop updates", newsTitle: "Latest services and useful advice", readMore: "Read details",
  },
} as const;

export default function HomeClient() {
  const { language, toggleLanguage } = useLanguage();
  const [reviews, setReviews] = useState<PublicReview[]>([]);
  const [news, setNews] = useState<PublicNews[]>([]);
  const [query, setQuery] = useState("");
  const [message, setMessage] = useState("");
  const [searching, setSearching] = useState(false);
  const text = copy[language];

  useEffect(() => {
    fetch("/api/reviews").then(response => response.ok ? response.json() : { reviews: [] }).then((data: { reviews?: PublicReview[] }) => setReviews(data.reviews ?? [])).catch(() => setReviews([]));
    fetch("/api/news").then(response => response.ok ? response.json() : { news: [] }).then((data: { news?: PublicNews[] }) => setNews(data.news ?? [])).catch(() => setNews([]));
  }, []);

  async function search(event: FormEvent) {
    event.preventDefault();
    if (!query.trim()) return;
    setMessage("");
    const value = query.trim();
    const digits = value.replace(/\D/g, "");
    const validPhone = /^\d[\d\s-]{7,13}\d$/.test(value) && digits.length >= 9 && digits.length <= 10;
    const validRepairId = /^REP-\d{6}-[A-Z0-9]{4}$/i.test(value);
    if (!validPhone && !validRepairId) { setMessage(text.invalidSearch); return; }
    setSearching(true);
    try {
      const response = await fetch(`/api/repairs/search?q=${encodeURIComponent(query.trim())}`);
      const data = await response.json() as { repair?: { id: string }; error?: string };
      if (!response.ok || !data.repair) throw new Error(language === "en" ? text.notFound : (data.error || text.notFound));
      window.location.href = `/repair/status/${encodeURIComponent(data.repair.id)}`;
    } catch (error) {
      setMessage(error instanceof Error ? error.message : text.notFound);
      setSearching(false);
    }
  }

  return (
    <main className="customer-home">
      <header className="customer-header">
        <a className="online-brand" href="/" aria-label={text.homeLabel}><span className="online-logo" aria-hidden="true">🔧</span><strong>FixIt Online</strong></a>
        <CustomerNavigation language={language} active="home"/>
        <div className="customer-header-actions"><ThemeToggle language={language}/><button className="language-toggle" type="button" onClick={() => { toggleLanguage(); setMessage(""); }} aria-label={text.languageLabel}>{language === "th" ? "EN" : "TH"}</button><a href="/admin" aria-label={text.adminLabel}>◎</a></div>
      </header>
      <section className="customer-hero">
        <p className="customer-kicker">{text.kicker}</p>
        <h1>FixIt Online</h1>
        <h2>{text.subtitle} <em>{text.expert}</em></h2>
        <form className="repair-search-card" id="track" onSubmit={search}>
          <label htmlFor="repair-search">{text.searchLabel}</label>
          <div><input id="repair-search" className={message?"invalid":""} aria-invalid={Boolean(message)} aria-describedby={message?"repair-search-error":undefined} value={query} onChange={(event) => { setQuery(event.target.value); setMessage(""); }} placeholder={text.searchPlaceholder} /><button disabled={searching}>{searching ? text.searching : text.search}</button></div>
          {message && <p id="repair-search-error" role="alert">⚠ {message}</p>}
        </form>
        <section className="device-section" aria-labelledby="device-title">
          <div className="section-heading"><div><span>{text.categoryLabel}</span><h2 id="device-title">{text.categoryTitle}</h2></div><a href="/repair/new">{text.repairNow}</a></div>
          <div className="device-grid">
            {categories.map((category) => { const categoryText = category[language]; return <a className="device-card" href={`/repair/new?device=${category.id}`} key={category.id}><span>{category.icon}</span><h3>{categoryText.title}</h3><p>{categoryText.detail}</p><b>{text.assess}</b></a>; })}
          </div>
        </section>
      </section>
      {news.length>0&&<section className="public-news" id="news" aria-labelledby="news-title"><header><span>{text.newsKicker}</span><h2 id="news-title">{text.newsTitle}</h2></header><div>{news.slice(0,3).map(item=><article key={item.id}><time>{new Date((item.publishedAt??0)*1000).toLocaleDateString(language==="th"?"th-TH":"en-US",{dateStyle:"medium"})}</time><h3>{item.title}</h3><p>{item.summary}</p><details><summary>{text.readMore}</summary><div>{item.content}</div></details></article>)}</div></section>}
      <section className="store-trust-section"><figure><img src="/storefront-infographic.png" alt={text.storeIllustration}/><figcaption>{text.illustrationNote}</figcaption></figure><div><span>{text.storeKicker}</span><h2>{text.storeTitle}</h2><dl><div><dt>⌖ {text.addressLabel}</dt><dd>{text.address}</dd></div><div><dt>◷ {text.hoursLabel}</dt><dd>{text.hours}</dd></div></dl><a className="button button-primary" href="https://www.google.com/maps/search/?api=1&query=37+Moo+7+Lalo+Rueso+Narathiwat+96150" target="_blank" rel="noreferrer">{text.map}</a></div></section>
      {reviews.length>0&&<section className="public-reviews" aria-labelledby="reviews-title"><header><span>{text.reviewKicker}</span><h2 id="reviews-title">{text.reviewTitle}</h2></header><div className="review-reel">{reviews.map(review=>{const shortName=review.customerName.trim().split(/\s+/)[0];return <article key={review.id}><header><span className="review-avatar" aria-hidden="true">{shortName.slice(0,1)}</span><div><strong>{shortName}</strong><small>{review.deviceModel}</small></div><b aria-label={`${review.rating} stars`}>{"★".repeat(review.rating)}</b></header>{review.comment&&<blockquote>“{review.comment}”</blockquote>}</article>})}</div></section>}
      <section className="home-benefits">
        {text.benefits.map((benefit, index) => <article key={benefit[0]}><span>{String(index + 1).padStart(2, "0")}</span><strong>{benefit[0]}</strong><p>{benefit[1]}</p></article>)}
      </section>
      <a className="line-float" href="/api/line/chat" target="_blank" rel="noreferrer" aria-label={text.lineLabel}><span className="line-icon">LINE</span><span>{text.chat}</span></a>
    </main>
  );
}
