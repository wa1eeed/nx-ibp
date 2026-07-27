// تعريف الموديولز وبنية التنقل — مصدر واحد يستهلكه الشريط الجانبي ومحرّك الصلاحيات.
// الترتيب وحالات "قريباً" مطابقة للتصميم المرجعي في design-references/.

export type ModuleKey =
  | "dashboard"
  | "crm"
  | "clients"
  | "verification"
  | "onboarding"
  | "requests"
  | "underwriting"
  | "policies"
  | "producers"
  | "products"
  | "documents"
  | "service"
  | "renewals"
  | "premiums"
  | "commissions"
  | "claims"
  | "complaints"
  | "aml"
  | "reports"
  | "targets"
  | "insurers"
  | "compliance"
  | "finance"
  | "attendance"
  | "payroll"
  | "leave"
  | "settings.account"
  | "settings.org"
  | "settings.staff"
  | "settings.roles"
  | "settings.integrations"
  | "settings.email"
  | "settings.payment"
  | "settings.notifications"
  | "settings.approvalChain"
  | "settings.audit"
  | "settings.security";

export interface NavItem {
  /** مفتاح الترجمة: nav.<key> في ملفات الرسائل. */
  key: ModuleKey;
  /** المسار بعد بادئة اللغة، مثل /tenant/clients. */
  href: string;
  /** اسم أيقونة lucide-react. */
  icon: string;
  /** مفتاح الـ entitlement المقابل (module.<x> أو feature.<x>) — تحقّق الباقة (يُخفى العنصر إن لم يكن مفعّلًا). */
  entitlement?: string;
  /** وحدة الصلاحية (RBAC) إن اختلفت عن الوحدة المشتقّة من entitlement — مثل CRM: صلاحية sales لكن entitlement feature.crm. */
  module?: string;
  /** قيد التطوير في النموذج الأولي الحالي. */
  comingSoon?: boolean;
}

export interface NavGroup {
  /** مفتاح ترجمة عنوان المجموعة: navGroup.<key>. */
  key: string;
  items: NavItem[];
  /** إخفاء عنوان المجموعة (للعنصر المثبَّت أعلى القائمة مثل لوحة التحكّم). */
  hideLabel?: boolean;
}

/**
 * تنقّل لوحة موظف/أدمن شركة الوساطة — مُجمَّع حسب دورة عمل الوساطة
 * (GUIDELINES.md §1: مبيعات ← تسعير ← إنتاج ← خدمة ← مطالبات ← مالية) لتحسين تجربة المستخدم.
 */
export const TENANT_NAV: NavGroup[] = [
  // مثبَّت أعلى القائمة بلا عنوان
  {
    key: "overview",
    hideLabel: true,
    items: [{ key: "dashboard", href: "/tenant/dashboard", icon: "LayoutDashboard" }],
  },
  // العملاء والامتثال (الاستقطاب والتحقّق)
  {
    key: "clients",
    items: [
      { key: "crm", href: "/tenant/crm", icon: "KanbanSquare", entitlement: "feature.crm", module: "sales" },
      { key: "clients", href: "/tenant/clients", icon: "Users", entitlement: "module.clients" },
      { key: "verification", href: "/tenant/verification", icon: "BadgeCheck" },
      { key: "onboarding", href: "/tenant/onboarding", icon: "UserCheck", entitlement: "module.clients" },
      { key: "compliance", href: "/tenant/compliance", icon: "ShieldCheck", entitlement: "module.compliance" },
    ],
  },
  // الإنتاج والتجديد (طلب ← اكتتاب ← إصدار ← تجديد)
  {
    key: "production",
    items: [
      { key: "products", href: "/tenant/products", icon: "Boxes", entitlement: "module.sales" },
      { key: "requests", href: "/tenant/requests", icon: "FileText", entitlement: "module.sales" },
      { key: "underwriting", href: "/tenant/underwriting", icon: "FileSpreadsheet", entitlement: "module.production", module: "underwriting" },
      { key: "policies", href: "/tenant/policies", icon: "FileCheck2", entitlement: "module.production" },
      { key: "renewals", href: "/tenant/renewals", icon: "RefreshCw", entitlement: "module.production" },
    ],
  },
  // الخدمة والمطالبات (ما بعد البيع)
  {
    key: "operations",
    items: [
      { key: "service", href: "/tenant/service", icon: "Headset", entitlement: "module.service" },
      { key: "claims", href: "/tenant/claims", icon: "ClipboardList", entitlement: "module.claims" },
      { key: "complaints", href: "/tenant/complaints", icon: "MessageSquareWarning", entitlement: "module.compliance" },
      { key: "aml", href: "/tenant/aml", icon: "ShieldAlert", entitlement: "module.compliance" },
      { key: "documents", href: "/tenant/documents", icon: "FolderOpen", entitlement: "module.clients" },
    ],
  },
  // المالية
  {
    key: "finance",
    items: [
      { key: "finance", href: "/tenant/finance", icon: "Landmark", entitlement: "module.finance" },
      { key: "premiums", href: "/tenant/premiums", icon: "Coins", entitlement: "module.finance" },
      { key: "commissions", href: "/tenant/commissions", icon: "Percent", entitlement: "module.finance" },
      { key: "producers", href: "/tenant/producers", icon: "Handshake", entitlement: "feature.producers", module: "finance" },
      { key: "insurers", href: "/tenant/insurers", icon: "Umbrella", entitlement: "module.finance" },
    ],
  },
  // التقارير والتحليلات
  {
    key: "insights",
    items: [
      { key: "reports", href: "/tenant/reports", icon: "BarChart3", entitlement: "module.reports" },
      { key: "targets", href: "/tenant/targets", icon: "Target", entitlement: "module.reports" },
    ],
  },
  // الموارد البشرية (الرواتب + الإجازات) — محكومة بصلاحية hr؛ متاحة لكل الباقات
  {
    key: "hr",
    items: [
      { key: "attendance", href: "/tenant/settings/attendance", icon: "Clock", module: "dashboard" }, // خدمة ذاتية لكل موظف
      { key: "payroll", href: "/tenant/finance/payroll", icon: "Wallet", module: "hr" },
      { key: "leave", href: "/tenant/settings/leave", icon: "CalendarDays", module: "hr" },
    ],
  },
  // الإعدادات والاشتراك
  {
    key: "settings",
    items: [
      // «حسابي» يجمع: الاشتراك والفوترة + معلومات الحساب + الهوية البصرية (تبويبات)
      { key: "settings.account", href: "/tenant/settings/account", icon: "UserCircle" },
      // الهيكل الإداري والموظفون
      { key: "settings.org", href: "/tenant/settings/org", icon: "Network" },
      { key: "settings.staff", href: "/tenant/settings/staff", icon: "UserCog" },
      { key: "settings.roles", href: "/tenant/settings/roles", icon: "KeyRound" },
      // التكاملات والبريد والأمان
      { key: "settings.integrations", href: "/tenant/settings/integrations", icon: "Plug" },
      { key: "settings.email", href: "/tenant/settings/email", icon: "Mail" },
      { key: "settings.payment", href: "/tenant/settings/payment", icon: "CreditCard" },
      { key: "settings.notifications", href: "/tenant/settings/notifications", icon: "Bell" },
      { key: "settings.approvalChain", href: "/tenant/settings/approval-chain", icon: "ListChecks" },
      { key: "settings.audit", href: "/tenant/settings/audit", icon: "ScrollText", entitlement: "module.compliance" },
      { key: "settings.security", href: "/tenant/settings/security", icon: "ShieldCheck" },
    ],
  },
];

/** وحدات الـ API (NestJS) — module لكل مجال، حسب GUIDELINES.md §5. */
export const API_MODULES = [
  "auth",
  "tenants",
  "rbac",
  "billing",
  "clients",
  "sales",
  "production",
  "service",
  "claims",
  "finance",
  "documents",
  "verification",
  "reports",
  "compliance",
  "hr",
] as const;
export type ApiModule = (typeof API_MODULES)[number];
