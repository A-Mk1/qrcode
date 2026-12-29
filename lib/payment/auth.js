/* الجلسة والحماية: كوكي موقّع (HMAC) + رمز CSRF + قفل المحاولات الفاشلة + كلمة مرور bcrypt */
import crypto from "node:crypto";
import bcrypt from "bcryptjs";
import { loadAdmin, updateAdmin } from "./store";
import { ApiError } from "./sanitize";

export const COOKIE = "moka_pay_sid";
export const COOKIE_PATH = "/api/payment"; /* الكوكي لا يُرسَل إلا لمسارات هذه المنظومة */
const IDLE = 2 * 60 * 60; /* انتهاء الجلسة بعد ساعتين خمول */
const MAX_FAILS = 5;
const LOCK_MS = 15 * 60 * 1000;

/* ---------- سرّ التوقيع: من البيئة، وإلا يُولَّد مرة واحدة ويُحفظ في admin.json ---------- */
async function secret() {
  if (process.env.PAYMENT_SESSION_SECRET) return process.env.PAYMENT_SESSION_SECRET;
  const a = await loadAdmin();
  if (a.secret) return a.secret;
  const n = await updateAdmin((x) => (x.secret ? x : { ...x, secret: crypto.randomBytes(32).toString("hex") }));
  return n.secret;
}

const sha = (s) => crypto.createHash("sha256").update(String(s)).digest();
export const safeEq = (a, b) => crypto.timingSafeEqual(sha(a), sha(b));

async function sign(payload) {
  const p = Buffer.from(JSON.stringify(payload)).toString("base64url");
  const h = crypto.createHmac("sha256", await secret()).update(p).digest("base64url");
  return p + "." + h;
}
async function verify(tok) {
  if (!tok || typeof tok !== "string") return null;
  const [p, h] = tok.split(".");
  if (!p || !h) return null;
  const expect = crypto.createHmac("sha256", await secret()).update(p).digest();
  const got = Buffer.from(h, "base64url");
  if (got.length !== expect.length || !crypto.timingSafeEqual(got, expect)) return null;
  try {
    const d = JSON.parse(Buffer.from(p, "base64url").toString("utf8"));
    return d.exp > Date.now() / 1000 ? d : null;
  } catch {
    return null;
  }
}

const isHttps = (req) => req.headers.get("x-forwarded-proto") === "https" || req.nextUrl.protocol === "https:";

/* الجلسة الحالية، أو null. تبطل الجلسات القديمة تلقائياً عند تغيير بيانات الدخول (ver) */
export async function getSession(req) {
  const d = await verify(req.cookies.get(COOKIE)?.value);
  if (!d) return null;
  const a = await loadAdmin();
  if ((a.ver || 1) !== d.ver) return null;
  return d;
}

export async function issue(res, req, s) {
  const sess = { u: s.u, ver: s.ver, csrf: s.csrf, exp: Math.floor(Date.now() / 1000) + IDLE };
  res.cookies.set(COOKIE, await sign(sess), {
    httpOnly: true, sameSite: "strict", secure: isHttps(req), path: COOKIE_PATH, maxAge: IDLE,
  });
  return sess;
}
export function clear(res, req) {
  res.cookies.set(COOKIE, "", { httpOnly: true, sameSite: "strict", secure: isHttps(req), path: COOKIE_PATH, maxAge: 0 });
}
export const newCsrf = () => crypto.randomBytes(32).toString("hex");

/* ---------- حماية الطلبات المُغيِّرة للبيانات ---------- */
export function sameOrigin(req) {
  const o = req.headers.get("origin");
  if (!o) return;
  const host = req.headers.get("x-forwarded-host") || req.headers.get("host") || "";
  let oh = "";
  try { oh = new URL(o).host; } catch {}
  if (oh.toLowerCase() !== host.toLowerCase()) throw new ApiError("طلب مرفوض", 403);
}
export function checkCsrf(req, sess) {
  const t = req.headers.get("x-csrf-token") || "";
  if (!sess?.csrf || !t || !safeEq(sess.csrf, t)) throw new ApiError("رمز الحماية غير صالح، أعد تحميل الصفحة", 403);
}

/* ---------- قفل المحاولات الفاشلة (في الذاكرة، لكل IP) ---------- */
const attempts = new Map();
export const clientIp = (req) =>
  req.headers.get("x-real-ip") || (req.headers.get("x-forwarded-for") || "").split(",")[0].trim() || "unknown";
export function lockCheck(ip) {
  const e = attempts.get(ip);
  if (e && e.until > Date.now()) throw new ApiError(`محاولات كثيرة. حاول بعد ${Math.ceil((e.until - Date.now()) / 60000)} دقيقة`, 429);
}
export async function lockFail(ip) {
  const now = Date.now();
  const e = attempts.get(ip) || { n: 0, last: 0, until: 0 };
  if (e.last < now - LOCK_MS) e.n = 0;
  e.n++; e.last = now;
  if (e.n >= MAX_FAILS) { e.until = now + LOCK_MS; e.n = 0; }
  attempts.set(ip, e);
  if (attempts.size > 5000) for (const [k, v] of attempts) if (v.until < now && v.last < now - LOCK_MS) attempts.delete(k);
  await new Promise((r) => setTimeout(r, 400)); /* إبطاء التخمين */
}
export const lockClear = (ip) => attempts.delete(ip);

/* ---------- بيانات الدخول ----------
   أول مرة (لا يوجد admin.json): تُؤخذ من PAYMENT_ADMIN_USER و PAYMENT_ADMIN_PASS (أو PAYMENT_ADMIN_PASS_HASH) في .env.local،
   وعند أول دخول ناجح تُحفظ مجزّأة في admin.json ويُهمَل ما في البيئة بعدها (لأن التغيير من اللوحة يكتب في الملف). */
export async function checkLogin(username, password) {
  const a = await loadAdmin();
  let user = a.user, hash = a.passHash, boot = false;
  if (!user || !hash) {
    const eu = process.env.PAYMENT_ADMIN_USER, ep = process.env.PAYMENT_ADMIN_PASS, eh = process.env.PAYMENT_ADMIN_PASS_HASH;
    if (!eu || !(ep || eh)) throw new ApiError("لم تُضبط بيانات الدخول: أضف PAYMENT_ADMIN_USER و PAYMENT_ADMIN_PASS في .env.local ثم أعد تشغيل التطبيق", 500);
    user = eu;
    hash = eh || (await bcrypt.hash(ep, 10));
    boot = true;
  }
  const okU = safeEq(user, username);
  const okP = await bcrypt.compare(password, hash);
  if (!(okU && okP)) return null;
  if (boot) await updateAdmin((x) => ({ ...x, user, passHash: hash, ver: x.ver || 1 }));
  const fresh = await loadAdmin();
  return { u: fresh.user, ver: fresh.ver || 1 };
}

export async function changeCredentials(current, newUser, newPass) {
  const a = await loadAdmin();
  if (!a.passHash || !(await bcrypt.compare(current, a.passHash))) return null;
  let user = (newUser || "").trim() || a.user;
  if (!/^[A-Za-z0-9_.@-]{3,32}$/.test(user)) throw new ApiError("اسم المستخدم من 3 إلى 32 حرفاً (إنجليزي أو أرقام أو _ . @ -)");
  let hash = a.passHash;
  if (newPass) {
    if (newPass.length < 8 || newPass.length > 200) throw new ApiError("كلمة المرور الجديدة 8 أحرف على الأقل");
    hash = await bcrypt.hash(newPass, 10);
  }
  const n = await updateAdmin((x) => ({ ...x, user, passHash: hash, ver: (x.ver || 1) + 1 }));
  return { u: n.user, ver: n.ver };
}
