/* لوحة التحكم: تسجيل دخول + إدارة المحافظ والفروع (تُحفظ في private/wallets.json على الخادم) + تغيير بيانات الدخول */
"use client";
/* eslint-disable */
import { useState, useEffect } from "react";
import { Logo, clone, api } from "./shared";
import "./payment.css";

/* ===== رمز QR (SVG من مكتبة assets/qrcode.js) ===== */
function QR({ text }) {
  const [st, setSt] = useState(typeof window !== "undefined" && window.qrcode ? "ok" : "load");
  useEffect(() => {
    if (window.qrcode) return setSt("ok");
    const el = document.createElement("script");
    el.src = "/payment/qrcode.js";
    el.onload = () => setSt("ok");
    el.onerror = () => setSt("err");
    document.head.appendChild(el);
  }, []);
  if (st === "err") return <p className="note">تعذّر تحميل مكتبة الباركود (public/payment/qrcode.js)</p>;
  if (st !== "ok") return null;
  const q = window.qrcode(0, "M");
  q.addData(text); q.make();
  return <div className="qrbox" dangerouslySetInnerHTML={{ __html: q.createSvgTag({ cellSize: 6, margin: 4, scalable: true }) }} />;
}

const shrink = (file, cb) => {
  const r = new FileReader();
  r.onload = () => {
    const im = new Image();
    im.onload = () => {
      const k = Math.min(1, 160 / Math.max(im.width, im.height)), c = document.createElement("canvas");
      c.width = im.width * k; c.height = im.height * k;
      c.getContext("2d").drawImage(im, 0, 0, c.width, c.height);
      cb(c.toDataURL("image/webp", 0.9));
    };
    im.src = r.result;
  };
  r.readAsDataURL(file);
};

const normalize = (c) => ({
  branch: "", payUrl: "", logo: "", wallets: [], ...c,
  app: { link: "", play: "", ios: "", ...(c.app || {}) },
  branches: (c.branches || []).map((b) => ({ ...b, wallets: b.wallets || [] })),
});
/* عند النسخ لفرع آخر نفرّغ أرقام الحسابات حتى لا يُنسخ حساب فرع إلى فرع غيره */
const blankAcc = (ws) => clone(ws).map((w) => ({ ...w, account: "" }));
const LTR = { direction: "ltr" };

/* ===== تسجيل الدخول ===== */
function Login({ onDone }) {
  const [u, setU] = useState(""), [p, setP] = useState(""), [err, setErr] = useState(""), [busy, setBusy] = useState(false);
  const go = async (e) => {
    e.preventDefault(); setBusy(true); setErr("");
    const j = await api("login", { username: u, password: p });
    setBusy(false);
    if (j.ok) onDone(j.user); else { setErr(j.error || "فشل الدخول"); setP(""); }
  };
  return (
    <div className="adm login">
      <div className="pn">
        <h1>تسجيل الدخول</h1>
        <p className="note">لوحة تحكم موكا</p>
        <form className="fm" onSubmit={go}>
          <label>اسم المستخدم<input id="login-user" name="username" style={LTR} autoComplete="username" value={u} onChange={(e) => setU(e.target.value)} autoFocus /></label>
          <label>كلمة المرور<input id="login-pass" name="password" style={LTR} type="password" autoComplete="current-password" value={p} onChange={(e) => setP(e.target.value)} /></label>
          {err && <div className="err">{err}</div>}
          <button className="b p" disabled={busy || !u || !p}>{busy ? "..." : "دخول"}</button>
        </form>
      </div>
    </div>
  );
}

/* ===== تغيير اسم المستخدم / كلمة المرور ===== */
function Creds({ user, onChanged }) {
  const [cp, setCp] = useState(""), [nu, setNu] = useState(user), [np, setNp] = useState(""), [np2, setNp2] = useState("");
  const [msg, setMsg] = useState(null), [busy, setBusy] = useState(false);
  const go = async (e) => {
    e.preventDefault(); setMsg(null);
    if (!cp) return setMsg({ e: "اكتب كلمة المرور الحالية" });
    if (np && np.length < 8) return setMsg({ e: "كلمة المرور الجديدة 8 أحرف على الأقل" });
    if (np !== np2) return setMsg({ e: "تأكيد كلمة المرور غير مطابق" });
    if (!np && nu === user) return setMsg({ e: "لم تغيّر شيئاً" });
    setBusy(true);
    const j = await api("change_credentials", { current_password: cp, new_username: nu, new_password: np });
    setBusy(false);
    if (j.ok) { onChanged(j.user); setCp(""); setNp(""); setNp2(""); setMsg({ ok: "تم تحديث بيانات الدخول" }); }
    else setMsg({ e: j.error || "فشل التحديث" });
  };
  return (
    <div className="pn">
      <h2>بيانات الدخول</h2>
      <form className="fm" onSubmit={go}>
        <label>اسم المستخدم<input id="cred-user" name="username" style={LTR} autoComplete="username" value={nu} onChange={(e) => setNu(e.target.value)} /></label>
        <label>كلمة المرور الحالية<input id="cred-current" name="current_password" style={LTR} type="password" autoComplete="current-password" value={cp} onChange={(e) => setCp(e.target.value)} /></label>
        <div className="two">
          <label>كلمة مرور جديدة (اتركها فارغة للإبقاء)<input id="cred-new" name="new_password" style={LTR} type="password" autoComplete="new-password" value={np} onChange={(e) => setNp(e.target.value)} /></label>
          <label>تأكيد كلمة المرور الجديدة<input id="cred-new2" name="confirm_password" style={LTR} type="password" autoComplete="new-password" value={np2} onChange={(e) => setNp2(e.target.value)} /></label>
        </div>
        {msg && <div className={msg.e ? "err" : "okm"}>{msg.e || msg.ok}</div>}
        <button className="b p" disabled={busy}>{busy ? "..." : "تحديث بيانات الدخول"}</button>
      </form>
    </div>
  );
}

/* ===== فحص الحماية: يجرّب فتح الملفات الحساسة من المتصفح ===== */
function SecCheck() {
  const [res, setRes] = useState(null), [busy, setBusy] = useState(false);
  const run = async () => {
    setBusy(true);
    const tests = [["/data/payment/wallets.json", '"branches"'], ["/data/payment/admin.json", "passHash"], ["/payment/private/.env.php", "ADMIN_"], ["/payment/private/wallets.php", '"branches"'], ["/payment/api.php", "ENV_FILE"]];
    const out = [];
    for (const [u, m] of tests) {
      let st = 0, leak = false;
      try { const r = await fetch(u + "?t=" + Date.now(), { cache: "no-store" }); st = r.status; leak = (await r.text()).includes(m); } catch (e) {}
      out.push({ u, st, leak });
    }
    setRes({ https: location.protocol === "https:", out });
    setBusy(false);
  };
  return (
    <div className="pn">
      <h2>فحص الحماية</h2>
      <p className="note">يجرّب فتح الملفات الحساسة مباشرة من المتصفح للتأكد أنها غير مكشوفة.</p>
      <button className="b" disabled={busy} onClick={run}>{busy ? "..." : "تشغيل الفحص"}</button>
      {res && (
        <div style={{ marginTop: 10 }}>
          <div className={res.https ? "okm" : "err"}>{res.https ? "✓ الاتصال مشفّر (HTTPS)" : "✗ الصفحة تعمل بدون HTTPS"}</div>
          {res.out.map((r) => (
            <div key={r.u} className={r.leak ? "err" : "okm"} style={{ direction: "ltr", textAlign: "start" }}>
              {r.leak ? "✗ مكشوف: " : "✓ محمي: "}{r.u} ({r.st || "—"})
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

/* ===== لوحة التحكم ===== */
function Panel({ init, user, setUser, onOut, reload }) {
  const [cfg, setCfg] = useState(init);
  const [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const [form, setForm] = useState(null);
  const [newB, setNewB] = useState("");
  const [curId, setCurId] = useState(null);
  const [src, setSrc] = useState("");

  useEffect(() => {
    const h = (e) => { if (dirty) { e.preventDefault(); e.returnValue = ""; } };
    addEventListener("beforeunload", h);
    return () => removeEventListener("beforeunload", h);
  }, [dirty]);

  /* التعديلات تبقى في الصفحة حتى الضغط على «حفظ على الخادم» */
  const save = (next) => { setCfg(next); setDirty(true); setMsg(""); };
  const commit = async () => {
    setBusy(true);
    const j = await api("save", { cfg });
    setBusy(false);
    if (j.status === 401) return onOut();
    if (j.ok) { setCfg(normalize(j.cfg)); setDirty(false); setMsg("تم الحفظ على الخادم ✓"); }
    else alert(j.error || "فشل الحفظ");
  };
  const logout = async () => { await api("logout", {}); onOut(); };

  const branches = cfg.branches;
  const ci = Math.max(0, branches.findIndex((b) => b.id === curId));
  const cur = branches[ci]; /* الفرع الذي تديره الآن */

  /* ----- محافظ الفرع الحالي ----- */
  const setBranch = (i, fn) => save({ ...cfg, branches: branches.map((b, k) => (k === i ? fn(b) : b)) });
  const setW = (fn) => setBranch(ci, (b) => ({ ...b, wallets: fn(b.wallets.slice()) }));
  const setApp = (k, v) => save({ ...cfg, app: { ...cfg.app, [k]: v } });
  const move = (i, d) => setW((a) => { const j = i + d; if (j >= 0 && j < a.length) [a[i], a[j]] = [a[j], a[i]]; return a; });
  const toggle = (i) => setW((a) => { a[i] = { ...a[i], active: a[i].active === false }; return a; });
  const del = (i) => confirm("حذف هذه المحفظة من " + cur.n + " نهائياً؟") && setW((a) => { a.splice(i, 1); return a; });
  const submit = () => {
    if (!form.n.trim()) return alert("اكتب اسم المحفظة");
    setW((a) => { const i = a.findIndex((x) => x.id === form.id); i < 0 ? a.push(form) : (a[i] = form); return a; });
    setForm(null);
  };
  const copyW = () => {
    const s = branches.find((b) => String(b.id) === src);
    if (s && confirm("استبدال محافظ " + cur.n + " بمحافظ " + s.n + "؟ (تُنسخ المحافظ بدون أرقام الحسابات)")) { setBranch(ci, (b) => ({ ...b, wallets: blankAcc(s.wallets) })); setSrc(""); }
  };

  /* ----- الفروع ----- */
  const renameB = (i, v) => save({ ...cfg, branch: cfg.branch === branches[i].n ? v : cfg.branch, branches: branches.map((b, k) => (k === i ? { ...b, n: v } : b)) });
  const delB = (i) => confirm("حذف هذا الفرع مع كل محافظه؟") && save({ ...cfg, branches: branches.filter((_, k) => k !== i) });
  const addB = () => {
    if (!newB.trim()) return;
    const id = Date.now();
    save({ ...cfg, branches: [...branches, { id, n: newB.trim(), wallets: blankAcc(cur ? cur.wallets : cfg.wallets) }] });
    setCurId(id); setNewB("");
  };

  /* ----- نسخة احتياطية ----- */
  const exportJson = () => {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([JSON.stringify(cfg, null, 2)], { type: "application/json" }));
    a.download = "wallets-backup.json"; a.click();
  };
  const importJson = (e) => {
    const fl = e.target.files[0]; if (!fl) return;
    const r = new FileReader();
    r.onload = () => { try { save(normalize(JSON.parse(r.result))); } catch (x) { alert("ملف غير صالح"); } };
    r.readAsText(fl);
    e.target.value = "";
  };
  const f = (k) => ({ id: "w-" + k, name: "wallet_" + k, value: form[k] || "", onChange: (e) => setForm({ ...form, [k]: e.target.value }) });
  const qrUrl = cur ? cfg.payUrl + "?b=" + cur.id : "";

  return (
    <div className="adm">
      <div className="hd">
        <h1>لوحة التحكم</h1>
        <button className="b" onClick={logout}>خروج ({user})</button>
      </div>
      <p className="note">التعديلات لا تظهر للعملاء إلا بعد الضغط على «حفظ على الخادم».</p>
      <div className="tools">
        <button className="b p" disabled={busy || !dirty} onClick={commit}>{busy ? "جارٍ الحفظ..." : "حفظ على الخادم"}</button>
        <button className="b" onClick={exportJson}>نسخة احتياطية</button>
        <label className="b">استيراد ملف<input id="import-file" name="import_file" type="file" accept=".json" hidden onChange={importJson} /></label>
        <a className="b" href={location.pathname.replace(/\/admin\/?$/, "") + (cur ? "?b=" + cur.id : "")} target="_blank" rel="noopener">معاينة المحفوظ</a>
        <button className="b d" disabled={!dirty} onClick={() => confirm("تجاهل التعديلات غير المحفوظة؟") && reload()}>تراجع عن التعديلات</button>
      </div>

      {cur && (
        <>
          <div className="pn">
            <h2>الفرع الذي تديره</h2>
            <div className="fm"><label>اختر الفرع لتعديل محافظه<select id="cur-branch" name="cur_branch" value={cur.id} onChange={(e) => { setCurId(Number(e.target.value)); setForm(null); }}>{branches.map((b) => <option key={b.id} value={b.id}>{b.n}</option>)}</select></label></div>
          </div>

          <div className="pn">
            <h2>محافظ: {cur.n}</h2>
            <div className="tools">
              <button className="b p" onClick={() => setForm({ id: Date.now(), n: "", c: "#2b3190", img: "", account: "", link: "", active: true })}>+ إضافة محفظة</button>
              <select id="copy-src" name="copy_src" className="inp" value={src} onChange={(e) => setSrc(e.target.value)}>
                <option value="">نسخ المحافظ من فرع آخر…</option>
                {branches.filter((_, k) => k !== ci).map((b) => <option key={b.id} value={b.id}>{b.n}</option>)}
              </select>
              <button className="b" disabled={!src} onClick={copyW}>نسخ</button>
            </div>
            {cur.wallets.length === 0 && <p className="note">لا توجد محافظ لهذا الفرع بعد.</p>}
            {cur.wallets.map((w, i) => (
              <div key={w.id} className={"row" + (w.active === false ? " off" : "")}>
                <Logo w={{ ...w }} />
                <div className="nfo"><b>{w.n}</b> <span className="chip">{w.active === false ? "معلّقة" : "فعّالة"}</span><small>{w.account || "— بلا رقم حساب —"}</small></div>
                <div className="acts">
                  <button className="b" onClick={() => move(i, -1)}>▲</button>
                  <button className="b" onClick={() => move(i, 1)}>▼</button>
                  <button className="b" onClick={() => toggle(i)}>{w.active === false ? "تفعيل" : "تعليق"}</button>
                  <button className="b" onClick={() => setForm({ ...w })}>تعديل</button>
                  <button className="b d" onClick={() => del(i)}>حذف</button>
                </div>
              </div>
            ))}
          </div>

          {form && (
            <div className="modal" onClick={(e) => e.target === e.currentTarget && setForm(null)}>
            <div className="pn">
              <h2>{cur.wallets.some((x) => x.id === form.id) ? "تعديل محفظة" : "محفظة جديدة"} ({cur.n})</h2>
              <div className="fm">
                <label>اسم المحفظة<input {...f("n")} /></label>
                <label>رقم الحساب (خاص بهذا الفرع)<input {...f("account")} style={LTR} /></label>
                <label>رابط فتح التطبيق (اختياري، https فقط)<input {...f("link")} style={LTR} /></label>
                <div className="two">
                  <label>اللون<input type="color" {...f("c")} /></label>
                  <label>رفع شعار<input id="logo-file" name="logo_file" type="file" accept="image/*" onChange={(e) => e.target.files[0] && shrink(e.target.files[0], (d) => setForm({ ...form, img: d }))} /></label>
                </div>
                <label>أو مسار ملف الشعار (مثال: /payment/jj.webp)<input {...f("img")} style={LTR} /></label>
                <div className="tools"><button className="b p" onClick={submit}>حفظ</button><button className="b" onClick={() => setForm(null)}>إلغاء</button></div>
              </div>
            </div>
            </div>
          )}
        </>
      )}

      <div className="pn">
        <h2>إدارة الفروع</h2>
        {branches.map((b, i) => (
          <div key={b.id} className={"row" + (cur && b.id === cur.id ? " sel" : "")}>
            <input id={"branch-name-" + b.id} name={"branch_name_" + b.id} className="inp" value={b.n} onChange={(e) => renameB(i, e.target.value)} />
            <div className="acts">
              <span className="chip">{b.wallets.filter((w) => w.active !== false).length} / {b.wallets.length} محفظة</span>
              {cfg.branch === b.n && <span className="chip">الافتراضي</span>}
              <button className="b" onClick={() => { setCurId(b.id); setForm(null); document.querySelector(".mp-a")?.scrollTo(0, 0); }}>إدارة</button>
              <button className="b d" onClick={() => delB(i)}>حذف</button>
            </div>
          </div>
        ))}
        <div className="row">
          <input id="new-branch" name="new_branch" className="inp" value={newB} placeholder="اسم فرع جديد (يبدأ بنسخة من محافظ الفرع الحالي بدون الحسابات)" onChange={(e) => setNewB(e.target.value)} onKeyDown={(e) => e.key === "Enter" && addB()} />
          <button className="b p" onClick={addB}>+ إضافة</button>
        </div>
      </div>

      <div className="pn">
        <h2>الإعدادات العامة</h2>
        <div className="fm">
          <label>الفرع الافتراضي
            <select id="def-branch" name="def_branch" value={cfg.branch} onChange={(e) => save({ ...cfg, branch: e.target.value })}>
              {cfg.branch && !branches.some((b) => b.n === cfg.branch) && <option value={cfg.branch}>{cfg.branch}</option>}
              {branches.map((b) => <option key={b.id} value={b.n}>{b.n}</option>)}
            </select>
          </label>
          <label>رابط صفحة الدفع (للباركود)<input id="pay-url" name="pay_url" value={cfg.payUrl} style={LTR} onChange={(e) => save({ ...cfg, payUrl: e.target.value })} /></label>
          <label>شعار موكا (مثال: /payment/moka.webp)<input id="main-logo" name="main_logo" value={cfg.logo || ""} style={LTR} onChange={(e) => save({ ...cfg, logo: e.target.value })} /></label>
          <label>رابط تحميل التطبيق (يُستخدم لزرّي المتجرين إن تُرك رابطهما فارغاً)<input id="app-link" name="app_link" value={cfg.app.link} style={LTR} onChange={(e) => setApp("link", e.target.value)} /></label>
          <div className="two">
            <label>رابط Google Play<input id="app-play" name="app_play" value={cfg.app.play || ""} style={LTR} onChange={(e) => setApp("play", e.target.value)} /></label>
            <label>رابط App Store<input id="app-ios" name="app_ios" value={cfg.app.ios || ""} style={LTR} onChange={(e) => setApp("ios", e.target.value)} /></label>
          </div>
        </div>
      </div>

      <Creds user={user} onChanged={setUser} />
      <SecCheck />

      {cur && (
        <div className="pn printable">
          <h2>باركود: {cur.n}</h2>
          <QR text={qrUrl} />
          <p className="note" style={{ textAlign: "center", direction: "ltr" }}>{qrUrl}</p>
          <div className="tools"><button className="b" onClick={() => print()}>طباعة</button></div>
        </div>
      )}

      {(dirty || msg) && (
        <div className="savebar">
          <span className={dirty ? "err" : "okm"}>{dirty ? "توجد تعديلات غير محفوظة" : msg}</span>
          {dirty && <button className="b p" disabled={busy} onClick={commit}>{busy ? "..." : "حفظ على الخادم"}</button>}
        </div>
      )}
    </div>
  );
}

export default function AdminApp() {
  const [st, setSt] = useState("load");
  const [user, setUser] = useState("");
  const [cfg, setCfg] = useState(null);
  const [ver, setVer] = useState(0);

  const loadCfg = async () => {
    const j = await api("admin_data");
    if (j.ok) { setCfg(normalize(j.cfg)); setVer((v) => v + 1); setSt("in"); } else setSt("login");
  };
  useEffect(() => {
    (async () => {
      const j = await api("me");
      if (j.auth) { setUser(j.user); await loadCfg(); } else setSt("login");
    })();
  }, []);

  let view = null;
  if (st === "login") view = <Login onDone={async (u) => { setUser(u); await loadCfg(); }} />;
  else if (st === "in") view = <Panel key={ver} init={cfg} user={user} setUser={setUser} reload={loadCfg} onOut={() => { setCfg(null); setSt("login"); }} />;
  return <div className="mp mp-a">{view}</div>;
}

