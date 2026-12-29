/* واجهة الخادم: بديل api.php
   GET  /api/payment/public?b=ID&branch=NAME   بيانات فرع واحد (المحافظ الفعّالة فقط) للزبون
   GET  /api/payment/me | admin-data           (للمسؤول)
   POST /api/payment/login | logout | save | change-credentials */
import { NextResponse } from "next/server";
import { loadCfg, saveCfg } from "../../../../lib/payment/store";
import { ApiError, cleanCfg, clean } from "../../../../lib/payment/sanitize";
import {
  getSession, issue, clear, newCsrf, sameOrigin, checkCsrf,
  clientIp, lockCheck, lockFail, lockClear, checkLogin, changeCredentials,
} from "../../../../lib/payment/auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAX_BODY = 6_000_000;
const send = (data, status = 200) => NextResponse.json(data, { status, headers: { "Cache-Control": "no-store" } });
const fail = (msg, status = 400) => send({ ok: false, error: msg }, status);

async function body(req) {
  const len = Number(req.headers.get("content-length") || 0);
  if (len > MAX_BODY) throw new ApiError("الحجم كبير جداً", 413);
  try {
    const j = await req.json();
    return j && typeof j === "object" ? j : {};
  } catch {
    return {};
  }
}

/* مسار الزبون: لا يخرج إلا فرع واحد ومحافظه الفعّالة */
async function publicData(req) {
  const sp = req.nextUrl.searchParams;
  const cfg = await loadCfg();
  const bid = sp.get("b") || "";
  let found = null;
  if (bid) found = cfg.branches.find((b) => String(b.id) === bid) || null;
  let bn = clean(sp.get("branch") || "", 60) || cfg.branch;
  if (!found) found = cfg.branches.find((b) => b.n === bn) || null;
  const wallets = (found ? found.wallets : cfg.wallets) || [];
  const pub = wallets
    .filter((w) => w.active !== false)
    .map((w) => ({ id: w.id, n: w.n, c: w.c || "", img: w.img || "", account: w.account || "", link: w.link || "" }));
  return send({ ok: true, branch: found ? found.n : bn, logo: cfg.logo || "", app: cfg.app || {}, wallets: pub });
}

async function handle(req, ctx, method) {
  try {
    const { action } = await ctx.params;

    if (action === "public" && method === "GET") return await publicData(req);

    if (method === "POST") sameOrigin(req);
    const sess = await getSession(req);

    /* ----- بدون جلسة ----- */
    if (action === "me" && method === "GET") {
      if (!sess) return send({ ok: true, auth: false });
      const res = send({ ok: true, auth: true, user: sess.u, csrf: sess.csrf });
      await issue(res, req, sess); /* تجديد مدة الخمول */
      return res;
    }

    if (action === "login" && method === "POST") {
      const ip = clientIp(req);
      lockCheck(ip);
      const b = await body(req);
      const who = await checkLogin(String(b.username ?? ""), String(b.password ?? ""));
      if (!who) { await lockFail(ip); return fail("اسم المستخدم أو كلمة المرور غير صحيحة", 401); }
      lockClear(ip);
      const csrf = newCsrf();
      const res = send({ ok: true, user: who.u, csrf });
      await issue(res, req, { ...who, csrf });
      return res;
    }

    /* ----- تحتاج جلسة ----- */
    if (!sess) return fail("انتهت الجلسة، سجّل الدخول من جديد", 401);

    if (action === "admin-data" && method === "GET") {
      const res = send({ ok: true, cfg: await loadCfg() });
      await issue(res, req, sess);
      return res;
    }

    if (method !== "POST") return fail("الطريقة غير مسموحة", 405);
    checkCsrf(req, sess);

    if (action === "logout") {
      const res = send({ ok: true });
      clear(res, req);
      return res;
    }

    if (action === "save") {
      const b = await body(req);
      const cfg = cleanCfg(b.cfg);
      await saveCfg(cfg);
      const res = send({ ok: true, cfg });
      await issue(res, req, sess);
      return res;
    }

    if (action === "change-credentials") {
      const ip = clientIp(req);
      lockCheck(ip);
      const b = await body(req);
      const who = await changeCredentials(String(b.current_password ?? ""), String(b.new_username ?? ""), String(b.new_password ?? ""));
      if (!who) { await lockFail(ip); return fail("كلمة المرور الحالية غير صحيحة", 403); }
      lockClear(ip);
      const csrf = newCsrf();
      const res = send({ ok: true, user: who.u, csrf });
      await issue(res, req, { ...who, csrf }); /* جلسة جديدة، والقديمة (حتى على أجهزة أخرى) تبطل */
      return res;
    }

    return fail("طلب غير معروف", 404);
  } catch (e) {
    if (e instanceof ApiError) return fail(e.message, e.status);
    console.error("[payment api]", e);
    return fail("خطأ داخلي في الخادم", 500);
  }
}

export const GET = (req, ctx) => handle(req, ctx, "GET");
export const POST = (req, ctx) => handle(req, ctx, "POST");
