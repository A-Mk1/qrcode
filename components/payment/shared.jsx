/* eslint-disable @next/next/no-img-element */
/* مساعدات مشتركة بين صفحة الزبون واللوحة: الاتصال بالـ API ومكوّن الشعار */
let csrf = "";

/* api(action, body?, qs?) : بدون body = GET، ومع body = POST مع رمز CSRF
   اسم العملية يحوَّل: change_credentials -> /api/payment/change-credentials */
export const api = async (action, body, qs = "") => {
  const o = { credentials: "same-origin", headers: {} };
  if (body !== undefined) {
    o.method = "POST";
    o.headers["Content-Type"] = "application/json";
    o.headers["X-CSRF-Token"] = csrf;
    o.body = JSON.stringify(body);
  }
  try {
    const r = await fetch("/api/payment/" + action.replace(/_/g, "-") + qs, o);
    const j = await r.json();
    if (j.csrf) csrf = j.csrf;
    j.status = r.status;
    return j;
  } catch (e) {
    return { ok: false, error: "تعذّر الاتصال بالخادم", status: 0 };
  }
};

export const Logo = ({ w, cls = "" }) => (
  <div className={"lg " + (w.img ? "im " : "") + cls}>{w.img ? <img alt="" src={w.img} /> : (w.n || "؟")[0]}</div>
);

export const clone = (x) => JSON.parse(JSON.stringify(x));
