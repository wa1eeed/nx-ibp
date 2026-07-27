"use client";

import { useEffect, useState, type FormEvent } from "react";
import { useParams } from "next/navigation";
import { ShieldCheck, Building2, CheckCircle2, AlertTriangle, Loader2, Lock, BadgeCheck, ArrowLeft } from "lucide-react";
import { useTranslations } from "next-intl";
import { api, ApiError } from "@/lib/api";

interface Branding { name: string | null; nameEn: string | null; logoUrl: string | null; logoText: string | null; primary: string | null }

export default function KybLandingPage() {
  const t = useTranslations("kybLanding");
  const params = useParams();
  const token = String(params.token ?? "");
  const [brand, setBrand] = useState<Branding | null>(null);
  const [invalid, setInvalid] = useState(false);
  const [loading, setLoading] = useState(true);
  const [v, setV] = useState({ unn: "", person: "", consent: false });
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState("");
  const consentText = t("consent");

  useEffect(() => {
    api<Branding>(`/kyb/external/${token}`)
      .then((b) => setBrand(b))
      .catch((e) => { if (e instanceof ApiError && (e.status === 401 || e.status === 404)) setInvalid(true); })
      .finally(() => setLoading(false));
  }, [token]);

  async function submit(e: FormEvent) {
    e.preventDefault(); setError("");
    if (!v.consent) { setError(t("consentRequired")); return; }
    setBusy(true);
    try {
      await api("/kyb/external/submit", { method: "POST", body: JSON.stringify({ token, unn: v.unn, authorizedPersonId: v.person || undefined, consent: true, consentText }) });
      setDone(true);
    } catch (e) { setError(e instanceof ApiError ? (e.details?.[0] ?? e.message) : t("networkError")); }
    finally { setBusy(false); }
  }

  const primary = brand?.primary || "#0f766e";
  const brandName = brand?.name || brand?.nameEn || "";
  const heroStyle = { backgroundColor: primary, backgroundImage: "linear-gradient(135deg, rgba(255,255,255,.20), rgba(0,0,0,.18))" };

  if (loading) return (
    <div className="grid min-h-screen place-items-center bg-bg">
      <div className="flex flex-col items-center gap-3 text-subtle">
        <Loader2 className="animate-spin" size={30} style={{ color: primary }} />
        <span className="text-[12.5px]">{t("submitting")}</span>
      </div>
    </div>
  );

  if (invalid) return (
    <div className="grid min-h-screen place-items-center bg-bg px-4">
      <div className="max-w-md rounded-2xl border border-line bg-card p-8 text-center shadow-card">
        <div className="mx-auto mb-3 grid h-14 w-14 place-items-center rounded-full bg-warning-soft"><AlertTriangle size={26} className="text-warning" /></div>
        <h1 className="text-[18px] font-bold text-ink">{t("invalidTitle")}</h1>
        <p className="mt-2 text-[13px] text-muted">{t("invalidBody")}</p>
      </div>
    </div>
  );

  const logo = (
    <div className="grid h-24 w-24 place-items-center overflow-hidden rounded-full bg-card shadow-lg ring-4 ring-card">
      {brand?.logoUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={brand.logoUrl} alt={brandName} className="h-full w-full object-cover" />
      ) : (
        <div className="grid h-full w-full place-items-center text-white" style={{ backgroundColor: primary }}>
          {brand?.logoText ? <span className="text-[22px] font-bold">{brand.logoText.slice(0, 2)}</span> : <Building2 size={34} />}
        </div>
      )}
    </div>
  );

  return (
    <div className="min-h-screen bg-bg px-4 py-10">
      <div className="mx-auto w-full max-w-lg overflow-hidden rounded-2xl border border-line bg-card shadow-xl">
        {/* ترويسة بلون العلامة + الشعار داخل إطار دائري */}
        <div className="relative h-28" style={heroStyle} />
        <div className="-mt-14 flex flex-col items-center px-6 text-center">
          {logo}
          <h1 className="mt-3 text-[18px] font-bold text-ink">{brandName || brand?.logoText}</h1>
          <p className="text-[12px] text-subtle">{t("subtitle")}</p>
          {/* شارات الثقة */}
          <div className="mt-3 flex flex-wrap items-center justify-center gap-1.5">
            <span className="inline-flex items-center gap-1 rounded-full bg-surface-2 px-2.5 py-1 text-[11px] font-medium text-muted"><Lock size={11} /> {t("trustEncrypted")}</span>
            <span className="inline-flex items-center gap-1 rounded-full bg-surface-2 px-2.5 py-1 text-[11px] font-medium text-muted"><BadgeCheck size={11} /> {t("trustOfficial")}</span>
            <span className="inline-flex items-center gap-1 rounded-full bg-surface-2 px-2.5 py-1 text-[11px] font-medium text-muted"><ShieldCheck size={11} /> {t("trustPrivate")}</span>
          </div>
        </div>

        {done ? (
          <div className="px-6 py-10 text-center">
            <div className="mx-auto mb-3 grid h-16 w-16 place-items-center rounded-full bg-success-soft"><CheckCircle2 size={34} className="text-success" /></div>
            <h2 className="text-[17px] font-bold text-ink">{t("doneTitle")}</h2>
            <p className="mt-2 text-[13px] text-muted">{t("doneBody")}</p>
          </div>
        ) : (
          <form onSubmit={submit} className="mt-5 space-y-4 px-6 pb-2">
            <div className="rounded-xl border border-line bg-surface-2/30 p-3 text-center">
              <h2 className="text-[15px] font-bold text-ink">{t("title")}</h2>
              <p className="mt-1 text-[12px] text-muted">{t("intro")}</p>
            </div>

            <label className="block">
              <span className="mb-1 block text-[12.5px] font-medium text-ink">{t("unn")}</span>
              <input value={v.unn} onChange={(e) => setV((p) => ({ ...p, unn: e.target.value }))} inputMode="numeric" placeholder="7001234567" dir="ltr" className="h-11 w-full rounded-lg border border-line bg-card px-3 text-[14px] tnum outline-none focus:ring-2" style={{ ["--tw-ring-color" as string]: `${primary}55` }} />
            </label>
            <label className="block">
              <span className="mb-1 block text-[12.5px] font-medium text-ink">{t("person")}</span>
              <input value={v.person} onChange={(e) => setV((p) => ({ ...p, person: e.target.value }))} inputMode="numeric" dir="ltr" className="h-11 w-full rounded-lg border border-line bg-card px-3 text-[14px] tnum outline-none focus:ring-2" style={{ ["--tw-ring-color" as string]: `${primary}55` }} />
            </label>

            <label className="flex items-start gap-2 rounded-lg border border-line bg-surface-2/40 px-3 py-3 text-[12.5px] text-ink">
              <input type="checkbox" checked={v.consent} onChange={(e) => setV((p) => ({ ...p, consent: e.target.checked }))} className="mt-0.5 h-4 w-4 shrink-0" style={{ accentColor: primary }} />
              <span>{consentText}</span>
            </label>

            {error ? <p className="rounded-lg bg-danger-soft px-3 py-2 text-[12.5px] font-medium text-danger">{error}</p> : null}

            <button type="submit" disabled={busy || v.unn.trim().length < 10} className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl text-[14px] font-semibold text-white shadow-sm transition-opacity disabled:opacity-50" style={heroStyle}>
              {busy ? <Loader2 size={18} className="animate-spin" /> : <ShieldCheck size={18} />} {busy ? t("submitting") : t("submit")}
              {!busy ? <ArrowLeft size={16} className="rtl:rotate-180" /> : null}
            </button>
          </form>
        )}

        {/* تذييل */}
        <div className="mt-5 border-t border-line px-6 py-3 text-center">
          <p className="text-[10.5px] text-subtle">{t("privacyNote")}</p>
        </div>
      </div>
    </div>
  );
}
