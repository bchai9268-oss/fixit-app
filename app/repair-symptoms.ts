export const symptoms = {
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
