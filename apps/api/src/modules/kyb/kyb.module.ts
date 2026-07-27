import { Module } from "@nestjs/common";
import { KybController } from "./kyb.controller";
import { KybService } from "./kyb.service";
import { KybInviteService } from "./kyb-invite.service";
import { LeanService } from "./lean.service";
import { PlatformLeanSettingsService } from "./platform-lean-settings.service";
import { ConfigModule } from "../config/config.module";

/**
 * تحقّق العميل الشركة (KYB) عبر Lean Tech — محرّك موحّد + طابور Onboarding + رابط خارجي.
 * Prisma/Audit/RateLimit/CryptoVault/Jwt عالميّة؛ نستورد ConfigModule لهوية الوسيط (White-label).
 */
@Module({
  imports: [ConfigModule],
  controllers: [KybController],
  providers: [KybService, KybInviteService, LeanService, PlatformLeanSettingsService],
  exports: [PlatformLeanSettingsService], // يديره السوبر أدمن عبر PlatformModule
})
export class KybModule {}
