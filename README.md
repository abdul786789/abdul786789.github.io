# Base64 Image Checker
เว็บตรวจรูป base64 ว่ามี script แฝงหรือไม่ (static: HTML/CSS/JS ล้วน)

- คอม: เลือกไฟล์/ลากวางได้ | มือถือ: ถ่ายภาพอย่างเดียว
- ฟังก์ชันตรวจสอบอยู่ใน `service.js` (`checkBase64Image`) แก้ได้ตรงนั้น
- รูปที่ผ่านเก็บใน IndexedDB ของเบราว์เซอร์ กดตรวจซ้ำได้ (ส่งเฉพาะ base64)
- รันในเครื่อง: `npx serve .` หรือ `python -m http.server` แล้วเปิด http://localhost
- Deploy: GitHub → Settings → Pages → Deploy from branch (main / root)
