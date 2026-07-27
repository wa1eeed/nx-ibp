import { Injectable, Logger, ServiceUnavailableException } from "@nestjs/common";
import { createHmac, timingSafeEqual } from "node:crypto";
import { PlatformLeanSettingsService, type LeanEnv } from "./platform-lean-settings.service";

export type CorporateType = "FULL" | "BASIC" | "CONTRACT" | "ADDRESS";

/** مضيفات Lean حسب البيئة (من التوثيق الرسمي — لا قيم مخمّنة). */
const HOSTS: Record<LeanEnv, { auth: string; api: string }> = {
  sandbox: { auth: "https://auth.sandbox.sa.leantech.me", api: "https://sandbox.sa.leantech.me" },
  production: { auth: "https://auth.sa.leantech.me", api: "https://api2.sa.leantech.me" },
};

interface LeanConfig { environment: LeanEnv; clientId: string | null; clientSecret: string | null; webhookSecret: string | null }

/**
 * عميل Lean Tech (v2.0-KSA) — **كل نداءات Lean من الخادم فقط**.
 * الإعداد **من قاعدة البيانات أولاً** (يديره السوبر أدمن) ثم تراجُع لمتغيّرات البيئة (`LEAN_*`).
 * OAuth2 client_credentials مع تخزين مؤقّت للتوكن. لا يُطبع السرّ ولا التوكن أبداً.
 */
@Injectable()
export class LeanService {
  private readonly logger = new Logger("LeanService");
  private token: { value: string; expMs: number; env: LeanEnv } | null = null;

  constructor(private readonly settings: PlatformLeanSettingsService) {}

  /** الإعداد الفعّال — قاعدة البيانات أولاً ثم متغيّرات البيئة. */
  private async cfg(): Promise<LeanConfig> {
    const db = await this.settings.effectiveConfig().catch(() => null);
    if (db) return db;
    const environment: LeanEnv = (process.env.LEAN_ENV ?? "sandbox").toLowerCase() === "production" ? "production" : "sandbox";
    return {
      environment,
      clientId: process.env.LEAN_CLIENT_ID ?? null,
      clientSecret: process.env.LEAN_CLIENT_SECRET ?? null,
      webhookSecret: process.env.LEAN_WEBHOOK_SECRET ?? null,
    };
  }

  /** هل التكامل مُهيّأ بمفاتيح فعلية (قاعدة أو بيئة)؟ */
  async isConfigured(): Promise<boolean> {
    const c = await this.cfg();
    return !!(c.clientId && c.clientSecret);
  }

  private async accessToken(c: LeanConfig): Promise<string> {
    const now = Date.now();
    if (this.token && this.token.env === c.environment && this.token.expMs - 60_000 > now) return this.token.value;
    if (!c.clientId || !c.clientSecret) throw new ServiceUnavailableException("تكامل Lean غير مُهيّأ — اضبطه من لوحة السوبر أدمن أو متغيّرات البيئة");
    const body = new URLSearchParams({ client_id: c.clientId, client_secret: c.clientSecret, grant_type: "client_credentials", scope: "api" });
    const res = await fetch(`${HOSTS[c.environment].auth}/oauth2/token`, { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" }, body });
    if (!res.ok) {
      this.logger.error(`Lean token request failed: HTTP ${res.status}`); // لا نطبع الجسم
      throw new ServiceUnavailableException("تعذّرت مصادقة Lean");
    }
    const json = (await res.json()) as { access_token?: string; expires_in?: number };
    if (!json.access_token) throw new ServiceUnavailableException("رد مصادقة Lean بلا توكن");
    this.token = { value: json.access_token, expMs: now + (json.expires_in ?? 3599) * 1000, env: c.environment };
    return this.token.value;
  }

  private async post<T = Record<string, unknown>>(path: string, payload: unknown): Promise<T | null> {
    const c = await this.cfg();
    const token = await this.accessToken(c);
    const res = await fetch(`${HOSTS[c.environment].api}${path}`, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const json = (await res.json().catch(() => null)) as T | null;
    if (!res.ok) this.logger.warn(`Lean ${path} → HTTP ${res.status}`);
    return json;
  }

  /** تحقّق المنشأة بنوع محدّد (FULL/CONTRACT/ADDRESS/BASIC) بالرقم الوطني الموحّد. */
  corporate<T = Record<string, unknown>>(unn: string, type: CorporateType, language = "ar") {
    return this.post<T>("/verifications/v1/corporates", { type, language, identifications: [{ type: "UNIFIED_NUMBER", value: unn }] });
  }

  /** صلاحيات المدير (سلطة التوقيع) بالرقم الموحّد + هوية المدير. */
  managers<T = Record<string, unknown>>(unn: string, personId: string, personIdType = "NATIONAL_ID", language = "ar") {
    return this.post<T>("/verifications/v1/corporates/managers", {
      language,
      identifications: [
        { type: "UNIFIED_NUMBER", value: unn },
        { type: personIdType, value: personId },
      ],
    });
  }

  /** تحقّق توقيع الويبهوك — HMAC-SHA512 على **الجسم الخام** بالسرّ (قاعدة أولاً ثم البيئة) ومقارنة ثابتة الزمن. */
  async verifyWebhook(rawBody: string, signature?: string | null): Promise<boolean> {
    const secret = (await this.cfg()).webhookSecret;
    if (!secret || !signature) return false;
    const expected = createHmac("sha512", secret).update(rawBody, "utf8").digest("hex");
    const a = Buffer.from(expected);
    const b = Buffer.from(signature);
    return a.length === b.length && timingSafeEqual(a, b);
  }
}
