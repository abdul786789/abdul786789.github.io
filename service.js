// service.js — ฟังก์ชันตรวจสอบรูป base64 ของหน้าเว็บ
// ใช้ FileTypeValidator (check-base64.js ที่ bundle เป็น web/validator.bundle.js) ตรวจโครงสร้างไฟล์ แล้วสแกนหา script แฝง
//
// payload = { base64, name?, strictExt? }
//   - มี name และ strictExt !== false (คอม): ตรวจตามนามสกุลของไฟล์ ถ้าเนื้อไฟล์ไม่ตรงจะไม่ผ่าน
//   - strictExt === false (มือถือ): ไม่ยึดนามสกุล ตรวจตามเนื้อไฟล์
//   - ไม่มี name (ตรวจซ้ำจากประวัติ): ตรวจตามเนื้อไฟล์
// คืนค่า { safe, type, findings[] }

// ชนิดไฟล์ที่ FileTypeValidator รองรับ (หลัง normalizeExtension)
const SUPPORTED_TYPES = ["jpg", "png", "gif", "tiff", "bmp", "dib", "webp", "ico", "svg", "svgz", "xbm", "pdf", "heic"];

// เดาชนิดไฟล์จากไบต์แรก (ใช้เมื่อไม่มี/ไม่รู้จักนามสกุล)
function sniffType(base64) {
  const head = base64.replace(/^data:[^,]*,/, "").replace(/\s/g, "").slice(0, 32);
  let s;
  try { s = atob(head.slice(0, head.length - (head.length % 4))); } catch (e) { return null; }
  const at = (i) => s.charCodeAt(i);
  if (s.startsWith("\x89PNG")) return "png";
  if (at(0) === 0xFF && at(1) === 0xD8) return "jpg";
  if (s.startsWith("GIF8")) return "gif";
  if (s.startsWith("RIFF") && s.slice(8, 12) === "WEBP") return "webp";
  if (s.startsWith("BM")) return "bmp";
  if (s.startsWith("II*\0") || s.startsWith("MM\0*")) return "tiff";
  if (s.startsWith("\0\0\x01\0")) return "ico";
  if (at(0) === 0x1F && at(1) === 0x8B) return "svgz";
  if (s.startsWith("%PDF")) return "pdf";
  if (s.slice(4, 8) === "ftyp") return "heic";
  const text = s.replace(/^\xEF\xBB\xBF/, "").trimStart();
  if (text.startsWith("<")) return "svg";
  if (text.startsWith("#") || text.startsWith("/*")) return "xbm";
  return null;
}

function checkBase64Image(payload) {
  const findings = [];

  // 1) เลือกชนิดไฟล์: ตามนามสกุล (คอม) หรือตามเนื้อไฟล์ (มือถือ / ประวัติ / ไม่รู้จักนามสกุล)
  let type = null;
  if (payload.name && payload.strictExt !== false) {
    const m = /\.([^.\/\\]+)$/.exec(payload.name);
    const ext = m ? FileTypeValidator.normalizeExtension(m[1]) : "";
    if (SUPPORTED_TYPES.includes(ext)) type = ext;
  }
  if (!type) type = sniffType(String(payload.base64 || ""));
  if (!type) return { safe: false, type: null, findings: ["ไม่รู้จักชนิดไฟล์"] };

  // 2) โครงสร้างไฟล์ต้องสมบูรณ์ตามชนิดนั้น
  if (!FileTypeValidator.matchesExtension(payload.base64, type)) {
    return { safe: false, type, findings: ["ไฟล์ไม่ถูกต้อง: โครงสร้างไม่ใช่ ." + type + " ที่สมบูรณ์ (เสียหาย/ถูกตัด/เป็นไฟล์ชนิดอื่น)"] };
  }

  // 3) สแกนหา script แฝง (svgz: สแกนเนื้อหาหลังแตกไฟล์)
  const clean = payload.base64.replace(/^data:[^,]*,/, "").replace(/\s/g, "");
  const raw = atob(clean);
  let bytes = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i);
  if (type === "svgz") bytes = new Uint8Array(gunzipSync(bytes));
  let bin = "";
  for (let i = 0; i < bytes.length; i += 32768)
    bin += String.fromCharCode.apply(null, bytes.subarray(i, i + 32768));
  const text = bin.toLowerCase();

  const isSvg = type === "svg" || type === "svgz";
  const patterns = [
    ["<script", "พบแท็ก <script"], ["</script", "พบแท็ก </script>"],
    ["javascript:", "พบ javascript:"], ["vbscript:", "พบ vbscript:"],
    ["<iframe", "พบแท็ก <iframe"], ["<object", "พบแท็ก <object"], ["<embed", "พบแท็ก <embed"],
    ["<?php", "พบ <?php"], ["eval(", "พบ eval("],
    ["document.cookie", "พบ document.cookie"], ["document.write", "พบ document.write"],
    ["fromcharcode", "พบ fromCharCode"], ["powershell", "พบคำว่า powershell"], ["cmd.exe", "พบ cmd.exe"],
    ["this program cannot be run in dos mode", "พบ header ไฟล์ executable (Windows)"]
  ];
  if (!isSvg) patterns.push(["<svg", "พบแท็ก <svg"], ["<html", "พบแท็ก <html"]);
  if (isSvg) patterns.push(["foreignobject", "พบ <foreignObject> ใน SVG"]);
  for (const [p, msg] of patterns) if (text.indexOf(p) !== -1) findings.push(msg);
  if (/[\s"'\/]on[a-z]+\s*=/.test(text)) findings.push("พบ event handler (onxxx=)");

  return { safe: findings.length === 0, type, findings };
}
