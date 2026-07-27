-- تحقّق العميل الشركة (KYB) عبر Lean Tech — محرّك موحّد + طابور Onboarding.

-- CreateTable
CREATE TABLE "KybVerification" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "clientId" TEXT,
    "unn" TEXT NOT NULL,
    "authorizedPersonId" TEXT,
    "source" TEXT NOT NULL DEFAULT 'broker_initiated',
    "status" TEXT NOT NULL DEFAULT 'pending',
    "leanResultsId" TEXT,
    "rawResponseEnc" TEXT,
    "extracted" JSONB,
    "consentGiven" BOOLEAN NOT NULL DEFAULT false,
    "consentText" TEXT,
    "consentAt" TIMESTAMP(3),
    "consentIp" TEXT,
    "reviewedBy" TEXT,
    "reviewNote" TEXT,
    "reviewedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "KybVerification_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "OnboardingRequest" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "kybVerificationId" TEXT NOT NULL,
    "clientName" TEXT,
    "status" TEXT NOT NULL DEFAULT 'under_review',
    "submittedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "OnboardingRequest_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "KybVerification_tenantId_idx" ON "KybVerification"("tenantId");

-- CreateIndex
CREATE INDEX "KybVerification_tenantId_status_idx" ON "KybVerification"("tenantId", "status");

-- CreateIndex
CREATE INDEX "KybVerification_tenantId_unn_idx" ON "KybVerification"("tenantId", "unn");

-- CreateIndex
CREATE UNIQUE INDEX "OnboardingRequest_kybVerificationId_key" ON "OnboardingRequest"("kybVerificationId");

-- CreateIndex
CREATE INDEX "OnboardingRequest_tenantId_status_idx" ON "OnboardingRequest"("tenantId", "status");

-- AddForeignKey
ALTER TABLE "KybVerification" ADD CONSTRAINT "KybVerification_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OnboardingRequest" ADD CONSTRAINT "OnboardingRequest_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OnboardingRequest" ADD CONSTRAINT "OnboardingRequest_kybVerificationId_fkey" FOREIGN KEY ("kybVerificationId") REFERENCES "KybVerification"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
