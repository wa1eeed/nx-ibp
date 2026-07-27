# 41 — تحقّق العميل الشركة (KYB) والاستقبال عبر Lean Tech

> نظام **اعرف منشأتك (KYB)** لعملاء الوسيط الشركات: محرّك تحقّق موحّد في الخلفية مبنيّ على مزوّد البيانات **Lean Tech (v2.0-KSA)**، تستهلكه **ثلاث نقاط دخول** بلا تكرار للمنطق. KYC الفرد المفوّض عبر «يقين» (التكامل القائم). الهدف: التحقّق من هوية المنشأة وملكيتها وسلطة التوقيع قبل إنشاء العميل في المنصّة.

## جدول المحتويات
- [1. المبدأ المعماري](#1-المبدأ-المعماري)
- [2. تكامل Lean](#2-تكامل-lean)
- [3. النماذج وآلة الحالة](#3-النماذج-وآلة-الحالة)
- [4. نقاط الدخول الثلاث](#4-نقاط-الدخول-الثلاث)
- [5. سلطة التوقيع](#5-سلطة-التوقيع)
- [6. الأمان والخصوصية](#6-الأمان-والخصوصية)
- [7. الـ endpoints](#7-الـ-endpoints)

## 1. المبدأ المعماري

**محرّك KYB موحّد واحد** ([`KybService`](../apps/api/src/modules/kyb/kyb.service.ts)) هو قلب النظام؛ تستهلكه نقاط الدخول الثلاث (رابط خارجي · صفحة العميل · طابور Onboarding). **كل نداءات Lean من الخادم فقط** — مفتاح Lean لا يظهر في أي واجهة إطلاقًا. الإعداد **منصّي**: يُدار من **لوحة السوبر أدمن** ([`/admin/lean`](../apps/web/src/app/[locale]/admin/lean/page.tsx) — مبدّل بيئة Sandbox/Production + مفاتيح مشفّرة at-rest، انظر [docs/38 §3-ب](./38-super-admin-console.md)) ويقرأ منه `LeanService` **أولاً** ثم يتراجع لمتغيّرات البيئة (`LEAN_*`). العزل بـ`tenant_id` على سجلات KYB.

**عرض موحّد**: مكوّن [`KybExtractedView`](../apps/web/src/components/kyb/KybExtractedView.tsx) يعرض **كل** حقول `extracted` (هوية الشركة كاملة · التواصل · الملّاك · الإدارة · الحوكمة · العنوان · التوقيع)، وتستهلكه **صفحة الاستقبال وصفحة العميل معًا** فتتطابقان بالبناء.

## 2. تكامل Lean

قُرئ التوثيق الرسمي وأُثبت الشكل الفعلي بنداء Sandbox (UNN تجريبي `7001272184`) **قبل** كتابة أي كود. [`LeanService`](../apps/api/src/modules/kyb/lean.service.ts):

| النداء | المسار | الغرض |
|---|---|---|
| توكن | `POST {auth}/oauth2/token` (client_credentials, scope=api) | مصادقة خادمية، كاش حتى قبيل الانتهاء |
| المنشأة | `POST {api}/verifications/v1/corporates` (`type: FULL/CONTRACT/ADDRESS`) | السجل الكامل · العقد/الحوكمة · العنوان الوطني |
| المدير | `POST {api}/verifications/v1/corporates/managers` | صلاحيات المدير (سلطة التوقيع) |
| ويبهوك | استقبال موقّع (HMAC-SHA512 على الجسم الخام، رأس `lean-signature`) | أحداث Lean (اختياري) |

المضيفات (من التوثيق، لا تخمين): **Sandbox** `auth.sandbox.sa.leantech.me` + `sandbox.sa.leantech.me` · **Production** `auth.sa.leantech.me` + `api2.sa.leantech.me`. المدخل هو **الرقم الوطني الموحّد (UNN)** (١٠ أرقام).

**قرار تقني**: تحقّق المنشأة **متزامن** — يُرجع البيانات فورًا (`status: OK/PENDING/FAILED` + `results_id` + `verifications{…}`)، ولا يوجد حدث webhook موثّق لاكتماله. لذا بُني التدفّق متزامنًا، مع إبقاء مستقبِل ويبهوك موقّع جاهزًا لأحداث Lean الأخرى.

**بنية `extracted`** (مبنيّة من `FULL`+`CONTRACT`+`ADDRESS`+`managers`، دفاعيًّا): `company` (اسم/سجل/حالة/كيان/رأس مال/نشاط/تصفية) · `owners[]` (الملّاك والشركاء UBO ونِسبهم) · `managers[]` (الإدارة ومناصبهم) · `governance` (أسلوب الإدارة «مجتمعين»=جماعي، الترخيص، تاريخ العقد) · `address` (العنوان الوطني) · `signatory_authority`.

## 3. النماذج وآلة الحالة

نموذجان (هجرة `kyb_verification`) معزولان بالمستأجر:
- **`KybVerification`**: `unn` · `authorizedPersonId` · `source` (external_link/broker_initiated) · `status` · `leanResultsId` · **`rawResponseEnc`** (رد Lean الخام مشفّر AES-256-GCM at-rest) · **`extracted`** (منظّم للعرض) · حقول الموافقة (`consentGiven/Text/At/Ip`) · حقول المراجعة (`reviewedBy/Note/At`) · `clientId` (يُربط بعد الاعتماد).
- **`OnboardingRequest`**: طابور مراجعة الموظف (يرتبط بـKybVerification، `clientName`، `status`).

```
external_link / broker_initiated → pending → (Lean) data_retrieved
→ under_review (يظهر في Onboarding) → الموظف يعتمد/يرفض
→ approved (يُنشأ/يُربط العميل) | rejected (بسبب)
```

## 4. نقاط الدخول الثلاث

1. **رابط خارجي لكل وسيط** ([`/kyb/[token]`](../apps/web/src/app/[locale]/kyb/[token]/page.tsx)): توكن JWT موقّع منتهي الصلاحية مرتبط بالمستأجر ([`KybInviteService`](../apps/api/src/modules/kyb/kyb-invite.service.ts)) — لا صفحة عامة قابلة للتخمين. **White-label** (شعار/لون الوسيط من الإعدادات) + حقل UNN + هوية المفوّض + **مربّع موافقة صريحة** + إرسال. تنادي backend فقط.
2. **من صفحة العميل** ([`clients/[id]`](../apps/web/src/app/[locale]/tenant/clients/[id]/page.tsx)): زرّ «بدء التحقّق (KYB)» للمنشآت — نفس التدفّق، `source=broker_initiated`، يربط النتيجة بالعميل القائم. وفي **نموذج «عميل جديد»** زرّ **«تحقّق عبر وزارة التجارة»** (`POST /kyb/lookup` — بحث تعبئة لا يُخزَّن) يملأ حقول النموذج ببيانات Lean بجانب زرّ «البيانات المفتوحة».
3. **طابور Onboarding** ([`/tenant/onboarding`](../apps/web/src/app/[locale]/tenant/onboarding/page.tsx)): كل الطلبات الواردة بحالاتها (**حتى الفاشلة تظهر** مرفوضةً بالسبب)؛ التفاصيل في أقسام (هوية الشركة · الملّاك · الإدارة · **العنوان الوطني** الكامل مُتحقَّق + خريطة) + **بادج سلطة التوقيع**؛ **اعتماد** (⇒ عميل فعليّ يُنشأ/يُربط ويُثرى) أو **رفض** (بسبب). رابط الدعوة له أزرار نسخ/فتح/مشاركة.

**تبويب «التحقّق الحكومي»**: دُمجت أدوات صفحة التحقّق القديمة (أرصدة العمليات · KYC يقين · السجل التجاري من البيانات المفتوحة · سجلّ العمليات) داخل صفحة الاستقبال كتبويب ثانٍ ([`GovVerificationPanel`](../apps/web/src/components/verification/GovVerificationPanel.tsx))؛ صفحة `/tenant/verification` صارت إعادة توجيه.

**صفحة العميل (360°)**: تعرض **بطاقة «بيانات التحقّق (KYB)»** المطابِقة للاستقبال (الشكل القانوني · رأس المال · الحالة · النشاط · العنوان الوطني مُتحقَّق + خريطة · الملّاك · الإدارة · بادج التوقيع) عند وجود تحقّق مرتبط، مع أيقونات بجانب حقول «بيانات العميل».

## 5. سلطة التوقيع

من رد «صلاحيات المدير»، الحقل الحاسم `permissions[].exercise_method_id`:

| القيمة | البادج |
|---|---|
| `1` (منفرداً) | ✓ **مخوّل منفرداً** (أخضر) |
| `2` (مجتمعين) | ⚠ **يتطلب توقيعاً مشتركاً** (كهرماني) |
| لا مطابقة / `FAILED` | ✗ **غير مخوّل / لم تتم المطابقة** (أحمر) |

تُطابَق هوية المفوّض المُدخل مع نتيجة المدير؛ غياب الهوية ⇒ «لم تُدخل هوية المفوّض».

## 6. الأمان والخصوصية

- **الموافقة الصريحة شرط قبل أي نداء Lean** (يُسجَّل نصّها + الوقت + IP)، خصوصًا الرابط الخارجي.
- **المفتاح منصّي في البيئة، مشفّر السرّية، لا يظهر في الواجهة/السجلّات** (LeanService لا يطبع السرّ ولا التوكن).
- **الرد الخام مشفّر at-rest** (AES-256-GCM عبر `CryptoVaultService`).
- **تدقيق لكل وصول** لبيانات KYB (`create`/`verify`/`read`/`approve`/`reject`).
- الرابط الخارجي محميّ: توكن موقّع منتهٍ + **rate-limit** بحسب IP + **CAPTCHA** (عند `KYB_CAPTCHA_SECRET`).
- عزل كامل بـ`tenant_id`، وثنائية اللغة عربي/إنجليزي RTL.
- **قبل الإنتاج**: تأكيد أن اتفاق Lean يغطّي هذا الاستخدام، وطلب بيئة الإنتاج بعد اكتمال Sandbox.

## 7. الـ endpoints

| المسار | الوصول |
|---|---|
| `GET /kyb/status` · `GET /kyb/onboarding[/:id]` | `clients:read` |
| `POST /kyb/verify` · `POST /kyb/invite` | `clients:create` |
| `POST /kyb/onboarding/:id/review` | `clients:update` |
| `GET /kyb/external/:token` · `POST /kyb/external/submit` | عام (توكن دعوة + موافقة + rate-limit/CAPTCHA) |
| `POST /kyb/webhook` | عام (موقّع HMAC-SHA512) |

متغيّرات البيئة في [docs/14](./14-environment-variables.md) (`LEAN_*`, `KYB_*`). فحص Sandbox: [`apps/api/scripts/lean-sandbox-probe.mjs`](../apps/api/scripts/lean-sandbox-probe.mjs).

## انظر أيضاً
- [23 — التحقّق الحكومي](./23-government-verification.md) (يقين/واثق/السجل التجاري) · [04 — الأمان والعزل](./04-security-and-multitenancy.md) · [03 — نموذج البيانات](./03-data-model.md)
