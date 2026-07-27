#!/usr/bin/env node
/**
 * فحص Lean Sandbox (خطوة ما قبل البناء) — يجلب توكن OAuth2 ثم ينادي «تحقّق المنشأة».
 * لا يمسّ كود التطبيق، ولا يطبع المفتاح السرّي ولا التوكن. يقرأ كل شيء من متغيّرات البيئة.
 *
 * الاستخدام:
 *   LEAN_CLIENT_ID=... LEAN_CLIENT_SECRET=... node apps/api/scripts/lean-sandbox-probe.mjs
 *
 * متغيّرات البيئة:
 *   LEAN_CLIENT_ID      (إلزامي)  معرّف التطبيق من لوحة Lean (تبويب Integration)
 *   LEAN_CLIENT_SECRET  (إلزامي)  السرّ — لا يُطبع أبدًا
 *   LEAN_ENV            (اختياري) sandbox | production            — الافتراضي sandbox
 *   LEAN_UNN            (اختياري) الرقم الوطني الموحّد للاختبار    — الافتراضي 7001272184
 *   LEAN_TYPES          (اختياري) قائمة أنواع مفصولة بفواصل مثل FULL,CONTRACT,ADDRESS — الافتراضي FULL
 *   LEAN_LANG           (اختياري) ar | en                          — الافتراضي ar
 *   LEAN_MANAGER_ID     (اختياري) هوية مدير لاختبار «صلاحيات المدير» (اختياري)
 *   LEAN_MANAGER_ID_TYPE(اختياري) NATIONAL_ID | RESIDENT_ID | PASSPORT | GCC_ID — الافتراضي NATIONAL_ID
 *
 * يتطلّب Node 18+ (fetch مدمج).
 */

const ENV = (process.env.LEAN_ENV || "sandbox").toLowerCase();
const HOSTS = {
  sandbox: { auth: "https://auth.sandbox.sa.leantech.me", api: "https://sandbox.sa.leantech.me" },
  production: { auth: "https://auth.sa.leantech.me", api: "https://api2.sa.leantech.me" },
};
const host = HOSTS[ENV] || HOSTS.sandbox;

const CLIENT_ID = process.env.LEAN_CLIENT_ID;
const CLIENT_SECRET = process.env.LEAN_CLIENT_SECRET;
const UNN = process.env.LEAN_UNN || "7001272184";
const TYPES = (process.env.LEAN_TYPES || "FULL").split(",").map((s) => s.trim().toUpperCase()).filter(Boolean);
const LANG = process.env.LEAN_LANG || "ar";
const MANAGER_ID = process.env.LEAN_MANAGER_ID || "";
const MANAGER_ID_TYPE = (process.env.LEAN_MANAGER_ID_TYPE || "NATIONAL_ID").toUpperCase();

function die(msg) { console.error(`\n✗ ${msg}\n`); process.exit(1); }
const mask = (v) => (v ? `${v.slice(0, 3)}…${v.slice(-3)} (${v.length} حرفًا)` : "—");

if (!CLIENT_ID || !CLIENT_SECRET) {
  die("مفاتيح ناقصة. اضبط LEAN_CLIENT_ID و LEAN_CLIENT_SECRET (من لوحة تطبيق Lean → Integration).");
}

async function getToken() {
  const body = new URLSearchParams({
    client_id: CLIENT_ID,
    client_secret: CLIENT_SECRET,
    grant_type: "client_credentials",
    scope: "api",
  });
  const res = await fetch(`${host.auth}/oauth2/token`, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body,
  });
  const text = await res.text();
  if (!res.ok) die(`فشل جلب التوكن (${res.status}): ${text}`);
  let json;
  try { json = JSON.parse(text); } catch { die(`رد توكن غير JSON: ${text}`); }
  if (!json.access_token) die(`لا access_token في الرد: ${text}`);
  console.log(`✓ توكن (${host.auth}) — النوع ${json.token_type}, ينتهي خلال ${json.expires_in}ث`);
  return json.access_token;
}

async function corporate(token, type) {
  const res = await fetch(`${host.api}/verifications/v1/corporates`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify({ type, language: LANG, identifications: [{ type: "UNIFIED_NUMBER", value: UNN }] }),
  });
  const text = await res.text();
  console.log(`\n───────── corporates · type=${type} · HTTP ${res.status} ─────────`);
  try { console.log(JSON.stringify(JSON.parse(text), null, 2)); }
  catch { console.log(text); }
}

async function managers(token) {
  const res = await fetch(`${host.api}/verifications/v1/corporates/managers`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      language: LANG,
      identifications: [
        { type: "UNIFIED_NUMBER", value: UNN },
        { type: MANAGER_ID_TYPE, value: MANAGER_ID },
      ],
    }),
  });
  const text = await res.text();
  console.log(`\n───────── corporates/managers · HTTP ${res.status} ─────────`);
  try { console.log(JSON.stringify(JSON.parse(text), null, 2)); }
  catch { console.log(text); }
}

(async () => {
  console.log(`\nLean probe · بيئة=${ENV} · UNN=${UNN} · lang=${LANG}`);
  console.log(`client_id=${mask(CLIENT_ID)} · client_secret=[مخفي]`);
  const token = await getToken();
  for (const type of TYPES) await corporate(token, type);
  if (MANAGER_ID) await managers(token);
  else console.log(`\n(تخطّي «صلاحيات المدير» — اضبط LEAN_MANAGER_ID لاختباره)`);
  console.log(`\n✓ انتهى. الصق كامل المخرجات أعلاه لأبني عليها الشكل الفعلي.\n`);
})().catch((e) => die(String(e?.stack || e)));
