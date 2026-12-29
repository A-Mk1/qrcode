/* صفحة العميل: عرض المحافظ ونافذة الدفع */
"use client";
/* eslint-disable */
import { useState, useEffect } from "react";
import { Logo, api } from "./shared";
import "./payment.css";
const ASSETS = "/payment/";

const Spark = ({ flip }) => (
  <svg viewBox="0 0 40 40" style={flip ? { transform: "scaleX(-1)" } : null} aria-hidden="true">
    <path d="M6 22 L20 26 M10 10 L20 18 M26 6 L26 16" />
  </svg>
);
const Pin = () => <svg viewBox="0 0 24 24"><path d="M12 2a7 7 0 0 0-7 7c0 5.2 7 13 7 13s7-7.8 7-13a7 7 0 0 0-7-7zm0 9.5A2.5 2.5 0 1 1 12 6a2.5 2.5 0 0 1 0 5.5z" /></svg>;
const Shop = () => <svg viewBox="0 0 24 24"><path d="M4 4h16l2 6a3 3 0 0 1-5 2 3 3 0 0 1-5 0 3 3 0 0 1-5 0 3 3 0 0 1-5-2zM5 14v7h6v-5h2v5h6v-7a4 4 0 0 1-3-1 4 4 0 0 1-3 1 4 4 0 0 1-3-1 4 4 0 0 1-3 1z" /></svg>;

/* ===== صفحة العميل ===== */

const Scooter = () => (
  <svg className="sc" viewBox="0 0 70 48" aria-hidden="true">
    <g className="speed" stroke="#fff" strokeWidth="2.6" strokeLinecap="round"><path d="M3 15h13M6 23h12M3 31h13" /></g>
    <g className="ride" fill="#fff">
      <rect x="22" y="9" width="15" height="8" rx="3" />
      <path d="M22 21q0-6 8-6h12q6 0 8 6l4 11H20z" />
      <path d="M47 16l5-10h6" stroke="#fff" strokeWidth="4" strokeLinecap="round" fill="none" />
      <circle cx="60" cy="6" r="3.6" />
      <path d="M46 22h8l4 17h-7z" />
      <circle cx="28" cy="39" r="7" /><circle cx="56" cy="39" r="7" />
      <circle cx="28" cy="39" r="2.6" fill="#1e4496" /><circle cx="56" cy="39" r="2.6" fill="#1e4496" />
    </g>
  </svg>
);
function Footer({ app }) {
  return (
    <footer className="foot">
      <div className="foot-bg" />
      <div className="foot-free"><Scooter /><div><b>توصيل مجاني</b><small>عبر تطبيق موكا</small></div></div>
      <span className="foot-sep" />
      <div className="foot-app">
        <b>حمّل تطبيق موكا</b>
        <p>واستمتع بعالمنا الحلو</p>
        <div className="badges">
          <a className="badge" href={app.play || app.link || undefined} target="_blank" rel="noopener">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path fill="#00d4ff" d="M3 2l10 10L3 22z" /><path fill="#00e676" d="M3 2l13 7.5L13 12z" /><path fill="#ff3d57" d="M3 22l10-10 3 2.5z" /><path fill="#ffc400" d="M16 9.5L21 12l-5 2.5-3-2.5z" /></svg>
            <span><small>GET IT ON</small>Google Play</span>
          </a>
          <a className="badge" href={app.ios || app.link || undefined} target="_blank" rel="noopener">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path fill="#fff" d="M12 7.5c-2-1.3-5.5-.4-5.5 3.6 0 3.6 2.4 7.4 4.3 7.4.8 0 1.1-.5 1.2-.5s.4.5 1.2.5c1.9 0 4.3-3.8 4.3-7.4 0-4-3.5-4.9-5.5-3.6z" /><path fill="#fff" d="M12 6.5c0-2 1.2-3.6 3.200-3.8 0 2-1.300 3.700-3.200 3.8z" /></svg>
            <span><small>Download on the</small>App Store</span>
          </a>
        </div>
      </div>
      <div className="foot-phone"><i className="dash d1" /><i className="dash d2" /><i className="dash d3" /><img className="ph" src={ASSETS + "phone.webp"} alt="" /></div>
    </footer>
  );
}

export default function CustomerApp() {
  const [cfg, setCfg] = useState(null);
  const [sel, setSel] = useState(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (location.hash === "#admin") { location.replace(location.pathname.replace(/\/$/, "") + "/admin"); return; }
    const params = new URLSearchParams(location.search);
    (async () => {
      const q = ["b", "branch"].filter((k) => params.get(k)).map((k) => "&" + k + "=" + encodeURIComponent(params.get(k))).join("");
      const j = await api("public", undefined, q);
      setCfg(j.ok ? j : { branch: "", wallets: [], app: {}, logo: "" });
    })();
    const esc = (e) => e.key === "Escape" && setSel(null);
    addEventListener("keydown", esc);
    return () => removeEventListener("keydown", esc);
  }, []);

  if (!cfg) return <div className="mp mp-c" />;
  /* الفرع يحدده الخادم من ?b=رقم أو ?branch=اسم، وإلا الفرع الافتراضي، ولا يصل للمتصفح إلا محافظ هذا الفرع الفعّالة */
  const branch = (cfg.branch || "").trim();
  const list = cfg.wallets || [];
  const app = cfg.app || {};
  const open = (w) => { setCopied(false); setSel(w); };

  const copy = () => {
    const done = () => setCopied(true);
    const legacy = () => {
      const t = document.createElement("textarea");
      t.value = sel.account; t.style.cssText = "position:fixed;top:0;opacity:0";
      document.body.appendChild(t); t.focus(); t.select();
      try { document.execCommand("copy"); } catch (e) {}
      t.remove(); done();
    };
    if (navigator.clipboard && window.isSecureContext) navigator.clipboard.writeText(sel.account).then(done, legacy);
    else legacy();
  };

  return (
    <div className="mp mp-c">
      <div className="deco" />
      <div className="page">
        <div className="top">
        <img className="logo-main" alt="موكا" src={cfg.logo || ASSETS + "moka.webp"} />
        <div className="title"><Spark /><h1>الدفع الإلكتروني</h1><Spark flip /></div>
        <p className="sub">متوفر عبر المحافظ التالية</p>

        {branch && (
          <div className="branch">
            <div className="fld"><small></small><div className="nm">{branch}</div></div>
            <Shop /><span className="sep" /><Pin />
          </div>
        )}
        </div>

        <div className="scroller">
        <div className="grid">
          {list.length === 0 && <div className="empty">لا توجد محافظ متاحة حالياً</div>}
          {list.map((w, i) => (
            <button key={w.id} className="wallet" style={{ "--c": w.c || "#2b3190", animationDelay: i * 70 + "ms" }} onClick={() => open(w)}>
              <Logo w={w} /><b>{w.n}</b>
            </button>
          ))}
        </div>
        </div>

        <Footer app={app} />
      </div>

      <div className={"ov" + (sel ? " on" : "")} onClick={() => setSel(null)} />
      <div className={"sheet" + (sel ? " on" : "")} style={{ "--c": sel && sel.c }} role="dialog" aria-modal="true">
        {sel && (
          <>
            <div className="sh-head"><Logo w={sel} /><div><h2>{sel.n}</h2><small>أرسل المبلغ إلى الحساب التالي</small></div></div>
            <div className="sh-body">
              <div className="acc">
                <div><small>رقم حسابنا</small><strong>{sel.account}</strong></div>
                <button className={"copy" + (copied ? " ok" : "")} onClick={copy}>{copied ? "تم النسخ" : "نسخ"}</button>
              </div>
              {sel.link && <button className="btn main" onClick={() => /^https?:\/\//i.test(sel.link) && (location.href = sel.link)}>فتح تطبيق المحفظة</button>}
              <button className="btn ghost" onClick={() => setSel(null)}>إغلاق</button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}


