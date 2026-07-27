import { BadRequestException, Body, Controller, Get, Headers, HttpCode, Ip, Param, Post, Req } from "@nestjs/common";
import type { Request } from "express";
import { KybService } from "./kyb.service";
import { KybInviteService } from "./kyb-invite.service";
import { RateLimitService } from "../../common/security/rate-limit.service";
import { Authorize } from "../rbac/authorize.decorator";
import { CurrentUser } from "../auth/current-user.decorator";
import { Public } from "../auth/public.decorator";
import { ExternalKybDto, InviteKybDto, KybLookupDto, ReviewKybDto, StartKybDto } from "./dto/kyb.dto";

/**
 * تحقّق العميل الشركة (KYB) عبر Lean — المحرّك الموحّد بثلاث نقاط دخول.
 * المسارات الداخلية محكومة بصلاحية `clients` (+ عزل المستأجر)؛ المسارات الخارجية عامّة
 * محميّة بتوكن دعوة موقّع + rate-limit + CAPTCHA + موافقة صريحة.
 */
@Controller("kyb")
export class KybController {
  constructor(
    private readonly kyb: KybService,
    private readonly invites: KybInviteService,
    private readonly rateLimit: RateLimitService,
  ) {}

  // ————————————————————— داخل المنصّة (موظفو الوسيط) —————————————————————

  @Authorize({ module: "clients", action: "read" })
  @Get("status")
  status() {
    return this.kyb.status();
  }

  // نقطة الدخول ٢: بدء التحقّق (من صفحة العميل أو مستقلّ)
  @Authorize({ module: "clients", action: "create" })
  @HttpCode(200)
  @Post("verify")
  verify(@CurrentUser("tenantId") tenantId: string, @CurrentUser("userId") userId: string, @Body() dto: StartKybDto, @Ip() ip: string) {
    return this.kyb.runKyb(tenantId, userId, {
      unn: dto.unn, authorizedPersonId: dto.authorizedPersonId ?? null, source: "broker_initiated",
      consentText: dto.consentText, consentIp: ip, clientId: dto.clientId ?? null,
    });
  }

  // بحث للتعبئة (وزارة التجارة عبر Lean) — يملأ نموذج «عميل جديد» دون تخزين
  @Authorize({ module: "clients", action: "create" })
  @HttpCode(200)
  @Post("lookup")
  lookup(@CurrentUser("tenantId") tenantId: string, @CurrentUser("userId") userId: string, @Body() dto: KybLookupDto) {
    return this.kyb.lookup(tenantId, userId, dto.unn);
  }

  // نقطة الدخول ٣: طابور Onboarding
  @Authorize({ module: "clients", action: "read" })
  @Get("onboarding")
  onboarding(@CurrentUser("tenantId") tenantId: string) {
    return this.kyb.onboardingQueue(tenantId);
  }

  @Authorize({ module: "clients", action: "read" })
  @Get("onboarding/:id")
  detail(@CurrentUser("tenantId") tenantId: string, @CurrentUser("userId") userId: string, @Param("id") id: string) {
    return this.kyb.detail(tenantId, id, userId);
  }

  @Authorize({ module: "clients", action: "update" })
  @HttpCode(200)
  @Post("onboarding/:id/review")
  review(@CurrentUser("tenantId") tenantId: string, @CurrentUser("userId") userId: string, @Param("id") id: string, @Body() dto: ReviewKybDto) {
    return this.kyb.review(tenantId, userId, id, dto.action, dto.note);
  }

  // توليد رابط دعوة خارجي (توكن موقّع منتهي الصلاحية)
  @Authorize({ module: "clients", action: "create" })
  @HttpCode(200)
  @Post("invite")
  invite(@CurrentUser("tenantId") tenantId: string, @Body() dto: InviteKybDto) {
    const token = this.invites.sign(tenantId, { clientId: dto.clientId ?? null, expiresIn: dto.expiresIn });
    return { token, path: `/kyb/${token}` };
  }

  // ————————————————————— الرابط الخارجي (عام) —————————————————————

  // هوية الوسيط للصفحة الخارجية (White-label) — يتحقّق من صلاحية التوكن
  @Public()
  @Get("external/:token")
  externalContext(@Param("token") token: string) {
    const { tenantId } = this.invites.verify(token);
    return this.kyb.externalBranding(tenantId);
  }

  // إرسال العميل من الصفحة الخارجية — موافقة صريحة (نص + وقت + IP) قبل أي نداء Lean
  @Public()
  @HttpCode(200)
  @Post("external/submit")
  async externalSubmit(@Body() dto: ExternalKybDto, @Ip() ip: string) {
    const { tenantId, clientId } = this.invites.verify(dto.token);
    if (!dto.consent) throw new BadRequestException("يلزم الموافقة الصريحة قبل جلب البيانات");
    // حدّ المعدّل بحسب IP + CAPTCHA عند تفعيله
    await this.rateLimit.assertNotLocked("kyb_ext", ip);
    await this.rateLimit.recordFailure("kyb_ext", ip);
    await this.kyb.assertCaptcha(dto.captchaToken);
    return this.kyb.runKyb(tenantId, null, {
      unn: dto.unn, authorizedPersonId: dto.authorizedPersonId ?? null, source: "external_link",
      consentText: dto.consentText, consentIp: ip, clientId: clientId ?? null,
    });
  }

  // ————————————————————— ويبهوك Lean (عام، موقّع) —————————————————————

  @Public()
  @HttpCode(200)
  @Post("webhook")
  webhook(@Req() req: Request & { rawBody?: string }, @Headers("lean-signature") signature: string) {
    return this.kyb.handleWebhook(req.rawBody ?? "", signature);
  }
}
