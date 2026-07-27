import { Injectable, Logger, ServiceUnavailableException } from "@nestjs/common";
import { createHmac, timingSafeEqual } from "node:crypto";

type LeanEnv = "sandbox" | "production";
export type CorporateType = "FULL" | "BASIC" | "CONTRACT" | "ADDRESS";

/** مضيفات Lean حسب البيئة (من التوثيق الرسمي — لا قيم مخمّنة). */
const HOSTS: Record<LeanEnv, { auth: string; api: string }> = {
  sandbox: { auth: "https://auth.sandbox.sa.leantech.me", api: "https://sandbox.sa.leantech.me" },
  production: { auth: "https://auth.sa.leantech.me", api: "https://api2.sa.leantech.me" },
};

/**
 * عميل Lean Tech (v2.0-KSA) — **كل نداءات Lean من الخادم فقط**.
 * المفاتيح منصّية عبر البيئة (LEAN_CLIENT_ID/SECRET/ENV/WEBHOOK_SECRET) — لا تظهر في الواجهة ولا السجلّات.
 * OAuth2 client_credentials مع تخزين مؤقّت للتوكن حتى قبيل انتهائه. لا يُطبع السرّ ولا التوكن أبدًا.
 */
@Injectable()
export class LeanService {
  private readonly logger = new Logger("LeanService");
  private token: { value: string; expMs: number } | null = null;

  private env(): LeanEnv {
    return (process.env.LEAN_ENV ?? "sandbox").toLowerCase() === "production" ? "production" : "sandbox";
  }
  private hosts() {
    return HOSTS[this.env()];
  }
  /** هل التكامل مُهيّأ بمفاتيح فعلية؟ (للعرض/البوّابة — لا يكشف القيم). */
  isConfigured(): boolean {
    return !!(process.env.LEAN_CLIENT_ID && process.env.LEAN_CLIENT_SECRET);
  }

  /** توكن Bearer صالح (يُعاد استخدامه من الكاش حتى قبل انتهائه بدقيقة). */
  private async accessToken(): Promise<string> {
    const now = Date.now();
    if (this.token && this.token.expMs - 60_000 > now) return this.token.value;
    const clientId = process.env.LEAN_CLIENT_ID;
    const clientSecret = process.env.LEAN_CLIENT_SECRET;
    if (!clientId || !clientSecret) throw new ServiceUnavailableException("تكامل Lean غير مُهيّأ (LEAN_CLIENT_ID/LEAN_CLIENT_SECRET)");
    const body = new URLSearchParams({ client_id: clientId, client_secret: clientSecret, grant_type: "client_credentials", scope: "api" });
    const res = await fetch(`${this.hosts().auth}/oauth2/token`, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body,
    });
    if (!res.ok) {
      this.logger.error(`Lean token request failed: HTTP ${res.status}`); // لا نطبع الجسم (قد يحوي تلميحات اعتماد)
      throw new ServiceUnavailableException("تعذّرت مصادقة Lean");
    }
    const json = (await res.json()) as { access_token?: string; expires_in?: number };
    if (!json.access_token) throw new ServiceUnavailableException("رد مصادقة Lean بلا توكن");
    this.token = { value: json.access_token, expMs: now + (json.expires_in ?? 3599) * 1000 };
    return this.token.value;
  }

  /** نداء POST مُصادَق إلى واجهة Lean. يُعيد جسم JSON (أو null). لا يطبع التوكن. */
  private async post<T = Record<string, unknown>>(path: string, payload: unknown): Promise<T | null> {
    const token = await this.accessToken();
    const res = await fetch(`${this.hosts().api}${path}`, {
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

  /**
   * تحقّق توقيع الويبهوك — HMAC-SHA512 على **الجسم الخام** بمفتاح `LEAN_WEBHOOK_SECRET`
   * ومقارنة ثابتة الزمن مع رأس `lean-signature`.
   */
  verifyWebhook(rawBody: string, signature?: string | null): boolean {
    const secret = process.env.LEAN_WEBHOOK_SECRET;
    if (!secret || !signature) return false;
    const expected = createHmac("sha512", secret).update(rawBody, "utf8").digest("hex");
    const a = Buffer.from(expected);
    const b = Buffer.from(signature);
    return a.length === b.length && timingSafeEqual(a, b);
  }
}
