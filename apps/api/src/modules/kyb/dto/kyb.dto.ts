import { IsBoolean, IsIn, IsOptional, IsString, MaxLength, MinLength } from "class-validator";

/** بدء التحقّق من داخل المنصّة (broker_initiated) — قد يُربط بعميل قائم. */
export class StartKybDto {
  @IsString() @MinLength(10) @MaxLength(15) unn!: string;
  @IsOptional() @IsString() @MaxLength(15) authorizedPersonId?: string;
  @IsString() @MinLength(5) @MaxLength(2000) consentText!: string;
  @IsOptional() @IsString() clientId?: string; // ربط بعميل قائم (زر «بدء التحقّق» من صفحته)
}

/** بحث KYB للتعبئة (وزارة التجارة عبر Lean) — لملء نموذج عميل جديد دون تخزين. */
export class KybLookupDto {
  @IsString() @MinLength(10) @MaxLength(15) unn!: string;
}

/** اعتماد/رفض طلب في طابور Onboarding. */
export class ReviewKybDto {
  @IsIn(["approve", "reject"]) action!: "approve" | "reject";
  @IsOptional() @IsString() @MaxLength(1000) note?: string; // إلزامي عند الرفض
}

/** توليد رابط دعوة خارجي (يُرجع توكنًا موقّعًا منتهي الصلاحية). */
export class InviteKybDto {
  @IsOptional() @IsString() clientId?: string; // ربط الدعوة بعميل قائم (اختياري)
  @IsOptional() @IsString() @MaxLength(20) expiresIn?: string; // مثل "7d" (افتراضي)
}

/** إرسال من الصفحة الخارجية — توكن الدعوة + بيانات + **موافقة صريحة**. */
export class ExternalKybDto {
  @IsString() @MinLength(20) token!: string;
  @IsString() @MinLength(10) @MaxLength(15) unn!: string;
  @IsOptional() @IsString() @MaxLength(15) authorizedPersonId?: string;
  @IsBoolean() consent!: boolean; // يجب أن تكون true
  @IsString() @MinLength(5) @MaxLength(2000) consentText!: string; // نصّ الموافقة المعروض
  @IsOptional() @IsString() @MaxLength(4000) captchaToken?: string; // يُفرض عند ضبط KYB_CAPTCHA_SECRET
}
