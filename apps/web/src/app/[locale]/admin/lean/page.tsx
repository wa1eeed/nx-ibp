"use client";

import { useCallback, useEffect, useState } from "react";
import { KeyRound, ExternalLink, FlaskConical, Zap, ShieldCheck, Save, Check, Webhook, PlugZap } from "lucide-react";
import { useTranslations } from "next-intl";
import { papi, ApiError } from "@/lib/api";
import { AdminShell } from "@/components/admin/AdminShell";
import { PageHeader } from "@/components/ui/PageHeader";

interface LeanSettings {
  environment: "sandbox" | "production";
  sandboxClientId: string | null;
  hasSandboxSecret: boolean;
  productionClientId: string | null;
  hasProductionSecret: boolean;
  hasWebhookSecret: boolean;
  activeConfigured: boolean;
}

const LEAN_DOCS = "https://docs.leantech.me/v2.0-KSA/docs/authentication";

export default function AdminLeanPage() {
  const t = useTranslations("adminLean");
  const [s, setS] = useState<LeanSettings | null>(null);
  const [environment, setEnvironment] = useState<"sandbox" | "production">("sandbox");
  const [sandboxClientId, setSandboxClientId] = useState("");
  const [sandboxClientSecret, setSandboxClientSecret] = useState("");
  const [productionClientId, setProductionClientId] = useState("");
  const [productionClientSecret, setProductionClientSecret] = useState("");
  const [webhookSecret, setWebhookSecret] = useState("");
  const [busy, setBusy] = useState(false);
  const [testing, setTesting] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const load = useCallback(async () => {
    const data = await papi<LeanSettings>("/platform/lean");
    setS(data);
    setEnvironment(data.environment);
    setSandboxClientId(data.sandboxClientId ?? "");
    setProductionClientId(data.productionClientId ?? "");
  }, []);
  useEffect(() => { void load().catch(() => undefined); }, [load]);

  const save = async () => {
    setError(""); setNotice(""); setBusy(true);
    try {
      const body: Record<string, unknown> = { environment, sandboxClientId: sandboxClientId.trim(), productionClientId: productionClientId.trim() };
      if (sandboxClientSecret.trim()) body.sandboxClientSecret = sandboxClientSecret.trim();
      if (productionClientSecret.trim()) body.productionClientSecret = productionClientSecret.trim();
      if (webhookSecret.trim()) body.webhookSecret = webhookSecret.trim();
      await papi("/platform/lean", { method: "PUT", body: JSON.stringify(body) });
      setSandboxClientSecret(""); setProductionClientSecret(""); setWebhookSecret(""); setNotice(t("saved")); await load();
    } catch (e) { setError(e instanceof ApiError ? e.message : t("error")); }
    finally { setBusy(false); }
  };

  const test = async () => {
    setError(""); setNotice(""); setTesting(true);
    try {
      const r = await papi<{ ok: boolean; message: string }>("/platform/lean/test", { method: "POST" });
      if (r.ok) setNotice(r.message); else setError(r.message);
    } catch (e) { setError(e instanceof ApiError ? e.message : t("error")); }
    finally { setTesting(false); }
  };

  const field = "h-10 w-full rounded-lg border border-line bg-card px-3 text-[13.5px] text-ink focus:outline-none focus:ring-2 focus:ring-primary/30";

  return (
    <AdminShell>
      <PageHeader title={t("title")} subtitle={t("subtitle")} />

      <div className="mx-auto max-w-2xl space-y-5 pb-10">
        {/* شريط الحالة: البيئة الفعّالة + الجاهزية */}
        <div className="flex items-center gap-2">
          <span className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[12px] font-semibold ${environment === "production" ? "bg-success-soft text-success" : "bg-warning-soft text-warning"}`}>
            {environment === "production" ? <Zap size={13} /> : <FlaskConical size={13} />} {t(`env.${environment}`)}
          </span>
          {s?.activeConfigured ? <span className="inline-flex items-center gap-1 rounded-full bg-success-soft px-2.5 py-1 text-[11.5px] font-medium text-success"><ShieldCheck size={13} /> {t("ready")}</span>
            : <span className="inline-flex items-center gap-1 rounded-full bg-surface-2 px-2.5 py-1 text-[11.5px] font-medium text-subtle">{t("notReady")}</span>}
          <a href={LEAN_DOCS} target="_blank" rel="noopener noreferrer" className="ms-auto inline-flex items-center gap-1 text-[12px] text-primary hover:underline">{t("apiDocs")} <ExternalLink size={12} /></a>
        </div>

        <div className="rounded-card border border-line bg-card p-5 shadow-card">
          {/* مبدّل البيئة: Sandbox ⇄ Production */}
          <label className="mb-1.5 block text-[12.5px] font-semibold text-ink">{t("activeEnv")}</label>
          <div className="grid grid-cols-2 gap-2">
            {(["sandbox", "production"] as const).map((m) => (
              <button key={m} type="button" onClick={() => setEnvironment(m)}
                className={`inline-flex items-center justify-center gap-2 rounded-xl border-2 px-3 py-2.5 text-[13px] font-semibold transition-colors ${environment === m ? (m === "production" ? "border-success bg-success-soft/50 text-success" : "border-warning bg-warning-soft/50 text-warning") : "border-line bg-card text-muted hover:bg-surface-2"}`}>
                {m === "production" ? <Zap size={15} /> : <FlaskConical size={15} />} {t(`env.${m}`)}
              </button>
            ))}
          </div>
          <p className="mt-1.5 text-[11px] text-subtle">{t("activeEnvHint")}</p>

          {/* مفاتيح Sandbox */}
          <div className="mt-5 space-y-3 border-t border-line pt-4">
            <div className="flex items-center gap-2 text-[12.5px] font-semibold text-warning"><FlaskConical size={15} /> {t("sandboxKeys")}</div>
            <label className="block"><span className="mb-1 block text-[12px] font-medium text-muted">{t("clientId")}</span>
              <input value={sandboxClientId} onChange={(e) => setSandboxClientId(e.target.value)} placeholder="fd62a5f8-…" className={`${field} tnum`} dir="ltr" /></label>
            <label className="block"><span className="mb-1 flex items-center gap-1.5 text-[12px] font-medium text-muted"><KeyRound size={13} /> {t("clientSecret")}</span>
              <input type="password" value={sandboxClientSecret} onChange={(e) => setSandboxClientSecret(e.target.value)} placeholder={s?.hasSandboxSecret ? `•••••••• (${t("keySet")})` : t("secretPlaceholder")} className={`${field} tnum`} dir="ltr" />
              <span className="mt-1 block text-[11px] text-subtle">{t("secretHint")}</span></label>
          </div>

          {/* مفاتيح Production */}
          <div className="mt-5 space-y-3 border-t border-line pt-4">
            <div className="flex items-center gap-2 text-[12.5px] font-semibold text-success"><Zap size={15} /> {t("productionKeys")}</div>
            <label className="block"><span className="mb-1 block text-[12px] font-medium text-muted">{t("clientId")}</span>
              <input value={productionClientId} onChange={(e) => setProductionClientId(e.target.value)} placeholder="…" className={`${field} tnum`} dir="ltr" /></label>
            <label className="block"><span className="mb-1 flex items-center gap-1.5 text-[12px] font-medium text-muted"><KeyRound size={13} /> {t("clientSecret")}</span>
              <input type="password" value={productionClientSecret} onChange={(e) => setProductionClientSecret(e.target.value)} placeholder={s?.hasProductionSecret ? `•••••••• (${t("keySet")})` : t("secretPlaceholder")} className={`${field} tnum`} dir="ltr" />
              <span className="mt-1 block text-[11px] text-subtle">{t("secretHint")}</span></label>
          </div>

          {/* سرّ الويبهوك */}
          <div className="mt-5 space-y-3 border-t border-line pt-4">
            <div className="flex items-center gap-2 text-[12.5px] font-semibold text-ink"><Webhook size={15} className="text-primary" /> {t("webhook")}</div>
            <label className="block"><span className="mb-1 block text-[12px] font-medium text-muted">{t("webhookSecret")}</span>
              <input type="password" value={webhookSecret} onChange={(e) => setWebhookSecret(e.target.value)} placeholder={s?.hasWebhookSecret ? `•••••••• (${t("keySet")})` : "…"} className={`${field} tnum`} dir="ltr" />
              <span className="mt-1 block text-[11px] text-subtle">{t("webhookHint")}</span></label>
          </div>

          {error ? <p className="mt-3 rounded-lg bg-danger-soft px-3 py-2 text-[12.5px] font-medium text-danger">{error}</p> : null}
          {notice ? <p className="mt-3 rounded-lg bg-success-soft px-3 py-2 text-[12.5px] font-medium text-success">{notice}</p> : null}
          <div className="mt-4 flex items-center justify-between gap-2">
            <button onClick={test} disabled={testing || !s?.activeConfigured} className="inline-flex h-10 items-center gap-2 rounded-lg border border-line bg-card px-4 text-[13px] font-semibold text-ink hover:bg-surface-2 disabled:opacity-50">
              <PlugZap size={16} /> {testing ? "…" : t("test")}
            </button>
            <button onClick={save} disabled={busy} className="inline-flex h-10 items-center gap-2 rounded-lg bg-primary-strong px-5 text-[13px] font-semibold text-primary-fg hover:bg-primary disabled:opacity-60">
              {notice ? <Check size={16} /> : <Save size={16} />} {busy ? "…" : t("save")}
            </button>
          </div>
        </div>

        <p className="rounded-lg bg-info-soft/50 px-4 py-3 text-[11.5px] leading-relaxed text-info"><ShieldCheck size={13} className="mb-0.5 me-1 inline" /> {t("securityNote")}</p>
      </div>
    </AdminShell>
  );
}
