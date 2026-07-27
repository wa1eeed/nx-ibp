-- إعداد تكامل Lean (KYB) يديره السوبر أدمن — Sandbox/Production مع مفاتيح مشفّرة at-rest.
CREATE TABLE "PlatformLeanSettings" (
    "id" TEXT NOT NULL DEFAULT 'singleton',
    "environment" TEXT NOT NULL DEFAULT 'sandbox',
    "sandboxClientId" TEXT,
    "sandboxClientSecretEnc" TEXT,
    "productionClientId" TEXT,
    "productionClientSecretEnc" TEXT,
    "webhookSecretEnc" TEXT,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PlatformLeanSettings_pkey" PRIMARY KEY ("id")
);
