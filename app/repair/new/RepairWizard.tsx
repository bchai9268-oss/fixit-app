"use client";
/* eslint-disable @next/next/no-html-link-for-pages -- Vinext client navigation is unstable for these routes. */

import { FormEvent, useState } from "react";
import { commonText } from "../../i18n";
import { useLanguage } from "../../useLanguage";
import ThemeToggle from "../../ThemeToggle";
import { calculateRepairEstimate } from "../../repair-pricing";
import CustomerNavigation from "../../CustomerNavigation";

const devices = {
  phone: { th: "โทรศัพท์มือถือ", en: "Mobile phone" },
  laptop: { th: "โน้ตบุ๊ก", en: "Laptop" },
  desktop: { th: "คอมพิวเตอร์ประกอบ", en: "Desktop computer" },
  other: { th: "อุปกรณ์อื่นๆ", en: "Other device" },
} as const;

type DeviceKey = keyof typeof devices;

const brands: Record<DeviceKey, string[]> = {
  phone: ["Apple", "Samsung", "OPPO", "vivo", "Xiaomi", "realme", "Huawei", "HONOR"],
  laptop: ["Apple", "ASUS", "Acer", "Lenovo", "HP", "Dell", "MSI"],
  desktop: ["Custom Build", "ASUS", "Acer", "Lenovo", "HP", "Dell"],
  other: ["Apple", "Samsung", "Huawei", "Sony", "Nintendo", "Canon", "HP"],
};

const symptoms = {
  phone: [
    { id: "screen", th: "หน้าจอแตก / ทัชสกรีนไม่ได้", en: "Cracked screen / touch not working" },
    { id: "battery", th: "แบตเสื่อม / แบตเตอรี่บวม", en: "Weak or swollen battery" },
    { id: "charging", th: "ชาร์จไฟไม่เข้า / พอร์ตชาร์จหลวม", en: "Not charging / loose charging port" },
    { id: "audio", th: "ลำโพงไม่ดัง / ไมค์ไม่ได้ยิน", en: "Speaker or microphone problem" },
    { id: "camera", th: "กล้องหรือ Face ID มีปัญหา", en: "Camera or Face ID problem" },
    { id: "other", th: "อาการอื่นๆ", en: "Other problem" },
  ],
  laptop: [
    { id: "power", th: "เปิดเครื่องไม่ติด", en: "Will not power on" },
    { id: "display", th: "หน้าจอไม่แสดงผล", en: "Display not working" },
    { id: "keyboard", th: "คีย์บอร์ดหรือทัชแพดเสีย", en: "Keyboard or touchpad problem" },
    { id: "heat", th: "เครื่องร้อนหรือดับเอง", en: "Overheating or shutting down" },
    { id: "charging", th: "ชาร์จไฟไม่เข้า", en: "Not charging" },
    { id: "other", th: "อาการอื่นๆ", en: "Other problem" },
  ],
  desktop: [
    { id: "power", th: "เปิดเครื่องไม่ติด", en: "Will not power on" },
    { id: "crash", th: "จอฟ้าหรือค้าง", en: "Blue screen or freezing" },
    { id: "slow", th: "เครื่องช้าผิดปกติ", en: "Unusually slow" },
    { id: "heat", th: "มีเสียงดังหรือความร้อนสูง", en: "Excessive noise or heat" },
    { id: "upgrade", th: "ต้องการอัปเกรดอุปกรณ์", en: "Hardware upgrade" },
    { id: "other", th: "อาการอื่นๆ", en: "Other problem" },
  ],
  other: [
    { id: "power", th: "เปิดไม่ติด", en: "Will not power on" },
    { id: "touch", th: "หน้าจอหรือระบบสัมผัสเสีย", en: "Screen or touch problem" },
    { id: "battery", th: "แบตเตอรี่เสื่อม", en: "Weak battery" },
    { id: "connection", th: "เชื่อมต่อไม่ได้", en: "Connection problem" },
    { id: "other", th: "อาการอื่นๆ", en: "Other problem" },
  ],
} as const;

const copy = {
  th: {
    backLabel: "กลับหน้าหลัก", title: "ประเมินอาการเสีย", stepsLabel: "ขั้นตอนแจ้งซ่อม", steps: ["เลือกอาการ", "ข้อมูลติดต่อ", "สรุป"],
    step: (value: number) => `ขั้นตอนที่ ${value} จาก 3`, symptomTitle: "เครื่องของคุณมีอาการอย่างไรบ้าง?", symptomHelp: "เลือกประเมินเบื้องต้นได้มากกว่า 1 ข้อ", deviceLabel: "ประเภทอุปกรณ์", customDevice: "โปรดระบุว่าเป็นอุปกรณ์อะไร", customDeviceExample: "เช่น แท็บเล็ต เครื่องเล่นเกม เครื่องพิมพ์", next: "ถัดไป",
    contactTitle: "ข้อมูลอุปกรณ์และผู้ติดต่อ", brand: "ยี่ห้ออุปกรณ์", chooseBrand: "เลือกยี่ห้อ", otherBrand: "ยี่ห้ออื่น", otherBrandLabel: "โปรดระบุยี่ห้อ", model: "รุ่นอุปกรณ์", modelExample: "เช่น iPhone 13 Pro", name: "ชื่อผู้ติดต่อ", phone: "เบอร์โทรศัพท์", email: "อีเมล (ถ้ามี)", note: "รายละเอียดเพิ่มเติม", noteHelp: "ข้อมูลที่ช่วยให้ช่างตรวจสอบได้เร็วขึ้น", photo: "รูปอุปกรณ์ (ถ้ามี)", photoHelp: "แนบรูปอาการเสียได้ 1 รูป รองรับ JPG, PNG หรือ WebP ไม่เกิน 8 MB", priority: "ความเร่งด่วน", normal: "ปกติ", normalHelp: "ดำเนินการตามลำดับคิว", urgent: "เร่งด่วน", urgentHelp: "ร้านจะติดต่อเพื่อยืนยันคิวและค่าบริการเพิ่มเติม", priorityNotice: "การเลือกเร่งด่วนยังไม่ใช่การยืนยันว่าจะซ่อมทันที กรุณารอร้านติดต่อกลับ", back: "ย้อนกลับ", review: "ตรวจสอบข้อมูล",
    summaryTitle: "ตรวจสอบข้อมูลแจ้งซ่อม", device: "อุปกรณ์", symptom: "อาการ", contact: "ผู้ติดต่อ", edit: "แก้ไขข้อมูล", saving: "กำลังบันทึก...", confirm: "ยืนยันแจ้งซ่อม", saveError: "บันทึกไม่สำเร็จ",
    otherLabel: "โปรดอธิบายอาการอื่น ๆ", otherPlaceholder: "เช่น เครื่องตกน้ำ เปิดใช้งานบางครั้งไม่ได้ หรือมีอาการผิดปกติอื่น ๆ", delivery: "วิธีส่งเครื่องให้ร้าน", storeDropoff: "นำมาส่งที่หน้าร้าน", storeDropoffHelp: "นำเครื่องมาที่ร้านทุกวัน 08:00–18:00 น.", onlineShipping: "ส่งซ่อมออนไลน์", onlineShippingHelp: "แพ็กเครื่องและส่งพัสดุมาที่ร้าน", returnAddress: "ที่อยู่สำหรับส่งเครื่องคืน", returnAddressHelp: "กรอกชื่อ ที่อยู่ รหัสไปรษณีย์ และเบอร์โทรผู้รับ", estimateTitle: "ราคาประเมินอัตโนมัติ", marketParts: "อะไหล่อ้างอิงตลาด", laborFee: "ค่าแรง", estimateNotice: "เป็นราคาเบื้องต้นตามอาการและราคาอะไหล่อ้างอิง ราคาจริงยืนยันหลังช่างตรวจเครื่อง", complete: "รับเรื่องเรียบร้อยแล้ว", keepCode: "บันทึกรหัสนี้ไว้สำหรับตรวจสอบสถานะงานซ่อม", viewStatus: "ดูสถานะงานซ่อม", storeNext: "นำเครื่องและรหัสงานมาส่งที่ร้าน บ้านเลขที่ 37 ม.7 ตำบลลาโละ อำเภอรือเสาะ จังหวัดนราธิวาส", shippingNext: "แพ็กเครื่องให้แน่นหนา เขียนรหัสงานบนกล่อง แล้วส่งมาที่ร้าน บ้านเลขที่ 37 ม.7 ตำบลลาโละ อำเภอรือเสาะ จังหวัดนราธิวาส 96150",
  },
  en: {
    backLabel: "Back to home", title: "Repair assessment", stepsLabel: "Repair request steps", steps: ["Symptoms", "Contact details", "Review"],
    step: (value: number) => `Step ${value} of 3`, symptomTitle: "What is wrong with your device?", symptomHelp: "Select one or more initial symptoms", deviceLabel: "Device type", customDevice: "Specify the device type", customDeviceExample: "For example, tablet, game console, or printer", next: "Next",
    contactTitle: "Device and contact details", brand: "Device brand", chooseBrand: "Choose a brand", otherBrand: "Other brand", otherBrandLabel: "Specify the brand", model: "Device model", modelExample: "For example, iPhone 13 Pro", name: "Contact name", phone: "Phone number", email: "Email (optional)", note: "Additional details", noteHelp: "Information that may help our technician inspect it faster", photo: "Device photo (optional)", photoHelp: "Attach one JPG, PNG, or WebP image up to 8 MB", priority: "Priority", normal: "Standard", normalHelp: "Handled in queue order", urgent: "Urgent", urgentHelp: "The shop will contact you to confirm the queue and any extra fee", priorityNotice: "Urgent selection does not guarantee immediate service. Please wait for confirmation from the shop.", back: "Back", review: "Review details",
    summaryTitle: "Review your repair request", device: "Device", symptom: "Symptoms", contact: "Contact", edit: "Edit details", saving: "Saving...", confirm: "Submit repair request", saveError: "Unable to save your repair request",
    otherLabel: "Describe the other problem", otherPlaceholder: "For example, water damage or an intermittent problem", delivery: "How will you send the device?", storeDropoff: "Drop off at the shop", storeDropoffHelp: "Visit the shop daily from 08:00–18:00", onlineShipping: "Online mail-in repair", onlineShippingHelp: "Pack and ship the device to the shop", returnAddress: "Return shipping address", returnAddressHelp: "Enter recipient, address, postal code, and phone number", estimateTitle: "Automatic estimate", marketParts: "Reference parts price", laborFee: "Labor", estimateNotice: "This is an initial estimate based on symptoms and reference parts prices. The final price is confirmed after inspection.", complete: "Repair request received", keepCode: "Keep this repair ID to check the latest status", viewStatus: "View repair status", storeNext: "Bring the device and repair ID to 37 Moo 7, Lalo, Rueso, Narathiwat.", shippingNext: "Pack the device securely, write the repair ID on the parcel, and ship it to 37 Moo 7, Lalo, Rueso, Narathiwat 96150.",
  },
} as const;

export default function RepairWizard({ initialDevice }: { initialDevice: string }) {
  const { language, toggleLanguage } = useLanguage();
  const text = copy[language];
  const safeInitial: DeviceKey = initialDevice in devices ? initialDevice as DeviceKey : "phone";
  const [step, setStep] = useState(1);
  const [deviceType, setDeviceType] = useState<DeviceKey>(safeInitial);
  const [selected, setSelected] = useState<string[]>([]);
  const [otherSymptom, setOtherSymptom] = useState("");
  const [customDevice, setCustomDevice] = useState("");
  const [brand, setBrand] = useState("");
  const [otherBrand, setOtherBrand] = useState("");
  const [model, setModel] = useState("");
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [note, setNote] = useState("");
  const [photo, setPhoto] = useState<File | null>(null);
  const [priority, setPriority] = useState<"normal" | "urgent">("normal");
  const [deliveryMethod, setDeliveryMethod] = useState<"store" | "shipping">("store");
  const [returnAddress, setReturnAddress] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [repairId, setRepairId] = useState("");

  function toggle(value: string) { setSelected((current) => current.includes(value) ? current.filter((item) => item !== value) : [...current, value]); }

  async function submit(event: FormEvent) {
    event.preventDefault(); setSaving(true); setError("");
    try {
      const selectedSymptoms: string[] = symptoms[deviceType].filter((item) => selected.includes(item.id) && item.id !== "other").map((item) => item.th);
      if (selected.includes("other") && otherSymptom.trim()) selectedSymptoms.push(`อาการอื่น ๆ: ${otherSymptom.trim()}`);
      const resolvedBrand = brand === "other" ? otherBrand.trim() : brand;
      const resolvedType = deviceType === "other" ? customDevice.trim() : devices[deviceType].th;
      const form = new FormData();
      form.set("name", name); form.set("phone", phone); form.set("email", email); form.set("deviceCategory", deviceType); form.set("deviceType", resolvedType); form.set("deviceModel", `${resolvedBrand} ${model.trim()}`.trim()); form.set("symptoms", JSON.stringify(selectedSymptoms)); form.set("symptomCodes", JSON.stringify(selected)); form.set("note", note); form.set("priority", priority); form.set("deliveryMethod", deliveryMethod); form.set("returnAddress", returnAddress);
      if (photo) form.set("photo", photo);
      const response = await fetch("/api/repairs", { method: "POST", body: form });
      const data = await response.json() as { repair?: { id: string }; error?: string };
      if (!response.ok || !data.repair) throw new Error(language === "en" ? text.saveError : (data.error || text.saveError));
      setRepairId(data.repair.id);
    } catch (reason) { setError(reason instanceof Error ? reason.message : text.saveError); }
    finally { setSaving(false); }
  }

  const languageButton = <div className="flow-header-actions"><ThemeToggle language={language}/><button className="flow-language-toggle" type="button" onClick={toggleLanguage} aria-label={commonText[language].languageLabel}>{commonText[language].languageButton}</button></div>;
  const summarySymptoms: string[] = symptoms[deviceType].filter((item) => selected.includes(item.id) && item.id !== "other").map((item) => item[language]);
  if (selected.includes("other")) summarySymptoms.push(`${language === "th" ? "อาการอื่น ๆ" : "Other"}: ${otherSymptom}`);
  const resolvedBrand = brand === "other" ? otherBrand.trim() : brand;
  const resolvedTypeLabel = deviceType === "other" ? customDevice.trim() : devices[deviceType][language];
  const deviceDetailsComplete = Boolean(model.trim() && brand && (brand !== "other" || otherBrand.trim()));
  const estimate = calculateRepairEstimate(deviceType, selected);

  if (repairId) return <main className="flow-page"><header className="flow-header"><a href="/" aria-label={text.backLabel}>←</a><strong>FixIt Online</strong><CustomerNavigation language={language} active="repair"/>{languageButton}</header><section className="repair-complete"><span>✓</span><p>{text.complete}</p><h1>{repairId}</h1><small>{text.keepCode}</small><p className="delivery-next-step">{deliveryMethod==="store"?text.storeNext:text.shippingNext}</p><a className="primary-action" href={`/repair/status/${encodeURIComponent(repairId)}`}>{text.viewStatus}</a><a href="/">{commonText[language].backHome}</a></section></main>;

  return (
    <main className="flow-page">
      <header className="flow-header"><a href="/" aria-label={text.backLabel}>←</a><strong>{text.title} ({devices[deviceType][language]})</strong><CustomerNavigation language={language} active="repair"/>{languageButton}</header>
      <nav className="stepper" aria-label={text.stepsLabel}>{text.steps.map((label, index) => <div className={step >= index + 1 ? "active" : ""} key={label}><span>{index + 1}</span><small>{label}</small></div>)}</nav>
      {step === 2 && <label className="customer-photo-inline">{text.photo}<input type="file" accept="image/jpeg,image/png,image/webp" onChange={event=>setPhoto(event.target.files?.[0]??null)} /><small>{text.photoHelp}{photo?` · ${photo.name}`:""}</small></label>}
      <form className="wizard-card" onSubmit={submit}>
        {step === 1 && <section><p className="wizard-overline">{text.step(1)}</p><h1>{text.symptomTitle}</h1><p className="wizard-help">{text.symptomHelp}</p><select value={deviceType} onChange={(event) => { setDeviceType(event.target.value as DeviceKey); setSelected([]); setOtherSymptom(""); setCustomDevice(""); setBrand(""); setOtherBrand(""); setModel(""); }} aria-label={text.deviceLabel}>{Object.entries(devices).map(([value, labels]) => <option value={value} key={value}>{labels[language]}</option>)}</select>{deviceType==="other"&&<label className="custom-device-field">{text.customDevice}<input required maxLength={100} value={customDevice} onChange={event=>setCustomDevice(event.target.value)} placeholder={text.customDeviceExample}/></label>}<div className="symptom-list">{symptoms[deviceType].map((symptom) => <button className={selected.includes(symptom.id) ? "selected" : ""} type="button" onClick={() => toggle(symptom.id)} key={symptom.id}><i>{selected.includes(symptom.id) ? "✓" : ""}</i><span>{symptom[language]}</span></button>)}</div>{selected.includes("other")&&<label className="other-symptom-field">{text.otherLabel}<textarea required maxLength={500} value={otherSymptom} onChange={(event)=>setOtherSymptom(event.target.value)} placeholder={text.otherPlaceholder} /></label>}{selected.length>0&&<aside className="auto-estimate"><header><span>฿</span><div><small>{text.estimateTitle}</small><strong>{estimate.totalMin.toLocaleString()}–{estimate.totalMax.toLocaleString()} {language==="th"?"บาท":"THB"}</strong></div></header><div><span>{text.marketParts}<b>{estimate.partsMin.toLocaleString()}–{estimate.partsMax.toLocaleString()}</b></span><span>{text.laborFee}<b>{estimate.laborFee.toLocaleString()}</b></span></div><p>{text.estimateNotice}</p></aside>}<button className="primary-action" type="button" disabled={!selected.length || (deviceType==="other"&&!customDevice.trim()) || (selected.includes("other") && !otherSymptom.trim())} onClick={() => setStep(2)}>{text.next}</button></section>}
        {step === 2 && <section><p className="wizard-overline">{text.step(2)}</p><h1>{text.contactTitle}</h1><div className="wizard-fields"><label>{text.brand}<select required value={brand} onChange={event=>{setBrand(event.target.value);setOtherBrand("");}}><option value="">{text.chooseBrand}</option>{brands[deviceType].map(item=><option value={item} key={item}>{item}</option>)}<option value="other">{text.otherBrand}</option></select></label>{brand==="other"&&<label>{text.otherBrandLabel}<input required maxLength={80} value={otherBrand} onChange={event=>setOtherBrand(event.target.value)}/></label>}<label>{text.model}<input required value={model} onChange={(event) => setModel(event.target.value)} placeholder={text.modelExample} /></label><label>{text.name}<input required value={name} onChange={(event) => setName(event.target.value)} /></label><label>{text.phone}<input required inputMode="tel" value={phone} onChange={(event) => setPhone(event.target.value)} placeholder="08x-xxx-xxxx" /></label><label>{text.email}<input type="email" value={email} onChange={(event) => setEmail(event.target.value)} /></label><label className="wide">{text.note}<textarea value={note} onChange={(event) => setNote(event.target.value)} placeholder={text.noteHelp} /></label></div><fieldset className="customer-priority"><legend>{text.priority}</legend><button type="button" className={priority==="normal"?"selected":""} onClick={()=>setPriority("normal")}><i>📋</i><span><strong>{text.normal}</strong><small>{text.normalHelp}</small></span></button><button type="button" className={priority==="urgent"?"selected urgent":"urgent"} onClick={()=>setPriority("urgent")}><i>⚡</i><span><strong>{text.urgent}</strong><small>{text.urgentHelp}</small></span></button>{priority==="urgent"&&<p>ⓘ {text.priorityNotice}</p>}</fieldset><fieldset className="delivery-choice"><legend>{text.delivery}</legend><button type="button" className={deliveryMethod==="store"?"selected":""} onClick={()=>setDeliveryMethod("store")}><i>🏪</i><span><strong>{text.storeDropoff}</strong><small>{text.storeDropoffHelp}</small></span></button><button type="button" className={deliveryMethod==="shipping"?"selected":""} onClick={()=>setDeliveryMethod("shipping")}><i>📦</i><span><strong>{text.onlineShipping}</strong><small>{text.onlineShippingHelp}</small></span></button>{deliveryMethod==="shipping"&&<label>{text.returnAddress}<textarea required maxLength={500} value={returnAddress} onChange={event=>setReturnAddress(event.target.value)} placeholder={text.returnAddressHelp}/></label>}</fieldset><div className="wizard-actions"><button type="button" onClick={() => setStep(1)}>{text.back}</button><button className="primary-action" type="button" disabled={!deviceDetailsComplete || !name || phone.replace(/\D/g, "").length < 9 || (deliveryMethod==="shipping"&&!returnAddress.trim())} onClick={() => setStep(3)}>{text.review}</button></div></section>}
        {step === 3 && <section><p className="wizard-overline">{text.step(3)}</p><h1>{text.summaryTitle}</h1><div className="repair-summary"><div><small>{text.device}</small><strong>{resolvedTypeLabel} · {resolvedBrand} {model}</strong></div><div><small>{text.symptom}</small><strong>{summarySymptoms.join(", ")}</strong></div><div><small>{text.priority}</small><strong>{priority==="urgent"?`⚡ ${text.urgent}`:`📋 ${text.normal}`}</strong></div><div><small>{text.delivery}</small><strong>{deliveryMethod==="store"?`🏪 ${text.storeDropoff}`:`📦 ${text.onlineShipping}`}</strong>{deliveryMethod==="shipping"&&<p>{returnAddress}</p>}</div><div><small>{text.estimateTitle}</small><strong>{estimate.totalMin.toLocaleString()}–{estimate.totalMax.toLocaleString()} {language==="th"?"บาท":"THB"}</strong><p>{text.estimateNotice}</p></div><div><small>{text.contact}</small><strong>{name} · {phone}</strong></div></div>{priority==="urgent"&&<p className="priority-summary-notice">ⓘ {text.priorityNotice}</p>}{error && <p className="form-error" role="alert">{error}</p>}<div className="wizard-actions"><button type="button" onClick={() => setStep(2)}>{text.edit}</button><button className="primary-action" type="submit" disabled={saving}>{saving ? text.saving : text.confirm}</button></div></section>}
      </form>
    </main>
  );
}
