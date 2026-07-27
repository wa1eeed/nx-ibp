"use client";

import { Building2, ShieldCheck, AlertTriangle, ShieldX, Users, Briefcase, MapPin, Scale, Phone } from "lucide-react";
import { useTranslations } from "next-intl";
import { Badge } from "@/components/ui/Badge";

export type ML = { ar: string | null; en: string | null };
export interface KybExtracted {
  company?: {
    unn?: string | null; crNumber?: string | null; name?: ML; status?: { ar: string | null; en: string | null; id?: number | null } | null;
    entityType?: ML; legalForm?: ML; capital?: number | null; currency?: ML; city?: ML; activities?: { ar: string | null; en: string | null; id?: string | null }[];
    inLiquidation?: boolean | null; hasEcommerce?: boolean | null; issueDate?: string | null; contact?: Record<string, string> | null;
  };
  owners?: { name: ML; type: ML; identity?: { id: string | null; type?: ML }; nationality?: ML; share?: unknown }[];
  managers?: { name: ML; identity?: { id: string | null; type?: ML }; positions?: ML[]; isLicensed?: boolean | null }[];
  governance?: { crNumber?: string | null; structure?: ML; wayOfWork?: ML; license?: Record<string, unknown> | null; contractDate?: string | null };
  address?: Record<string, string> | null;
  signatory_authority?: { provided: boolean; matched: boolean; method: string | null };
}

/**
 * عرض بيانات تحقّق KYB **موحّد وشامل** — يُستهلَك في صفحة الاستقبال وصفحة العميل معًا
 * فتتطابقان بالبناء وتحتويان كل الحقول التي يوفّرها Lean. مساحة اسم الترجمة: `kybView`.
 */
export function KybExtractedView({ extracted, unn, verificationStatus }: { extracted: KybExtracted; unn?: string | null; verificationStatus?: string | null }) {
  const t = useTranslations("kybView");
  const ex = extracted;
  const ar = (m?: ML | null) => m?.ar ?? m?.en ?? "—";
  const c = ex.company ?? {};
  const yn = (b?: boolean | null) => (b == null ? "—" : b ? t("yes") : t("no"));
  const co = c.contact ?? null;

  const Row = ({ label, value }: { label: string; value: React.ReactNode }) => (
    <div className="flex items-start justify-between gap-3 py-1.5 text-[12.5px]"><dt className="shrink-0 text-muted">{label}</dt><dd className="text-end font-medium text-ink">{value}</dd></div>
  );
  const Sec = ({ icon: Icon, title, children }: { icon: typeof Building2; title: React.ReactNode; children: React.ReactNode }) => (
    <div>
      <h3 className="mb-2 flex items-center gap-1.5 text-[13px] font-semibold text-ink"><Icon size={15} className="text-primary" /> {title}</h3>
      {children}
    </div>
  );

  const sig = ex.signatory_authority;
  const sigBadge = !sig || !sig.provided ? <Badge tone="neutral">{t("sig.none")}</Badge>
    : sig.matched && sig.method === "individual" ? <span className="inline-flex items-center gap-1 rounded bg-success-soft px-2 py-0.5 text-[11px] font-semibold text-success"><ShieldCheck size={12} /> {t("sig.individual")}</span>
    : sig.matched && sig.method === "joint" ? <span className="inline-flex items-center gap-1 rounded bg-warning-soft px-2 py-0.5 text-[11px] font-semibold text-warning"><AlertTriangle size={12} /> {t("sig.joint")}</span>
    : <span className="inline-flex items-center gap-1 rounded bg-danger-soft px-2 py-0.5 text-[11px] font-semibold text-danger"><ShieldX size={12} /> {t("sig.unauthorized")}</span>;

  const statusTone = c.status?.ar?.includes("موقوف") || c.status?.ar?.includes("معلق") ? "warning" : c.inLiquidation ? "danger" : "success";
  const a = ex.address;

  return (
    <div className="space-y-5">
      {/* شريط علوي: حالة التحقّق + الرقم الموحّد + سلطة التوقيع */}
      <div className="flex flex-wrap items-center gap-2">
        {verificationStatus ? <Badge tone={verificationStatus === "approved" ? "success" : verificationStatus === "rejected" ? "danger" : "info"}>{t(`st.${verificationStatus}`)}</Badge> : null}
        {unn ? <span className="text-[11.5px] text-subtle tnum" dir="ltr">{unn}</span> : null}
        <span className="ms-auto">{sigBadge}</span>
      </div>

      {/* هوية الشركة — كل الحقول */}
      <Sec icon={Building2} title={t("sec.company")}>
        <dl className="rounded-lg border border-line bg-surface-2/30 px-3 py-2">
          <Row label={t("f.name")} value={ar(c.name)} />
          <Row label={t("f.cr")} value={<span dir="ltr">{c.crNumber ?? "—"}</span>} />
          <Row label={t("f.unn")} value={<span dir="ltr">{c.unn ?? unn ?? "—"}</span>} />
          <Row label={t("f.status")} value={<Badge tone={statusTone}>{c.status?.ar ?? c.status?.en ?? "—"}</Badge>} />
          <Row label={t("f.entityType")} value={ar(c.entityType)} />
          <Row label={t("f.form")} value={ar(c.legalForm)} />
          <Row label={t("f.capital")} value={c.capital != null ? `${Number(c.capital).toLocaleString("en-US")} ${ar(c.currency)}` : "—"} />
          <Row label={t("f.city")} value={ar(c.city)} />
          <Row label={t("f.issueDate")} value={c.issueDate ?? "—"} />
          <Row label={t("f.liquidation")} value={yn(c.inLiquidation)} />
          <Row label={t("f.ecommerce")} value={yn(c.hasEcommerce)} />
          {c.activities?.length ? <Row label={t("f.activity")} value={<span className="text-end">{c.activities.map((x) => ar(x)).join("، ")}</span>} /> : null}
        </dl>
      </Sec>

      {/* بيانات التواصل (من السجل) */}
      {co && (co.phone_number || co.mobile_number || co.email || co.website_url) ? (
        <Sec icon={Phone} title={t("sec.contact")}>
          <dl className="rounded-lg border border-line bg-surface-2/30 px-3 py-2">
            {co.mobile_number ? <Row label={t("f.mobile")} value={<span dir="ltr">{co.mobile_number}</span>} /> : null}
            {co.phone_number ? <Row label={t("f.phone")} value={<span dir="ltr">{co.phone_number}</span>} /> : null}
            {co.email ? <Row label={t("f.email")} value={<span dir="ltr">{co.email}</span>} /> : null}
            {co.website_url ? <Row label={t("f.website")} value={<span dir="ltr">{co.website_url}</span>} /> : null}
          </dl>
        </Sec>
      ) : null}

      {/* الملّاك والشركاء — بالتفصيل */}
      {ex.owners?.length ? (
        <Sec icon={Users} title={t("sec.owners")}>
          <ul className="divide-y divide-line rounded-lg border border-line">
            {ex.owners.map((o, i) => (
              <li key={i} className="px-3 py-2 text-[12.5px]">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-medium text-ink">{ar(o.name)}</span>
                  <span className="text-subtle">{ar(o.type)}</span>
                </div>
                <div className="mt-0.5 flex flex-wrap gap-x-3 text-[11px] text-subtle">
                  {o.identity?.id ? <span dir="ltr">{ar(o.identity.type)}: {o.identity.id}</span> : null}
                  {o.nationality?.ar ? <span>{t("f.nationality")}: {ar(o.nationality)}</span> : null}
                </div>
              </li>
            ))}
          </ul>
        </Sec>
      ) : null}

      {/* الإدارة والمفوّضون — بالتفصيل */}
      {ex.managers?.length ? (
        <Sec icon={Briefcase} title={t("sec.managers")}>
          <ul className="divide-y divide-line rounded-lg border border-line">
            {ex.managers.map((m, i) => (
              <li key={i} className="px-3 py-2 text-[12.5px]">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-medium text-ink">{ar(m.name)}</span>
                  <span className="text-subtle">{m.positions?.map((p) => ar(p)).join("، ")}</span>
                </div>
                <div className="mt-0.5 flex flex-wrap gap-x-3 text-[11px] text-subtle">
                  {m.identity?.id ? <span dir="ltr">{ar(m.identity.type)}: {m.identity.id}</span> : null}
                  {m.isLicensed != null ? <span>{t("f.licensed")}: {yn(m.isLicensed)}</span> : null}
                </div>
              </li>
            ))}
          </ul>
        </Sec>
      ) : null}

      {/* الحوكمة (من عقد التأسيس) */}
      {ex.governance && (ex.governance.structure?.ar || ex.governance.wayOfWork?.ar || ex.governance.contractDate || ex.governance.license) ? (
        <Sec icon={Scale} title={t("sec.governance")}>
          <dl className="rounded-lg border border-line bg-surface-2/30 px-3 py-2">
            {ex.governance.structure?.ar ? <Row label={t("f.structure")} value={ar(ex.governance.structure)} /> : null}
            {ex.governance.wayOfWork?.ar ? <Row label={t("f.wayOfWork")} value={ar(ex.governance.wayOfWork)} /> : null}
            {ex.governance.license && (ex.governance.license as Record<string, unknown>).issuer_name ? <Row label={t("f.license")} value={ar((ex.governance.license as { issuer_name?: ML }).issuer_name)} /> : null}
            {ex.governance.contractDate ? <Row label={t("f.contractDate")} value={ex.governance.contractDate} /> : null}
          </dl>
        </Sec>
      ) : null}

      {/* العنوان الوطني (مُتحقَّق) */}
      {a ? (
        <Sec icon={MapPin} title={<span className="inline-flex items-center gap-1.5">{t("sec.address")} <span className="inline-flex items-center gap-1 rounded bg-success-soft px-1.5 py-0.5 text-[10px] font-semibold text-success"><ShieldCheck size={11} /> {t("verified")}</span></span>}>
          <div className="rounded-lg border border-line bg-surface-2/30 px-3 py-2.5 text-[12.5px] leading-6">
            {a.title ? <p className="font-medium text-ink">{a.title}</p> : null}
            <p className="text-ink">{[a.building_number, a.street, a.district].filter(Boolean).join("، ")}</p>
            <p className="text-muted">{[a.city, a.region_name, a.post_code].filter(Boolean).join(" · ")}</p>
            {a.additional_number || a.unit_number ? <p className="text-subtle">{a.additional_number ? `${t("f.additional")} ${a.additional_number}` : ""}{a.additional_number && a.unit_number ? " · " : ""}{a.unit_number ? `${t("f.unit")} ${a.unit_number}` : ""}</p> : null}
            {a.latitude && a.longitude ? <a href={`https://www.google.com/maps?q=${a.latitude},${a.longitude}`} target="_blank" rel="noopener noreferrer" className="mt-1 inline-flex items-center gap-1 text-[11.5px] font-medium text-primary hover:underline"><MapPin size={12} /> {t("map")}</a> : null}
          </div>
        </Sec>
      ) : null}
    </div>
  );
}
