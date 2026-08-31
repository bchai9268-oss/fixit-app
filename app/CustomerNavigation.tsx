"use client";

type Language = "th" | "en";
type CustomerSection = "home" | "repair" | "track" | "payment" | "news";

const menu = [
  { id: "home", href: "/", icon: "⌂", th: "หน้าหลัก", en: "Home" },
  { id: "repair", href: "/repair/new", icon: "＋", th: "แจ้งซ่อม", en: "Repair" },
  { id: "track", href: "/#track", icon: "⌕", th: "เช็กสถานะ", en: "Track" },
  { id: "payment", href: "/payment", icon: "฿", th: "ชำระเงิน", en: "Payment" },
  { id: "news", href: "/#news", icon: "▤", th: "ข่าวสาร", en: "News" },
] as const;

export default function CustomerNavigation({ language, active }: { language: Language; active: CustomerSection }) {
  return <nav className="customer-navigation" aria-label={language === "th" ? "เมนูลูกค้า" : "Customer menu"}>
    {menu.map(item => <a href={item.href} className={active === item.id ? "active" : ""} aria-current={active === item.id ? "page" : undefined} key={item.id}><span className="customer-nav-icon" aria-hidden="true">{item.icon}</span><span>{item[language]}</span></a>)}
  </nav>;
}
