// service.js — ฟังก์ชันตรวจสอบรูป base64 (index.html โหลดไฟล์นี้ แล้ว app.js เรียกใช้ตรงๆ)
// รับ payload = { base64: "...", name?: "ชื่อไฟล์" }  (ถ้าเป็นรูปเดิมจากประวัติ จะไม่มี name)
// คืนค่า { safe: boolean, type: string|null, findings: string[] }
function checkBase64Image(payload) {
  const findings = [];
  let b64 = String(payload.base64 || "");
  let declaredMime = null;

  // แยก data URL prefix
  const m = b64.match(/^data:([^;,]+)?(;base64)?,/i);
  if (m) { declaredMime = (m[1] || "").toLowerCase(); b64 = b64.slice(m[0].length); }
  b64 = b64.replace(/\s+/g, "");

  let bin;
  try { bin = atob(b64); } catch (e) {
    return { safe: false, type: null, findings: ["base64 ไม่ถูกต้อง"] };
  }
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);

  // 1) ตรวจ magic bytes ว่าเป็นรูปจริง
  const starts = (sig, off = 0) => sig.every((v, i) => bytes[off + i] === v);
  let type = null;
  if (starts([0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A])) type = "image/png";
  else if (starts([0xFF, 0xD8, 0xFF])) type = "image/jpeg";
  else if (starts([0x47, 0x49, 0x46, 0x38])) type = "image/gif";
  else if (starts([0x52, 0x49, 0x46, 0x46]) && starts([0x57, 0x45, 0x42, 0x50], 8)) type = "image/webp";
  else if (starts([0x42, 0x4D])) type = "image/bmp";
  if (!type) findings.push("ไม่ใช่ไฟล์รูป raster ที่รองรับ (PNG/JPEG/GIF/WEBP/BMP)");
  if (type && declaredMime && declaredMime.startsWith("image/") && declaredMime !== type)
    findings.push("MIME ที่ประกาศ (" + declaredMime + ") ไม่ตรงกับเนื้อไฟล์ (" + type + ")");

  // 2) มีข้อมูลต่อท้ายหลังจบไฟล์รูปหรือไม่ (ที่ซ่อน payload)
  const lastIndex = (sig) => {
    for (let i = bytes.length - sig.length; i >= 0; i--) {
      let ok = true;
      for (let j = 0; j < sig.length; j++) if (bytes[i + j] !== sig[j]) { ok = false; break; }
      if (ok) return i;
    }
    return -1;
  };
  let end = -1;
  if (type === "image/png") { const i = lastIndex([0x49, 0x45, 0x4E, 0x44]); if (i >= 0) end = i + 8; }
  if (type === "image/jpeg") { const i = lastIndex([0xFF, 0xD9]); if (i >= 0) end = i + 2; }
  if (type === "image/gif") { const i = lastIndex([0x3B]); if (i >= 0) end = i + 1; }
  if (end > 0 && bytes.length - end > 16)
    findings.push("พบข้อมูลต่อท้ายหลังจบไฟล์รูป " + (bytes.length - end) + " bytes");

  // 3) สแกนหา pattern ของ script
  const text = bin.toLowerCase();
  const patterns = [
    ["<script", "พบแท็ก <script"],
    ["</script", "พบแท็ก </script>"],
    ["javascript:", "พบ javascript:"],
    ["vbscript:", "พบ vbscript:"],
    ["onerror=", "พบ onerror="],
    ["onload=", "พบ onload="],
    ["onclick=", "พบ onclick="],
    ["<iframe", "พบแท็ก <iframe"],
    ["<object", "พบแท็ก <object"],
    ["<embed", "พบแท็ก <embed"],
    ["<svg", "พบแท็ก <svg"],
    ["<html", "พบแท็ก <html"],
    ["<?php", "พบ <?php"],
    ["eval(", "พบ eval("],
    ["document.cookie", "พบ document.cookie"],
    ["document.write", "พบ document.write"],
    ["fromcharcode", "พบ fromCharCode"],
    ["powershell", "พบคำว่า powershell"],
    ["cmd.exe", "พบ cmd.exe"],
    ["mz\u0090\u0000", "พบ header ไฟล์ executable (MZ)"]
  ];
  for (const [p, msg] of patterns) if (text.indexOf(p) !== -1) findings.push(msg);

  return { safe: findings.length === 0, type, findings };
}
