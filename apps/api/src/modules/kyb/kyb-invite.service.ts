import { Injectable, UnauthorizedException } from "@nestjs/common";
import { JwtService } from "@nestjs/jwt";

interface InvitePayload { t: string; c: string | null; purpose: "kyb_invite" }

/**
 * توكن دعوة الرابط الخارجي — **JWT موقّع منتهي الصلاحية مرتبط بالمستأجر** (لا صفحة عامة قابلة للتخمين).
 * سرّ مستقلّ (KYB_INVITE_SECRET) أو JWT_SECRET احتياطًا. الصلاحية الافتراضية ٧ أيام.
 */
@Injectable()
export class KybInviteService {
  constructor(private readonly jwt: JwtService) {}

  private secret(): string {
    return process.env.KYB_INVITE_SECRET || process.env.JWT_SECRET || "dev-only-change-me";
  }

  sign(tenantId: string, opts?: { clientId?: string | null; expiresIn?: string }): string {
    const payload: InvitePayload = { t: tenantId, c: opts?.clientId ?? null, purpose: "kyb_invite" };
    return this.jwt.sign(payload, { secret: this.secret(), expiresIn: opts?.expiresIn ?? "7d" });
  }

  verify(token: string): { tenantId: string; clientId: string | null } {
    try {
      const p = this.jwt.verify<InvitePayload>(token, { secret: this.secret() });
      if (p.purpose !== "kyb_invite" || !p.t) throw new Error("bad payload");
      return { tenantId: p.t, clientId: p.c ?? null };
    } catch {
      throw new UnauthorizedException("رابط الدعوة غير صالح أو منتهي الصلاحية");
    }
  }
}
