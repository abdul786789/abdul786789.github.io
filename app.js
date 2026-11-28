// ---------- ตรวจอุปกรณ์: มือถือ = ถ่ายภาพอย่างเดียว / คอม = browse ได้ ----------
const isMobile = /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent) ||
  (window.matchMedia && matchMedia("(pointer: coarse)").matches && innerWidth < 900);
document.getElementById(isMobile ? "mobileBox" : "desktopBox").hidden = false;

// ---------- โหลดฟังก์ชันตรวจสอบจาก test.txt ----------
let checkFn = null;
const ready = fetch("test.txt").then(r => r.text()).then(code => {
  checkFn = new Function(code + "\nreturn checkBase64Image;")();
}).catch(() => showResult({ safe: false, findings: ["โหลด test.txt ไม่ได้ (ต้องเปิดผ่าน web server / GitHub Pages ไม่ใช่ file://)"] }));

// ---------- IndexedDB เก็บรูปที่ผ่านแล้ว ----------
const dbp = new Promise((res, rej) => {
  const rq = indexedDB.open("imgcheck", 1);
  rq.onupgradeneeded = () => rq.result.createObjectStore("passed", { keyPath: "id", autoIncrement: true });
  rq.onsuccess = () => res(rq.result); rq.onerror = () => rej(rq.error);
});
const tx = async (mode, fn) => { const db = await dbp; return new Promise((res, rej) => {
  const t = db.transaction("passed", mode), rq = fn(t.objectStore("passed"));
  t.oncomplete = () => res(rq && rq.result); t.onerror = () => rej(t.error); }); };
const allPassed = () => tx("readonly", s => s.getAll());
const addPassed = rec => tx("readwrite", s => s.add(rec));
const clearAll = () => tx("readwrite", s => s.clear());

// ---------- UI ----------
const $ = id => document.getElementById(id);
function showResult(r, note) {
  const el = $("result"); el.hidden = false; el.className = "result " + (r.safe ? "ok" : "bad");
  el.innerHTML = (r.safe ? "✅ ผ่าน: ไม่พบ script แฝง" : "❌ ไม่ผ่าน") +
    (r.type ? " (" + r.type + ")" : "") +
    (r.findings.length ? "<ul>" + r.findings.map(f => "<li>" + f.replace(/</g, "&lt;") + "</li>").join("") + "</ul>" : "") +
    (note ? "<small>" + note + "</small>" : "");
}
function fileToDataURL(file) {
  return new Promise((res, rej) => { const fr = new FileReader();
    fr.onload = () => res(fr.result); fr.onerror = rej; fr.readAsDataURL(file); });
}
async function run(payload, fromHistory) {
  await ready; if (!checkFn) return;
  $("preview").src = payload.base64; $("preview").hidden = false;
  const r = checkFn(payload);
  showResult(r, fromHistory ? "ตรวจซ้ำ: ส่งเฉพาะ base64 (ไม่มีชื่อไฟล์)" : "ส่ง base64 + ชื่อไฟล์: " + payload.name);
  if (r.safe && !fromHistory) {
    const all = await allPassed();
    if (!all.some(x => x.base64 === payload.base64)) await addPassed({ name: payload.name, base64: payload.base64, time: Date.now() });
    renderHistory();
  }
}
async function onFile(file) {
  if (!file || !file.type.startsWith("image/")) return showResult({ safe: false, findings: ["ไม่ใช่ไฟล์รูป"] });
  run({ name: file.name, base64: await fileToDataURL(file) }, false);
}
async function renderHistory() {
  const all = (await allPassed()).reverse(), box = $("history");
  box.innerHTML = ""; $("clearBtn").hidden = !all.length;
  all.forEach(rec => { const img = new Image(); img.src = rec.base64; img.title = "ตรวจซ้ำ";
    img.onclick = () => run({ base64: rec.base64 }, true); box.appendChild(img); }); // ไม่ส่ง name
}
$("fileDesktop").onchange = e => { onFile(e.target.files[0]); e.target.value = ""; };
$("fileMobile").onchange = e => { onFile(e.target.files[0]); e.target.value = ""; };
$("clearBtn").onclick = async () => { await clearAll(); renderHistory(); };
if (!isMobile) { // ลากวาง (เฉพาะคอม)
  const card = $("desktopBox").parentElement;
  ["dragover", "dragenter"].forEach(ev => card.addEventListener(ev, e => { e.preventDefault(); card.classList.add("drag"); }));
  ["dragleave", "drop"].forEach(ev => card.addEventListener(ev, () => card.classList.remove("drag")));
  card.addEventListener("drop", e => { e.preventDefault(); onFile(e.dataTransfer.files[0]); });
}
renderHistory();
