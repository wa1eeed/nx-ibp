"use client";

import { useEffect } from "react";
import { useRouter } from "@/i18n/routing";

// دُمجت أدوات التحقّق الحكومي داخل صفحة «استقبال العملاء» (تبويب التحقّق الحكومي) — إعادة توجيه للروابط القديمة.
export default function VerificationRedirect() {
  const router = useRouter();
  useEffect(() => { router.replace("/tenant/onboarding"); }, [router]);
  return null;
}
