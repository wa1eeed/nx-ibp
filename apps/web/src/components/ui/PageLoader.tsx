import { ShieldCheck } from "lucide-react";

/**
 * لودر احترافي بهوية المنصّة — درع العلامة داخل حلقة دوّارة + نقاط نابضة.
 * حياديّ الثيم (يستخدم متغيّرات primary). بلا حالة — صالح للخادم والعميل.
 */
export function PageLoader({ label, minh = "55vh" }: { label?: string; minh?: string }) {
  return (
    <div className="grid w-full place-items-center" style={{ minHeight: minh }}>
      <div className="flex flex-col items-center gap-4">
        <div className="relative grid h-16 w-16 place-items-center">
          <span className="absolute inset-0 animate-spin rounded-full border-[3px] border-primary/15 border-t-primary [animation-duration:900ms]" />
          <span className="grid h-11 w-11 place-items-center rounded-xl bg-primary-strong text-primary-fg shadow-sm"><ShieldCheck size={22} /></span>
        </div>
        <div className="flex items-center gap-1.5">
          <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-primary [animation-delay:-0.3s]" />
          <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-primary [animation-delay:-0.15s]" />
          <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-primary" />
        </div>
        {label ? <span className="text-[12px] text-subtle">{label}</span> : null}
      </div>
    </div>
  );
}
