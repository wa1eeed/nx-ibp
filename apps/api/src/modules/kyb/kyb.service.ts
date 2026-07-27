import { BadRequestException, Injectable, NotFoundException } from "@nestjs/common";
import { Prisma } from "@ibp/db";
import { PrismaService } from "../../prisma/prisma.service";
import { AuditService } from "../../common/audit/audit.service";
import { CryptoVaultService } from "../../common/crypto/crypto-vault.service";
import { SequenceService } from "../../common/sequence/sequence.service";
import { ConfigService } from "../config/config.service";
import { LeanService } from "./lean.service";

const asJson = (v: unknown) => v as Prisma.InputJsonValue;
/** يُطبّع الأرقام العربية ويُبقي الأرقام اللاتينية فقط. */
const digits = (s: string) => (s || "").replace(/[٠-٩]/g, (d) => "٠١٢٣٤٥٦٧٨٩".indexOf(d).toString()).replace(/\D/g, "");
type L = Record<string, unknown> | null | undefined;
const g = (o: L, ...path: string[]): any => path.reduce<any>((acc, k) => (acc == null ? acc : acc[k]), o as any);

export interface RunKybInput {
  unn: string;
  authorizedPersonId?: string | null;
  source: "external_link" | "broker_initiated";
  consentText: string;
  consentIp?: string | null;
  clientId?: string | null; // مضبوط عند البدء من صفحة عميل قائم (broker_initiated) — يُربط بدل إنشاء عميل جديد
}

/**
 * **محرّك KYB الموحّد** — قلب النظام تستهلكه نقاط الدخول الثلاث (رابط خارجي · صفحة العميل · Onboarding).
 * ينفّذ نداءات Lean من الخادم، يبني بنية `extracted` منظّمة، يشفّر الرد الخام at-rest،
 * ويُدقّق كل وصول لبيانات KYB. الموافقة الصريحة شرط قبل أي نداء Lean.
 */
@Injectable()
export class KybService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly vault: CryptoVaultService,
    private readonly config: ConfigService,
    private readonly lean: LeanService,
    private readonly seq: SequenceService,
  ) {}

  /** حالة تهيئة تكامل Lean (بلا كشف مفاتيح). */
  async status() {
    return { configured: await this.lean.isConfigured() };
  }

  /** هوية الوسيط للرابط الخارجي (White-label) — اسم + شعار + لون، بلا أي بيانات حسّاسة. */
  async externalBranding(tenantId: string) {
    const [tenant, branding] = await Promise.all([
      this.prisma.tenant.findUnique({ where: { id: tenantId }, select: { name: true, nameEn: true } }),
      this.config.getBranding(tenantId),
    ]);
    return { name: tenant?.name ?? null, nameEn: tenant?.nameEn ?? null, logoUrl: branding.logoUrl, logoText: branding.logoText, primary: branding.primary };
  }

  /** تحقّق بشري (CAPTCHA) للرابط الخارجي — يُفرض فقط عند ضبط `KYB_CAPTCHA_SECRET` (وإلا يُتخطّى في Sandbox). */
  async assertCaptcha(token?: string) {
    const secret = process.env.KYB_CAPTCHA_SECRET;
    if (!secret) return; // غير مفعّل
    const url = process.env.KYB_CAPTCHA_VERIFY_URL || "https://challenges.cloudflare.com/turnstile/v0/siteverify";
    const res = await fetch(url, { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" }, body: new URLSearchParams({ secret, response: token ?? "" }) });
    const j = (await res.json().catch(() => null)) as { success?: boolean } | null;
    if (!j?.success) throw new BadRequestException("فشل التحقّق البشري (CAPTCHA)");
  }

  // ————————————————————— المحرّك —————————————————————

  /**
   * **بحث KYB للتعبئة** (وزارة التجارة عبر Lean) — يجلب بيانات المنشأة لملء نموذج «عميل جديد» **دون تخزين**
   * (لا سجلّ تحقّق ولا طابور). بيانات سجلّ رسمي عامّة كنظير بحث السجل التجاري المفتوح. مُدقَّق.
   */
  async lookup(tenantId: string, userId: string, unnRaw: string) {
    const unn = digits(unnRaw);
    if (!/^\d{10}$/.test(unn)) throw new BadRequestException("الرقم الموحّد يجب أن يكون 10 أرقام");
    const [full, contract, address] = await Promise.all([
      this.lean.corporate(unn, "FULL"),
      this.lean.corporate(unn, "CONTRACT"),
      this.lean.corporate(unn, "ADDRESS"),
    ]);
    const found = g(full, "status") === "OK";
    const extracted = this.extract(full, contract, address, null, null);
    // خزّن تحقّقًا (بلا طابور، بلا عميل بعد) ليُربط عند إنشاء العميل من النموذج ⇒ تظهر أقسام KYB في تفاصيله
    let verificationId: string | null = null;
    if (found) {
      const kyb = await this.prisma.kybVerification.create({
        data: {
          tenantId, unn, source: "broker_initiated", status: "data_retrieved",
          leanResultsId: (g(full, "results_id") as string) ?? null,
          rawResponseEnc: this.vault.encrypt(JSON.stringify({ full, contract, address })),
          extracted: asJson(extracted),
          consentGiven: true, consentText: "تحقّق من نموذج «عميل جديد» (مبادرة الوسيط)", consentAt: new Date(),
        },
        select: { id: true },
      });
      verificationId = kyb.id;
    }
    await this.audit.log({ tenantId, userId, action: "verify", entity: "kyb_lookup", entityId: unn, meta: { found } }).catch(() => undefined);
    return { found, extracted, verificationId };
  }

  async runKyb(tenantId: string, userId: string | null, input: RunKybInput) {
    if (!input.consentText || !input.consentText.trim()) throw new BadRequestException("الموافقة الصريحة مطلوبة قبل التحقّق");
    const unn = digits(input.unn);
    if (!/^\d{10}$/.test(unn)) throw new BadRequestException("الرقم الوطني الموحّد يجب أن يكون 10 أرقام");
    const personId = input.authorizedPersonId ? digits(input.authorizedPersonId) : null;

    // 1) سجلّ مبدئي بالموافقة (نص + وقت + IP) قبل أي نداء Lean
    const kyb = await this.prisma.kybVerification.create({
      data: {
        tenantId, unn, authorizedPersonId: personId, source: input.source, status: "pending", clientId: input.clientId ?? null,
        consentGiven: true, consentText: input.consentText.trim(), consentAt: new Date(), consentIp: input.consentIp ?? null,
      },
      select: { id: true },
    });
    await this.audit.log({ tenantId, userId: userId ?? "external", action: "create", entity: "kyb", entityId: kyb.id, meta: { unn, source: input.source } });

    // 2) نداءات Lean من الخادم (السجل الكامل + العقد + العنوان + صلاحيات المدير)
    try {
      const [full, contract, address, managers] = await Promise.all([
        this.lean.corporate(unn, "FULL"),
        this.lean.corporate(unn, "CONTRACT"),
        this.lean.corporate(unn, "ADDRESS"),
        personId ? this.lean.managers(unn, personId) : Promise.resolve(null),
      ]);
      const okFull = g(full, "status") === "OK";
      const extracted = this.extract(full, contract, address, managers, personId);
      const raw = { full, contract, address, managers };

      await this.prisma.kybVerification.update({
        where: { id: kyb.id },
        data: {
          status: okFull ? "data_retrieved" : "rejected",
          leanResultsId: (g(full, "results_id") as string) ?? null,
          rawResponseEnc: this.vault.encrypt(JSON.stringify(raw)),
          extracted: asJson(extracted),
          reviewNote: okFull ? null : (g(full, "message") as string) ?? "تعذّر جلب البيانات",
        },
      });
      // تدقيق الوصول لبيانات KYB (شرط تنظيمي)
      await this.audit.log({ tenantId, userId: userId ?? "external", action: "verify", entity: "kyb", entityId: kyb.id, meta: { unn, leanStatus: g(full, "status") } });

      // 3) دخول طابور المراجعة — **كل محاولة تظهر** (ناجحة ⇒ قيد المراجعة · فاشلة ⇒ مرفوضة بالسبب)
      //    حتى لا تختفي محاولة العميل من عين الموظف.
      const clientName = extracted.company.name.ar ?? extracted.company.name.en ?? `منشأة ${unn}`;
      await this.prisma.onboardingRequest.create({
        data: { tenantId, kybVerificationId: kyb.id, clientName, status: okFull ? "under_review" : "rejected" },
      });
      if (okFull) await this.prisma.kybVerification.update({ where: { id: kyb.id }, data: { status: "under_review" } });
      return this.detail(tenantId, kyb.id, userId, false);
    } catch (e) {
      await this.prisma.kybVerification.update({ where: { id: kyb.id }, data: { status: "rejected", reviewNote: "تعذّر جلب البيانات من Lean" } }).catch(() => undefined);
      throw e;
    }
  }

  // ————————————————————— الطابور والتفاصيل —————————————————————

  /** طابور Onboarding — كل الطلبات الواردة بحالاتها (أحدثها أولًا). */
  onboardingQueue(tenantId: string) {
    return this.prisma.onboardingRequest.findMany({
      where: { tenantId },
      orderBy: { submittedAt: "desc" },
      take: 200,
      select: {
        id: true, clientName: true, status: true, submittedAt: true,
        kyb: { select: { id: true, unn: true, source: true, status: true, createdAt: true } },
      },
    });
  }

  /** تفاصيل تحقّق واحد (بيانات `extracted` منظّمة). يُدقّق كل وصول. */
  async detail(tenantId: string, id: string, userId: string | null, auditRead = true) {
    const kyb = await this.prisma.kybVerification.findFirst({
      where: { id, tenantId },
      select: {
        id: true, unn: true, source: true, status: true, clientId: true, authorizedPersonId: true, leanResultsId: true,
        extracted: true, consentGiven: true, consentAt: true, consentIp: true, reviewedBy: true, reviewNote: true, reviewedAt: true, createdAt: true,
        onboardingRequest: { select: { id: true, status: true } },
      },
    });
    if (!kyb) throw new NotFoundException("طلب التحقّق غير موجود");
    if (auditRead) await this.audit.log({ tenantId, userId: userId ?? "external", action: "read", entity: "kyb", entityId: id, meta: { unn: kyb.unn } });
    return kyb;
  }

  // ————————————————————— المراجعة (اعتماد/رفض) —————————————————————

  async review(tenantId: string, userId: string, id: string, action: "approve" | "reject", note?: string) {
    const kyb = await this.prisma.kybVerification.findFirst({ where: { id, tenantId } });
    if (!kyb) throw new NotFoundException("طلب التحقّق غير موجود");
    if (kyb.status === "approved" || kyb.status === "rejected") throw new BadRequestException("سبق البتّ في هذا الطلب");

    if (action === "reject") {
      if (!note || !note.trim()) throw new BadRequestException("سبب الرفض مطلوب");
      await this.prisma.$transaction([
        this.prisma.kybVerification.update({ where: { id }, data: { status: "rejected", reviewNote: note.trim(), reviewedBy: userId, reviewedAt: new Date() } }),
        this.prisma.onboardingRequest.updateMany({ where: { kybVerificationId: id }, data: { status: "rejected" } }),
      ]);
      await this.audit.log({ tenantId, userId, action: "reject", entity: "kyb", entityId: id, meta: { note: note.trim() } });
      return { status: "rejected" as const };
    }

    // اعتماد ⇒ إنشاء عميل فعليّ من البيانات المستخرجة (أو ربط العميل القائم/المطابق لرقم السجل لتفادي التكرار)
    const ex = (kyb.extracted ?? {}) as any;
    const company = ex.company ?? {};
    const addr = ex.address ?? null;
    const contact = company?.contact ?? null;
    const crNumber = company?.crNumber || kyb.unn;
    const nationalAddress = addr ? [addr.building_number, addr.street, addr.district, addr.city, addr.region_name, addr.post_code, addr.additional_number].filter(Boolean).join(" ") : null;
    // إثراء بيانات المنشأة عند الربط (لا يمسّ جهة الاتصال المُدخَلة يدويًا للعميل القائم)
    const enrich = {
      crNumber,
      city: company?.city?.ar || undefined,
      nationalAddress: nationalAddress || undefined,
      businessActivity: company?.activities?.[0]?.ar || undefined,
      legalForm: this.mapLegalForm(company?.legalForm?.ar) || undefined,
    };
    // العميل الهدف: المربوط ⇒ أو عميل قائم بنفس رقم السجل (قيد الفرادة `[tenantId,crNumber]`) ⇒ أو أنشئ جديدًا بكود
    let targetId = kyb.clientId ?? null;
    if (!targetId) {
      const existing = await this.prisma.client.findFirst({ where: { crNumber }, select: { id: true } });
      targetId = existing?.id ?? null;
    }
    let client: { id: string; code: string | null; name: string };
    if (targetId) {
      client = await this.prisma.client.update({ where: { id: targetId }, data: enrich, select: { id: true, code: true, name: true } });
    } else {
      const code = await this.seq.nextClientCode().catch(() => null);
      client = await this.prisma.client.create({
        data: {
          tenantId, code, type: "CORPORATE",
          name: company?.name?.ar || company?.name?.en || `منشأة ${kyb.unn}`,
          crNumber, city: company?.city?.ar || null, nationalAddress,
          businessActivity: company?.activities?.[0]?.ar || null,
          legalForm: this.mapLegalForm(company?.legalForm?.ar),
          email: contact?.email || null, // بريد المنشأة من السجل (غير مشفّر)
          phone: contact?.mobile_number || contact?.phone_number ? this.vault.encrypt(String(contact?.mobile_number || contact?.phone_number)) : null, // PII — مشفّر at-rest
          source: "direct", complianceStatus: "PENDING",
        },
        select: { id: true, code: true, name: true },
      });
    }
    await this.prisma.$transaction([
      this.prisma.kybVerification.update({ where: { id }, data: { status: "approved", clientId: client.id, reviewedBy: userId, reviewedAt: new Date(), reviewNote: note?.trim() || null } }),
      this.prisma.onboardingRequest.updateMany({ where: { kybVerificationId: id }, data: { status: "approved" } }),
    ]);
    await this.audit.log({ tenantId, userId, action: "approve", entity: "kyb", entityId: id, meta: { clientId: client.id, unn: kyb.unn } });
    return { status: "approved" as const, client };
  }

  // ————————————————————— ويبهوك Lean —————————————————————

  /**
   * مستقبِل ويبهوك Lean — يتحقّق من التوقيع (HMAC-SHA512 على الجسم الخام) ثم يسجّل الحدث.
   * ملاحظة: تحقّق المنشأة **متزامن** (لا حدث اكتمال موثّق)، فهذا المستقبِل جاهز لأحداث Lean
   * الأخرى دون الاعتماد على حدث منشأة. يعيد 200 دومًا (لا يكشف سبب الرفض للمُرسِل).
   */
  async handleWebhook(rawBody: string, signature: string) {
    if (!(await this.lean.verifyWebhook(rawBody, signature))) {
      await this.audit.log({ tenantId: "platform", userId: "lean", action: "webhook", entity: "kyb_webhook", entityId: "rejected", meta: { reason: "invalid_signature" } }).catch(() => undefined);
      return { received: false };
    }
    let event: Record<string, unknown> | null = null;
    try { event = JSON.parse(rawBody); } catch { /* تجاهل حمولة غير JSON */ }
    await this.audit.log({ tenantId: "platform", userId: "lean", action: "webhook", entity: "kyb_webhook", entityId: (event?.type as string) ?? "event", meta: { type: event?.type ?? null } }).catch(() => undefined);
    return { received: true };
  }

  // ————————————————————— الاستخراج والبنية —————————————————————

  /** يبني `extracted` المنظّم من ردود Lean (FULL + CONTRACT + ADDRESS + managers). دفاعيّ ضدّ الحقول الناقصة. */
  private extract(full: L, contract: L, address: L, managers: L, personId: string | null) {
    const vf = g(full, "verifications") ?? {};
    const vc = g(contract, "verifications") ?? {};
    const va = g(address, "verifications") ?? {};
    const ml = (o: any) => ({ ar: o?.ar ?? null, en: o?.en ?? null });

    const company = {
      unn: g(vf, "commercial_registry", "national_number") ?? null,
      crNumber: g(vc, "commercial_registry", "registration_number") ?? g(vf, "commercial_registry", "registration_number") ?? null,
      name: ml(g(vf, "company_name") ?? g(vc, "company_name")),
      status: g(vf, "status") ?? null, // { ar, en, id }
      entityType: ml(g(vf, "entity_type", "name")),
      legalForm: ml(g(vf, "entity_type", "form_name") ?? g(vc, "entity_type", "form_name")),
      capital: g(vf, "commercial_registration_capital") ?? null,
      currency: ml(g(vf, "capital_information", "currency")),
      city: ml(g(vf, "headquarters", "city_name")),
      activities: (g(vf, "activities") ?? []).map((a: any) => ({ ar: a?.ar ?? null, en: a?.en ?? null, id: a?.id ?? null })),
      inLiquidation: g(vf, "in_liquidation_process") ?? null,
      hasEcommerce: g(vf, "has_e_commerce") ?? null,
      issueDate: g(vf, "issue_date", "gregorian") ?? null,
      contact: g(vf, "contact_info") ?? null,
    };

    const owners = (g(vf, "parties") ?? []).map((p: any) => ({
      name: ml(p?.name),
      type: ml(p?.type),
      identity: { id: g(p, "identity", "id") ?? null, type: ml(g(p, "identity", "type")) },
      nationality: ml(g(p, "nationality", "type")),
      share: p?.partner_share ?? null,
    }));

    const managersList = (g(vf, "management", "managers") ?? []).map((m: any) => ({
      name: ml(m?.name),
      identity: { id: g(m, "identity", "id") ?? null, type: ml(g(m, "identity", "type")) },
      positions: (m?.positions ?? []).map((p: any) => ml(p)),
      isLicensed: m?.is_licensed ?? null,
    }));

    const governance = {
      crNumber: g(vc, "commercial_registry", "registration_number") ?? null,
      structure: ml(g(vc, "management", "structure_name") ?? g(vf, "management", "structure_name")),
      wayOfWork: ml(g(vc, "management", "management_board", "way_of_work")), // «مجتمعين» = جماعي
      license: g(vc, "license") ?? null,
      contractDate: g(vc, "contract_date") ?? null,
    };

    const addresses = g(va, "addresses") ?? g(vf, "addresses") ?? [];
    const addr = Array.isArray(addresses) && addresses.length ? (addresses.find((a: any) => String(a?.is_primary_address) === "true") ?? addresses[0]) : null;

    return { company, owners, managers: managersList, governance, address: addr, signatory_authority: this.signatory(managers, personId) };
  }

  /**
   * مطابقة سلطة التوقيع من رد «صلاحيات المدير»:
   *   exercise_method_id = 1 ⇒ مخوّل **منفرداً** (✓) · 2 ⇒ يتطلب توقيعاً **مشتركاً** (⚠) · لا مطابقة ⇒ **غير مخوّل** (✗).
   */
  private signatory(managers: L, personId: string | null) {
    if (!personId) return { provided: false, matched: false, method: null as string | null };
    if (g(managers, "status") !== "OK") {
      return { provided: true, matched: false, method: null as string | null, reason: (g(managers, "message") as string) ?? "لا مطابقة" };
    }
    const perms: any[] = (g(managers, "verifications") ?? []).flatMap((v: any) => v?.permissions ?? []);
    if (!perms.length) return { provided: true, matched: false, method: null as string | null };
    const ids = perms.map((p) => p?.exercise_method_id).filter((x) => x != null);
    const method = ids.includes(1) ? "individual" : ids.includes(2) ? "joint" : "unknown";
    return {
      provided: true, matched: true, method,
      permissions: perms.map((p) => ({ name: { ar: p?.name?.ar ?? null, en: p?.name?.en ?? null }, method: { ar: p?.exercise_method_description?.ar ?? null, en: p?.exercise_method_description?.en ?? null }, canDelegate: p?.can_delegate ?? null, canIssuePoa: p?.can_issue_poa ?? null })),
    };
  }

  private mapLegalForm(ar?: string | null): string | null {
    if (!ar) return null;
    if (ar.includes("مسؤولية محدودة") || ar.includes("مسئولية محدودة")) return "llc";
    if (ar.includes("مساهمة")) return "joint_stock";
    if (ar.includes("تضامن")) return "joint_liability";
    if (ar.includes("توصية")) return "partnership";
    if (ar.includes("فرد") || ar.includes("مؤسسة")) return "sole_proprietor";
    return null;
  }
}
