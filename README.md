# Base64 Image Checker

ตรวจรูป base64 ว่าโครงสร้างไฟล์สมบูรณ์และไม่มี script แฝง

## ไฟล์ที่เป็นโค้ดจริง (ขึ้น git ตัวหลัก)
- `check-base64.js` — `FileTypeValidator.matchesExtension(base64, ext)` (Node)
- `test-files/` — ชุดเทสต์ (`run-tests.js`, `run-base64-edge.js`, `run-phone-tests.js`)

## หน้าเว็บทดสอบบนมือถือ (ใช้ทดสอบเท่านั้น)
- `index.html`, `style.css`, `app.js`, `service.js`
- `web/validator.bundle.js` — สร้างจาก `check-base64.js` ตัวจริง (เบราว์เซอร์ไม่มี Buffer/zlib จึงต้อง bundle)
- คอม: เลือก/ลากไฟล์ได้ | มือถือ: ถ่ายภาพอย่างเดียว และตัดสินจากเนื้อไฟล์ ไม่ยึดนามสกุล
- รูปที่ผ่านเก็บใน IndexedDB ของเบราว์เซอร์ กดตรวจซ้ำได้ (ส่งเฉพาะ base64 ไม่ส่งชื่อไฟล์)

## คำสั่ง
```
npm install        # เฉพาะตอนต้อง build เว็บใหม่
npm run build:web  # แก้ check-base64.js แล้วต้องรันก่อน deploy เว็บ
npm test           # รันเทสต์ทั้งหมด
```

## นโยบาย "มือถือมาก่อน"
- JPEG มีข้อมูลต่อท้าย EOI ได้ (Motion Photo, HDR gain map, vendor data)
- รองรับ HEIC / HEIF / AVIF
