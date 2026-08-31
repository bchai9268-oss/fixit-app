"use client";
/* eslint-disable @next/next/no-html-link-for-pages -- Vinext client navigation is unstable for these routes. */

import { useEffect, useState } from "react";
import CustomerNavigation from "../CustomerNavigation";
import ThemeToggle from "../ThemeToggle";
import { useLanguage } from "../useLanguage";

type PublicNews = { id:string; title:string; summary:string; content:string; publishedAt:number|null; imageUrl:string|null };

const copy = {
  th: { home:"กลับหน้าหลัก", title:"ข่าวสารจากร้าน", subtitle:"อัปเดตบริการ โปรโมชั่น และคำแนะนำจาก FixIt Online", empty:"ยังไม่มีข่าวสารที่เผยแพร่", read:"อ่านรายละเอียด", line:"แชตกับร้านทางไลน์", chat:"แชตกับเรา", language:"เปลี่ยนภาษาเป็นอังกฤษ" },
  en: { home:"Back to home", title:"Shop news", subtitle:"Service updates, promotions, and helpful advice from FixIt Online", empty:"No published news yet", read:"Read details", line:"Chat with the shop on LINE", chat:"Chat with us", language:"Switch language to Thai" },
} as const;

export default function NewsClient() {
  const { language, toggleLanguage } = useLanguage();
  const [news, setNews] = useState<PublicNews[]>([]);
  const [loading, setLoading] = useState(true);
  const text = copy[language];
  useEffect(() => { fetch("/api/news").then(response=>response.ok?response.json():{news:[]}).then((data:{news?:PublicNews[]})=>setNews(data.news??[])).catch(()=>setNews([])).finally(()=>setLoading(false)); }, []);
  return <main className="customer-home news-page">
    <header className="customer-header"><a className="online-brand" href="/" aria-label={text.home}><span className="online-logo" aria-hidden="true">🔧</span><strong>FixIt Online</strong></a><CustomerNavigation language={language} active="news"/><div className="customer-header-actions"><ThemeToggle language={language}/><button className="language-toggle" type="button" onClick={toggleLanguage} aria-label={text.language}>{language==="th"?"EN":"TH"}</button><a href="/admin" aria-label="Admin">◎</a></div></header>
    <section className="news-page-hero"><span>FIXIT UPDATE</span><h1>{text.title}</h1><p>{text.subtitle}</p></section>
    <section className="public-news news-page-grid" aria-live="polite"><div>{loading?[0,1,2].map(item=><article className="news-skeleton" key={item}/>):news.length===0?<p className="news-empty">{text.empty}</p>:news.map(item=><article key={item.id}>{item.imageUrl&&<img className="news-cover" src={item.imageUrl} alt={item.title}/>}<div className="news-card-body"><time>{new Date((item.publishedAt??0)*1000).toLocaleDateString(language==="th"?"th-TH":"en-US",{dateStyle:"medium"})}</time><h2>{item.title}</h2><p>{item.summary}</p><details><summary>{text.read}</summary><div>{item.content}</div></details></div></article>)}</div></section>
    <a className="line-float" href="/api/line/chat" target="_blank" rel="noreferrer" aria-label={text.line}><span className="line-icon">LINE</span><span>{text.chat}</span></a>
  </main>;
}
