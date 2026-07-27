"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { UserCheck, Plus, X, Link2, ShieldCheck, AlertTriangle, ShieldX, Building2, Users, Briefcase, MapPin, Check, Ban, Copy, Lock, ExternalLink, Share2 } from "lucide-react";
import { useTranslations, useLocale } from "next-intl";
import { useRouter } from "@/i18n/routing";
import { api, getToken, ApiError } from "@/lib/api";
import { PageHeader } from "@/components/ui/PageHeader";
import { Badge, type BadgeTone } from "@/components/ui/Badge";
import { usePermissions } from "@/hooks/usePermissions";
import { GovVerificationPanel } from "@/components/verification/GovVerificationPanel";

type ML = { ar: string | null; en: string | null };
interface QueueItem { id: string; clientName: string | null; status: string; submittedAt: string; kyb: { id: string; unn: string; source: string; status: string; createdAt: string } }
interface Signatory { provided: boolean; matched: boolean; method: string | null; reason?: string; permissions?: { name: ML; method: ML; canDelegate: boolean | null; canIssuePoa: boolean | null }[] }
interface Extracted {
  company: { unn: string | null; crNumber: string | null; name: ML; status: { ar: string | null; en: string | null; id: number | null } | null; entityType: ML; legalForm: ML; capital: number | null; currency: ML; city: ML; activities: { ar: string | null; en: string | null; id: string | null }[]; inLiquidation: boolean | null; hasEcommerce: boolean | null; issueDate: string | null; contact: Record<string, string> | null };
  owners: { name: ML; type: ML; identity: { id: string | null; type: ML }; nationality: ML; share: unknown }[];
  managers: { name: ML; identity: { id: string | null; type: ML }; positions: ML[]; isLicensed: boolean | null }[];
  governance: { crNumber: string | null; structure: ML; wayOfWork: ML; license: Record<string, unknown> | null; contractDate: string | null };
  address: Record<string, string> | null;
  signatory_authority: Signatory;
}
interface Detail { id: string; unn: string; source: string; status: string; clientId: string | null; extracted: Extracted | null; consentAt: string | null; reviewNote: string | null; reviewedAt: string | null; onboardingRequest: { id: string; status: string } | null }

const TONE: Record<string, BadgeTone> = { pending: "warning", data_retrieved: "info", under_review: "info", approved: "success", rejected: "danger" };

export default function OnboardingPage() {
  const t = useTranslations();
  const locale = useLocale();
  const router = useRouter();
  const { can } = usePermissions();
  const canCreate = can("clients", "create");
  const canReview = can("clients", "edit");
  const [rows, setRows] = useState<QueueItem[]>([]);
  const [locked, setLocked] = useState(false);
  const [sel, setSel] = useState<Detail | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [invite, setInvite] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [v, setV] = useState<{ unn: string; person: string; consent: boolean }>({ unn: "", person: "", consent: false });
  const [linkClientId, setLinkClientId] = useState<string | null>(null);
  const [view, setView] = useState<"kyb" | "gov">("kyb");
  const consentText = t("onboarding.consentText");

  const load = useCallback(async () => {
    try { setRows(await api<QueueItem[]>("/kyb/onboarding")); setLocked(false); }
    catch (e) { if (e instanceof ApiError && e.status === 403) setLocked(true); }
  }, []);
  useEffect(() => {
    if (!getToken()) { router.replace("/login"); return; }
    // بدء من صفحة عميل قائم: ?clientId=&unn= (قراءة من المتصفّح — بلا useSearchParams/Suspense)
    const qs = new URLSearchParams(window.location.search);
    const cid = qs.get("clientId");
    if (cid) { setLinkClientId(cid); setShowForm(true); setV((p) => ({ ...p, unn: qs.get("unn") || "" })); }
    void load();
  }, [load, router]);

  async function openDetail(id: string) {
    setError("");
    try { setSel(await api<Detail>(`/kyb/onboarding/${id}`)); }
    catch (e) { setError(e instanceof ApiError ? e.message : "خطأ"); }
  }

  async function startKyb(e: FormEvent) {
    e.preventDefault(); setError("");
    if (!v.consent) { setError(t("onboarding.consentRequired")); return; }
    setBusy(true);
    try {
      await api("/kyb/verify", { method: "POST", body: JSON.stringify({ unn: v.unn, authorizedPersonId: v.person || undefined, consentText, clientId: linkClientId || undefined }) });
      setShowForm(false); setV({ unn: "", person: "", consent: false }); setLinkClientId(null); await load();
    } catch (e) { setError(e instanceof ApiError ? (e.details?.[0] ?? e.message) : "خطأ"); }
    finally { setBusy(false); }
  }

  async function genInvite() {
    setError("");
    try {
      const r = await api<{ token: string; path: string }>("/kyb/invite", { method: "POST", body: JSON.stringify({}) });
      // ببادئة اللغة — توكن JWT يحوي نقاطًا فيتخطّاه ميدل‑وير next-intl (لا يُضيف اللغة) فيقع 404
      setInvite(`${window.location.origin}/${locale}/kyb/${r.token}`);
    } catch (e) { setError(e instanceof ApiError ? e.message : "خطأ"); }
  }

  async function shareInvite() {
    if (!invite) return;
    if (typeof navigator !== "undefined" && navigator.share) {
      try { await navigator.share({ title: t("onboarding.shareTitle"), text: t("onboarding.shareText"), url: invite }); } catch { /* أُلغيت المشاركة */ }
    } else { void navigator.clipboard?.writeText(invite); }
  }

  async function review(action: "approve" | "reject") {
    if (!sel) return;
    let note: string | undefined;
    if (action === "reject") { note = prompt(t("onboarding.rejectPrompt")) ?? undefined; if (!note) return; }
    setBusy(true); setError("");
    try {
      await api(`/kyb/onboarding/${sel.id}/review`, { method: "POST", body: JSON.stringify({ action, note }) });
      setSel(null); await load();
    } catch (e) { setError(e instanceof ApiError ? e.message : "خطأ"); }
    finally { setBusy(false); }
  }

  const F = (k: "unn" | "person", label: string) => (
    <label className="block"><span className="mb-1 block text-[12px] font-medium text-muted">{label}</span>
      <input value={v[k]} onChange={(e) => setV((p) => ({ ...p, [k]: e.target.value }))} className="h-9 w-full rounded-lg border border-line bg-card px-3 text-[13px]" /></label>
  );

  if (locked) {
    return (<div><PageHeader title={t("onboarding.title")} subtitle={t("onboarding.subtitle")} />
      <div className="grid min-h-[40vh] place-items-center rounded-card border border-dashed border-line bg-card text-center shadow-card text-muted"><div><Lock size={26} className="mx-auto mb-2 text-subtle" /><p className="text-[13px]">{t("onboarding.locked")}</p></div></div></div>);
  }

  return (
    <div>
      <PageHeader title={t("onboarding.title")} subtitle={t("onboarding.subtitle")}
        actions={view === "kyb" && canCreate ? (
          <div className="flex items-center gap-2">
            <button onClick={genInvite} className="inline-flex items-center gap-1.5 rounded-lg border border-line px-3 py-2 text-[13px] font-medium text-muted hover:bg-surface-2"><Link2 size={16} /> {t("onboarding.inviteLink")}</button>
            <button onClick={() => setShowForm((x) => !x)} className="inline-flex items-center gap-1.5 rounded-lg bg-primary-strong px-3.5 py-2 text-[13px] font-semibold text-primary-fg hover:bg-primary">{showForm ? <X size={16} /> : <Plus size={16} />}{showForm ? t("onboarding.cancel") : t("onboarding.start")}</button>
          </div>
        ) : null} />

      {/* تبويبان: استقبال الشركات (KYB) · أدوات التحقّق الحكومي (مدمجة من صفحة التحقّق) */}
      <div className="mb-4 flex flex-wrap gap-1.5 border-b border-line">
        <button onClick={() => setView("kyb")} className={["rounded-t-lg px-3 py-2 text-[12.5px] font-medium transition-colors", view === "kyb" ? "border-b-2 border-primary text-primary" : "text-muted hover:text-ink"].join(" ")}>{t("onboarding.tabKyb")}</button>
        <button onClick={() => setView("gov")} className={["rounded-t-lg px-3 py-2 text-[12.5px] font-medium transition-colors", view === "gov" ? "border-b-2 border-primary text-primary" : "text-muted hover:text-ink"].join(" ")}>{t("onboarding.tabGov")}</button>
      </div>

      {view === "gov" ? <GovVerificationPanel /> : (<>
      {error ? <p className="mb-3 rounded-lg bg-danger-soft px-3 py-2 text-[12.5px] font-medium text-danger">{error}</p> : null}
      {invite ? (
        <div className="mb-3 flex flex-wrap items-center gap-2 rounded-lg bg-info-soft/50 px-3 py-2 text-[12.5px] text-ink">
          <Link2 size={15} className="shrink-0 text-info" />
          <code className="min-w-0 flex-1 truncate" dir="ltr">{invite}</code>
          <button onClick={() => { void navigator.clipboard?.writeText(invite); }} className="inline-flex items-center gap-1 rounded-md border border-line px-2 py-1 text-[11.5px] text-muted hover:bg-surface-2"><Copy size={12} /> {t("onboarding.copy")}</button>
          <a href={invite} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 rounded-md border border-line px-2 py-1 text-[11.5px] text-muted hover:bg-surface-2"><ExternalLink size={12} /> {t("onboarding.open")}</a>
          <button onClick={shareInvite} className="inline-flex items-center gap-1 rounded-md border border-line px-2 py-1 text-[11.5px] text-muted hover:bg-surface-2"><Share2 size={12} /> {t("onboarding.share")}</button>
        </div>
      ) : null}

      {showForm ? (
        <form onSubmit={startKyb} className="mb-4 rounded-card border border-line bg-card p-5 shadow-card">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            {F("unn", t("onboarding.unn"))}
            {F("person", t("onboarding.person"))}
          </div>
          <label className="mt-3 flex items-start gap-2 text-[12.5px] text-ink">
            <input type="checkbox" checked={v.consent} onChange={(e) => setV((p) => ({ ...p, consent: e.target.checked }))} className="mt-0.5" />
            <span>{consentText}</span>
          </label>
          <button type="submit" disabled={busy || v.unn.trim().length < 10} className="mt-4 inline-flex h-9 items-center gap-1.5 rounded-lg bg-primary-strong px-4 text-[13px] font-semibold text-primary-fg hover:bg-primary disabled:opacity-50"><ShieldCheck size={15} /> {busy ? "…" : t("onboarding.runVerify")}</button>
        </form>
      ) : null}

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-5">
        {/* الطابور */}
        <section className={`overflow-hidden rounded-card border border-line bg-card shadow-card ${sel ? "lg:col-span-2" : "lg:col-span-5"}`}>
          {rows.length === 0 ? (
            <div className="grid min-h-[36vh] place-items-center text-center text-muted"><div><UserCheck size={28} className="mx-auto mb-2 text-subtle" /><p className="text-[13px]">{t("onboarding.empty")}</p></div></div>
          ) : (
            <ul className="divide-y divide-line">
              {rows.map((r) => (
                <li key={r.id}>
                  <button onClick={() => openDetail(r.kyb.id)} className={`flex w-full items-center justify-between gap-2 px-5 py-3 text-start hover:bg-surface-2/60 ${sel?.id === r.kyb.id ? "bg-surface-2/60" : ""}`}>
                    <div className="min-w-0">
                      <div className="truncate text-[13px] font-medium text-ink">{r.clientName ?? t("onboarding.unnamed")}</div>
                      <div className="text-[11px] text-subtle tnum" dir="ltr">{r.kyb.unn} · {new Date(r.submittedAt).toLocaleDateString("en-GB")}</div>
                    </div>
                    <div className="flex shrink-0 items-center gap-1.5">
                      <Badge tone={r.kyb.source === "external_link" ? "info" : "neutral"}>{t(`onboarding.source.${r.kyb.source}`)}</Badge>
                      <Badge tone={TONE[r.status] ?? "neutral"}>{t(`onboarding.st.${r.status}`)}</Badge>
                    </div>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* التفاصيل */}
        {sel ? (
          <section className="overflow-hidden rounded-card border border-line bg-card shadow-card lg:col-span-3">
            <div className="flex items-center justify-between gap-2 border-b border-line px-5 py-3">
              <h2 className="text-[14px] font-semibold text-ink">{t("onboarding.detailTitle")}</h2>
              <button onClick={() => setSel(null)} className="text-subtle hover:text-ink"><X size={16} /></button>
            </div>
            <DetailBody d={sel} t={t} />
            {canReview && (sel.status === "under_review" || sel.status === "data_retrieved") ? (
              <div className="flex items-center justify-end gap-2 border-t border-line px-5 py-3">
                <button onClick={() => review("reject")} disabled={busy} className="inline-flex items-center gap-1.5 rounded-lg border border-danger/40 bg-danger-soft px-3.5 py-2 text-[13px] font-semibold text-danger hover:opacity-90 disabled:opacity-60"><Ban size={15} /> {t("onboarding.reject")}</button>
                <button onClick={() => review("approve")} disabled={busy} className="inline-flex items-center gap-1.5 rounded-lg bg-success px-3.5 py-2 text-[13px] font-semibold text-white hover:opacity-90 disabled:opacity-60"><Check size={15} /> {t("onboarding.approve")}</button>
              </div>
            ) : sel.status === "approved" ? (
              <p className="border-t border-line px-5 py-3 text-[12.5px] font-medium text-success">{t("onboarding.approvedNote")}</p>
            ) : sel.status === "rejected" ? (
              <p className="border-t border-line px-5 py-3 text-[12.5px] font-medium text-danger">{t("onboarding.rejectedNote")}{sel.reviewNote ? ` — ${sel.reviewNote}` : ""}</p>
            ) : null}
          </section>
        ) : null}
      </div>
      </>)}
    </div>
  );
}

function SignatoryBadge({ s, t }: { s: Signatory; t: ReturnType<typeof useTranslations> }) {
  if (!s || !s.provided) return <Badge tone="neutral">{t("onboarding.sig.none")}</Badge>;
  if (s.matched && s.method === "individual") return <span className="inline-flex items-center gap-1 rounded-lg bg-success-soft px-2.5 py-1 text-[12px] font-semibold text-success"><ShieldCheck size={14} /> {t("onboarding.sig.individual")}</span>;
  if (s.matched && s.method === "joint") return <span className="inline-flex items-center gap-1 rounded-lg bg-warning-soft px-2.5 py-1 text-[12px] font-semibold text-warning"><AlertTriangle size={14} /> {t("onboarding.sig.joint")}</span>;
  return <span className="inline-flex items-center gap-1 rounded-lg bg-danger-soft px-2.5 py-1 text-[12px] font-semibold text-danger"><ShieldX size={14} /> {t("onboarding.sig.unauthorized")}</span>;
}

function DetailBody({ d, t }: { d: Detail; t: ReturnType<typeof useTranslations> }) {
  const ex = d.extracted;
  const ar = (m?: ML | null) => m?.ar ?? m?.en ?? "—";
  if (!ex) return <p className="px-5 py-8 text-center text-[13px] text-subtle">{d.reviewNote ?? t("onboarding.noData")}</p>;
  const c = ex.company;
  const Row = ({ label, value }: { label: string; value: React.ReactNode }) => (
    <div className="flex justify-between gap-3 py-1.5 text-[12.5px]"><dt className="text-muted">{label}</dt><dd className="text-end font-medium text-ink">{value}</dd></div>
  );
  return (
    <div className="max-h-[62vh] space-y-5 overflow-y-auto px-5 py-4">
      {/* هوية الشركة */}
      <div>
        <h3 className="mb-2 flex items-center gap-1.5 text-[13px] font-semibold text-ink"><Building2 size={15} className="text-primary" /> {t("onboarding.sec.company")}</h3>
        <dl className="rounded-lg border border-line bg-surface-2/30 px-3 py-2">
          <Row label={t("onboarding.f.name")} value={ar(c.name)} />
          <Row label={t("onboarding.f.cr")} value={<span dir="ltr">{c.crNumber ?? c.unn ?? "—"}</span>} />
          <Row label={t("onboarding.f.status")} value={<Badge tone={c.status?.ar?.includes("موقوف") || c.status?.ar?.includes("معلق") ? "warning" : c.inLiquidation ? "danger" : "success"}>{c.status?.ar ?? c.status?.en ?? "—"}</Badge>} />
          <Row label={t("onboarding.f.form")} value={ar(c.legalForm)} />
          <Row label={t("onboarding.f.capital")} value={c.capital != null ? `${Number(c.capital).toLocaleString("en-US")} ${ar(c.currency)}` : "—"} />
          <Row label={t("onboarding.f.activity")} value={c.activities?.[0] ? ar(c.activities[0]) : "—"} />
        </dl>
      </div>

      {/* سلطة التوقيع */}
      <div>
        <h3 className="mb-2 flex items-center gap-1.5 text-[13px] font-semibold text-ink"><ShieldCheck size={15} className="text-primary" /> {t("onboarding.sec.signatory")}</h3>
        <div className="flex items-center justify-between rounded-lg border border-line bg-surface-2/30 px-3 py-2.5">
          <span className="text-[12.5px] text-muted">{t("onboarding.sig.label")}</span>
          <SignatoryBadge s={ex.signatory_authority} t={t} />
        </div>
      </div>

      {/* الملّاك */}
      {ex.owners?.length ? (
        <div>
          <h3 className="mb-2 flex items-center gap-1.5 text-[13px] font-semibold text-ink"><Users size={15} className="text-primary" /> {t("onboarding.sec.owners")}</h3>
          <ul className="divide-y divide-line rounded-lg border border-line">
            {ex.owners.map((o, i) => (
              <li key={i} className="flex items-center justify-between gap-2 px-3 py-2 text-[12.5px]">
                <span className="font-medium text-ink">{ar(o.name)}</span>
                <span className="text-subtle">{ar(o.type)}{o.identity?.id ? <span dir="ltr"> · {o.identity.id}</span> : null}</span>
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      {/* الإدارة */}
      {ex.managers?.length ? (
        <div>
          <h3 className="mb-2 flex items-center gap-1.5 text-[13px] font-semibold text-ink"><Briefcase size={15} className="text-primary" /> {t("onboarding.sec.managers")}</h3>
          <ul className="divide-y divide-line rounded-lg border border-line">
            {ex.managers.map((m, i) => (
              <li key={i} className="flex items-center justify-between gap-2 px-3 py-2 text-[12.5px]">
                <span className="font-medium text-ink">{ar(m.name)}</span>
                <span className="text-subtle">{m.positions?.map((p) => ar(p)).join("، ")}</span>
              </li>
            ))}
          </ul>
          {ex.governance?.wayOfWork?.ar ? <p className="mt-1.5 text-[11.5px] text-subtle">{t("onboarding.f.wayOfWork")}: {ar(ex.governance.wayOfWork)}</p> : null}
        </div>
      ) : null}

      {/* العنوان الوطني (مُتحقَّق من السجلّ الرسمي) */}
      {ex.address ? (
        <div>
          <h3 className="mb-2 flex items-center gap-1.5 text-[13px] font-semibold text-ink">
            <MapPin size={15} className="text-primary" /> {t("onboarding.sec.address")}
            <span className="inline-flex items-center gap-1 rounded bg-success-soft px-1.5 py-0.5 text-[10px] font-semibold text-success"><ShieldCheck size={11} /> {t("onboarding.verified")}</span>
          </h3>
          <div className="rounded-lg border border-line bg-surface-2/30 px-3 py-2.5 text-[12.5px] leading-6">
            {ex.address.title ? <p className="font-medium text-ink">{ex.address.title}</p> : null}
            <p className="text-ink">{[ex.address.building_number, ex.address.street, ex.address.district].filter(Boolean).join("، ")}</p>
            <p className="text-muted">{[ex.address.city, ex.address.region_name, ex.address.post_code].filter(Boolean).join(" · ")}</p>
            {(ex.address.additional_number || ex.address.unit_number) ? (
              <p className="text-subtle">{ex.address.additional_number ? `${t("onboarding.addr.additional")} ${ex.address.additional_number}` : ""}{ex.address.additional_number && ex.address.unit_number ? " · " : ""}{ex.address.unit_number ? `${t("onboarding.addr.unit")} ${ex.address.unit_number}` : ""}</p>
            ) : null}
            {ex.address.latitude && ex.address.longitude ? (
              <a href={`https://www.google.com/maps?q=${ex.address.latitude},${ex.address.longitude}`} target="_blank" rel="noopener noreferrer" className="mt-1 inline-flex items-center gap-1 text-[11.5px] font-medium text-primary hover:underline"><MapPin size={12} /> {t("onboarding.addr.map")}</a>
            ) : null}
          </div>
        </div>
      ) : null}
    </div>
  );
}
