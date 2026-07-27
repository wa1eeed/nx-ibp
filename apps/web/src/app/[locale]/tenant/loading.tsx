import { PageLoader } from "@/components/ui/PageLoader";

// لودر التنقّل لكل صفحات لوحة التحكّم (يظهر أثناء انتقال المسار؛ يبقى الشريط الجانبي).
export default function TenantLoading() {
  return <PageLoader minh="70vh" />;
}
