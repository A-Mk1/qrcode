/* تخزين البيانات في ملفات JSON فقط (بدون قاعدة بيانات)
   - wallets.json : الفروع والمحافظ والإعدادات العامة
   - admin.json   : بيانات دخول المسؤول (كلمة المرور مجزّأة bcrypt) وسرّ توقيع الجلسة
   المجلد خارج public ولا يُقدَّم للمتصفح إطلاقاً. غيّره بالمتغير PAYMENT_DATA_DIR إن أردت مساراً ثابتاً خارج المشروع. */
import fs from "node:fs/promises";
import path from "node:path";
import crypto from "node:crypto";

export const DIR = process.env.PAYMENT_DATA_DIR || path.join(/*turbopackIgnore: true*/ process.cwd(), "data", "payment");

/* قفل داخل العملية: يمنع تداخل عمليتي كتابة في نفس اللحظة */
let chain = Promise.resolve();
const lock = (fn) => {
  const p = chain.then(fn);
  chain = p.catch(() => {});
  return p;
};

async function readJson(name, fallback) {
  try {
    return JSON.parse(await fs.readFile(path.join(DIR, name), "utf8"));
  } catch {
    return fallback;
  }
}

/* كتابة ذرّية: ملف مؤقت ثم إعادة تسمية، فلا يتلف الملف لو انقطع الحفظ */
async function writeJson(name, obj) {
  await fs.mkdir(DIR, { recursive: true });
  const f = path.join(DIR, name);
  const tmp = f + "." + crypto.randomBytes(4).toString("hex") + ".tmp";
  await fs.writeFile(tmp, JSON.stringify(obj, null, 2), { mode: 0o600 });
  await fs.rename(tmp, f);
}

export const loadCfg = async () => ({
  branch: "", payUrl: "", logo: "/payment/moka.webp", app: {}, branches: [], wallets: [],
  ...(await readJson("wallets.json", {})),
});
export const saveCfg = (cfg) => lock(() => writeJson("wallets.json", cfg));

export const loadAdmin = () => readJson("admin.json", {});
/* تحديث بيانات المسؤول بقراءة حديثة داخل القفل: fn(a) تُرجع الكائن الجديد */
export const updateAdmin = (fn) =>
  lock(async () => {
    const a = await readJson("admin.json", {});
    const n = (await fn(a)) || a;
    await writeJson("admin.json", n);
    return n;
  });
