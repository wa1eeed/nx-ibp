"use client";

import { useEffect, useState, type FormEvent } from "react";
import { useParams } from "next/navigation";
import { ShieldCheck, Building2, CheckCircle2, AlertTriangle, Loader2 } from "lucide-react";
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

  if (loading) return <div className="grid min-h-screen place-items-center bg-bg"><Loader2 className="animate-spin text-subtle" size={28} /></div>;

  if (invalid) return (
    <div className="grid min-h-screen place-items-center bg-bg px-4">
      <div className="max-w-md rounded-card border border-line bg-card p-8 text-center shadow-card">
        <AlertTriangle size={40} className="mx-auto mb-3 text-warning" />
        <h1 className="text-[18px] font-bold text-ink">{t("invalidTitle")}</h1>
        <p className="mt-2 text-[13px] text-muted">{t("invalidBody")}</p>
      </div>
    </div>
  );

  return (
    <div className="grid min-h-screen place-items-center bg-bg px-4 py-10">
      <div className="w-full max-w-lg overflow-hidden rounded-card border border-line bg-card shadow-card">
        {/* هوية الوسيط (White-label) */}
        <div className="flex items-center gap-3 border-b border-line px-6 py-5" style={{ background: `${primary}0f` }}>
          {brand?.logoUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={brand.logoUrl} alt={brandName} className="h-10 w-10 rounded-lg object-contain" />
          ) : (
            <div className="grid h-10 w-10 place-items-center rounded-lg text-white" style={{ background: primary }}><Building2 size={20} /></div>
          )}
          <div>
            <div className="text-[15px] font-bold text-ink">{brandName || brand?.logoText}</div>
            <div className="text-[11.5px] text-subtle">{t("subtitle")}</div>
          </div>
        </div>

        {done ? (
          <div className="px-6 py-10 text-center">
            <CheckCircle2 size={44} className="mx-auto mb-3 text-success" />
            <h2 className="text-[17px] font-bold text-ink">{t("doneTitle")}</h2>
            <p className="mt-2 text-[13px] text-muted">{t("doneBody")}</p>
          </div>
        ) : (
          <form onSubmit={submit} className="space-y-4 px-6 py-6">
            <h1 className="text-[16px] font-bold text-ink">{t("title")}</h1>
            <p className="text-[12.5px] text-muted">{t("intro")}</p>

            <label className="block">
              <span className="mb-1 block text-[12.5px] font-medium text-ink">{t("unn")}</span>
              <input value={v.unn} onChange={(e) => setV((p) => ({ ...p, unn: e.target.value }))} inputMode="numeric" placeholder="7001234567" dir="ltr" className="h-11 w-full rounded-lg border border-line bg-card px-3 text-[14px] tnum focus:outline-none focus:ring-2 focus:ring-primary/30" />
            </label>
            <label className="block">
              <span className="mb-1 block text-[12.5px] font-medium text-ink">{t("person")}</span>
              <input value={v.person} onChange={(e) => setV((p) => ({ ...p, person: e.target.value }))} inputMode="numeric" dir="ltr" className="h-11 w-full rounded-lg border border-line bg-card px-3 text-[14px] tnum focus:outline-none focus:ring-2 focus:ring-primary/30" />
            </label>

            <label className="flex items-start gap-2 rounded-lg border border-line bg-surface-2/40 px-3 py-3 text-[12.5px] text-ink">
              <input type="checkbox" checked={v.consent} onChange={(e) => setV((p) => ({ ...p, consent: e.target.checked }))} className="mt-0.5" />
              <span>{consentText}</span>
            </label>

            {error ? <p className="rounded-lg bg-danger-soft px-3 py-2 text-[12.5px] font-medium text-danger">{error}</p> : null}

            <button type="submit" disabled={busy || v.unn.trim().length < 10} className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-lg text-[14px] font-semibold text-white disabled:opacity-50" style={{ background: primary }}>
              {busy ? <Loader2 size={18} className="animate-spin" /> : <ShieldCheck size={18} />} {busy ? t("submitting") : t("submit")}
            </button>
            <p className="text-center text-[11px] text-subtle">{t("privacyNote")}</p>
          </form>
        )}
      </div>
    </div>
  );
}
