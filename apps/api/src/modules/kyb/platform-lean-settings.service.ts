import { BadRequestException, Injectable } from "@nestjs/common";
import { PrismaService } from "../../prisma/prisma.service";
import { CryptoVaultService } from "../../common/crypto/crypto-vault.service";
import { AuditService } from "../../common/audit/audit.service";

export type LeanEnv = "sandbox" | "production";

export interface PlatformLeanView {
  environment: LeanEnv;
  sandboxClientId: string | null;
  hasSandboxSecret: boolean;
  productionClientId: string | null;
  hasProductionSecret: boolean;
  hasWebhookSecret: boolean;
  activeConfigured: boolean; // البيئة الفعّالة مكتملة (مُعرّف + سرّ)
}

const ID = "singleton";
const AUTH_HOST: Record<LeanEnv, string> = {
  sandbox: "https://auth.sandbox.sa.leantech.me",
  production: "https://auth.sa.leantech.me",
};

/**
 * إعداد تكامل Lean (KYB) — يديره السوبر أدمن. يخزّن مفاتيح Sandbox وProduction معًا (السرّي مشفّر at-rest)
 * و`environment` يحدّد الفعّال، فالتبديل sandbox⇄production بلا إعادة إدخال. السرّي لا يُعاد خامًا أبداً.
 * يقرأ منه `LeanService` أولاً ثم يتراجع لمتغيّرات البيئة (`LEAN_*`).
 */
@Injectable()
export class PlatformLeanSettingsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly vault: CryptoVaultService,
    private readonly audit: AuditService,
  ) {}

  private row() {
    return this.prisma.platformLeanSettings.findUnique({ where: { id: ID } });
  }

  async get(): Promise<PlatformLeanView> {
    const r = await this.row();
    const environment: LeanEnv = r?.environment === "production" ? "production" : "sandbox";
    const activeConfigured = environment === "production" ? !!(r?.productionClientId && r?.productionClientSecretEnc) : !!(r?.sandboxClientId && r?.sandboxClientSecretEnc);
    return {
      environment,
      sandboxClientId: r?.sandboxClientId ?? null,
      hasSandboxSecret: !!r?.sandboxClientSecretEnc,
      productionClientId: r?.productionClientId ?? null,
      hasProductionSecret: !!r?.productionClientSecretEnc,
      hasWebhookSecret: !!r?.webhookSecretEnc,
      activeConfigured,
    };
  }

  async save(
    adminId: string,
    dto: { environment?: string; sandboxClientId?: string; sandboxClientSecret?: string; productionClientId?: string; productionClientSecret?: string; webhookSecret?: string },
  ): Promise<PlatformLeanView> {
    const existing = await this.row();
    const environment: LeanEnv = dto.environment === "production" ? "production" : dto.environment === "sandbox" ? "sandbox" : ((existing?.environment as LeanEnv) ?? "sandbox");
    const t = (k?: string) => (k && k.trim() ? k.trim() : undefined);
    const sandboxClientId = t(dto.sandboxClientId) ?? existing?.sandboxClientId ?? null;
    const productionClientId = t(dto.productionClientId) ?? existing?.productionClientId ?? null;
    const sandboxClientSecretEnc = t(dto.sandboxClientSecret) ? this.vault.encrypt(t(dto.sandboxClientSecret)!) : existing?.sandboxClientSecretEnc ?? null;
    const productionClientSecretEnc = t(dto.productionClientSecret) ? this.vault.encrypt(t(dto.productionClientSecret)!) : existing?.productionClientSecretEnc ?? null;
    const webhookSecretEnc = t(dto.webhookSecret) ? this.vault.encrypt(t(dto.webhookSecret)!) : existing?.webhookSecretEnc ?? null;

    const data = { environment, sandboxClientId, sandboxClientSecretEnc, productionClientId, productionClientSecretEnc, webhookSecretEnc };
    await this.prisma.platformLeanSettings.upsert({ where: { id: ID }, update: data, create: { id: ID, ...data } });
    await this.audit.log({ tenantId: "platform", userId: adminId, action: "update", entity: "platform_lean", entityId: ID, meta: { environment } });
    return this.get();
  }

  /** بيانات البيئة الفعّالة مفكوكة التشفير (للـLeanService) — أو null إن كانت البيئة المختارة غير مكتملة. */
  async effectiveConfig(): Promise<{ environment: LeanEnv; clientId: string; clientSecret: string; webhookSecret: string | null } | null> {
    const r = await this.row();
    if (!r) return null;
    const environment: LeanEnv = r.environment === "production" ? "production" : "sandbox";
    const clientId = environment === "production" ? r.productionClientId : r.sandboxClientId;
    const enc = environment === "production" ? r.productionClientSecretEnc : r.sandboxClientSecretEnc;
    if (!clientId || !enc) return null;
    return { environment, clientId, clientSecret: this.vault.decrypt(enc), webhookSecret: r.webhookSecretEnc ? this.vault.decrypt(r.webhookSecretEnc) : null };
  }

  /** اختبار اتصال — يجلب توكن OAuth2 ببيانات البيئة الفعّالة (لا يطبع السرّ/التوكن). */
  async test(): Promise<{ ok: boolean; message: string }> {
    const c = await this.effectiveConfig();
    if (!c) throw new BadRequestException("البيئة الفعّالة غير مكتملة — أكمِل المُعرّف والسرّ أولاً");
    try {
      const body = new URLSearchParams({ client_id: c.clientId, client_secret: c.clientSecret, grant_type: "client_credentials", scope: "api" });
      const res = await fetch(`${AUTH_HOST[c.environment]}/oauth2/token`, { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" }, body });
      if (res.ok) return { ok: true, message: `نجح الاتصال (${c.environment})` };
      return { ok: false, message: `فشل الاتصال — HTTP ${res.status}` };
    } catch {
      return { ok: false, message: "تعذّر الوصول لخادم Lean" };
    }
  }
}
