/* تنقية كل ما يصل من لوحة التحكم قبل حفظه (نفس قواعد النسخة السابقة) */

export class ApiError extends Error {
  constructor(message, status = 400) {
    super(message);
    this.status = status;
  }
}

export const clean = (v, max = 200) => {
  if (typeof v !== "string" && typeof v !== "number") return "";
  return String(v).replace(/[\u0000-\u001F\u007F]/g, "").trim().slice(0, max);
};

/* http/https فقط: يمنع javascript: وغيره */
export const safeUrl = (v) => {
  const s = clean(v, 500);
  return /^https?:\/\/[^\s<>"'\\]+$/i.test(s) ? s : "";
};

/* مسار داخل /payment/ أو رابط https (للشعار الرئيسي) */
export const safePath = (v) => {
  const s = clean(v, 300);
  if (/^\/payment\/[A-Za-z0-9_.\-]{1,80}$/.test(s) && !s.includes("..")) return s;
  return safeUrl(s);
};

/* صورة محفظة: ملف داخل /payment/ أو صورة مرفوعة من اللوحة (data URL) */
export const safeImg = (v) => {
  if (typeof v !== "string") return "";
  const s = v.trim();
  if (!s || s.length > 400000) return "";
  if (/^\/payment\/[A-Za-z0-9_.\-]{1,80}$/.test(s) && !s.includes("..")) return s;
  if (/^data:image\/(png|jpeg|webp|gif);base64,[A-Za-z0-9+/=]+$/.test(s)) return s;
  return "";
};

export const safeColor = (v) => {
  const s = clean(v, 7);
  return /^#[0-9a-fA-F]{6}$/.test(s) ? s.toLowerCase() : "#2b3190";
};

const nextId = (used) => (used.size ? Math.max(...used) : 0) + 1;
const toId = (v) => {
  const n = Number(v);
  return Number.isSafeInteger(n) && n > 0 ? n : 0;
};

export function cleanWallets(list) {
  const out = [];
  const used = new Set();
  if (!Array.isArray(list)) return out;
  for (const w of list.slice(0, 50)) {
    if (!w || typeof w !== "object") continue;
    const n = clean(w.n, 60);
    if (!n) continue;
    let id = toId(w.id);
    if (!id || used.has(id)) id = nextId(used);
    used.add(id);
    out.push({
      id, n, c: safeColor(w.c), img: safeImg(w.img),
      account: clean(w.account, 64), link: safeUrl(w.link), active: w.active !== false,
    });
  }
  return out;
}

export function cleanCfg(c) {
  if (!c || typeof c !== "object" || Array.isArray(c)) throw new ApiError("بيانات غير صالحة");
  const branches = [];
  const used = new Set();
  const src = Array.isArray(c.branches) ? c.branches : [];
  for (const b of src.slice(0, 100)) {
    if (!b || typeof b !== "object") continue;
    const n = clean(b.n, 60);
    if (!n) throw new ApiError("يوجد فرع بلا اسم");
    let id = toId(b.id);
    if (!id || used.has(id)) id = nextId(used);
    used.add(id);
    branches.push({ id, n, wallets: cleanWallets(b.wallets) });
  }
  const app = c.app && typeof c.app === "object" ? c.app : {};
  return {
    branch: clean(c.branch, 60),
    payUrl: safeUrl(c.payUrl),
    logo: safePath(c.logo),
    app: { link: safeUrl(app.link), play: safeUrl(app.play), ios: safeUrl(app.ios) },
    branches,
    wallets: cleanWallets(c.wallets),
  };
}
