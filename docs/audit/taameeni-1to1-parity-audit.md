# تدقيق المطابقة 1:1 — Taameeni مقابل insurance_TAMENI

> **تحديث 2026-12-29:** تم إنجاز مطابقة سطح العميل بالكامل (35 مساراً مرجعياً + المرادفات) عبر إعادة بناء Next.js، واستكمال صفحات الإدارة الوظيفية واستبدال اختبارات client/admin النائبة باختبارات حقيقية؛ راجع `docs/audit/client-1to1-parity-closure.md`. التدقيق التالي تاريخي قبل الإنجاز.

- **تاريخ التدقيق:** 2026-12-28
- **الـCommit المدقق:** `6a1c45d179d66afb7e10bc68aa47f2f84aa281fb`
- **الفرع:** `main`
- **المرجع الخارجي:** `taameeni-verified-mastery-dossier.md` + حزم المصدر المرفوعة (`index-sv4lMyAM_cffc4b11.js`, `index-DfVe-tec_7575a153.js`, ملفات CSS).
- **المرجع الداخلي:** `docs/architecture.md`, `docs/status.md`, `docs/audit/taameeni-1to1-matrix.csv`, `docs/audit/parity-scorecard.json`.

> **تنبيه منهجي:** كود الخادم الأصلي غير موجود في الحزم المنشورة. التدقيق يقارن سطح الواجهة والاتصالات والعقود المستنتجة في الملف المرجعي مع المشروع الحالي. لذلك فإن أي «مطابقة 1:1» لا يمكن أن تكون مطابقة تنفيذ خادم أصلي؛ هي مطابقة سطح ووظائف مع بدائل آمنة.

## 0. الحكم التنفيذي

**المطابقة الحرفية 1:1 غير متحققة.** المشروع الحالي ليس نسخة طبق الأصل من Taameeni؛ هو **P1 foundation + شريحة P3/P4 جزئية** مبنية على نموذج أمان مختلف.

**المطابقة الآمنة 1:1 غير مكتملة.** توجد فجوات جوهرية في:

1. **صفحات العميل:** 35 مساراً في المصدر؛ الحالي يطابق مساراً واحداً فقط (`/`) بشكل `exact`، و5 مسارات `partial`، و10 مسارات آمنة مفقودة، و17 تدفقاً يجب عدم نسخه حرفياً لأنه يجمع PAN/CVV أو OTP/PIN أو بيانات نفاذ/بنك.
2. **الإدارة:** 17 وحدة/قسم في جرد المصدر؛ لا توجد وحدة `exact` واحدة. الموجود: 3 `partial` (login/forms/settings)، و7 مفقودة، و5 غير قابلة للنسخ، و2 إضافتان أمنيتان (dashboard/audit).
3. **REST:** 20 مساراً مصدراً؛ 0 `exact`، 5 `partial`، 10 مفقودة، 5 غير قابلة للنسخ.
4. **Socket:** 0 أحداث منفذة. المصدر يعرّف 4 جداول أحداث (العميل/الإدارة إرسالاً واستقبالاً) بمئات الحقول والأحداث.
5. **قاعدة البيانات:** 10 من 12 كياناً مستهدفاً موجودة شكلياً، لكن مع حقول ناقصة (IP/UA للجلسات، archivedAt/blockedAt للزوار، correlationId/IP في Audit، blocked_ips مفقود).
6. **الاختبارات (قبل الإنجاز):** 7 اختبارات Unit فقط (4 contracts + 3 أمان مشرفين). لاحقاً أضيفت اختبارات client (6) وadmin (3) عبر `node --test`.

### بطاقة النتائج

| المحور | إجمالي المصدر | exact | partial | missing | forbidden / out-of-scope | إضافة مقصودة |
|---|---:|---:|---:|---:|---:|---:|
| مسارات العميل | 35 | 1 | 5 | 10 | 17 forbidden + 2 out-of-scope | — |
| وحدات الإدارة | 17 | 0 | 3 | 7 | 5 | 2 |
| REST العميل | 7 | 0 | 2 | 4 | 1 | — |
| REST الإدارة | 13 | 0 | 3 | 6 | 4 | — |
| Socket | 4 جداول | 0 | 0 | كل الأحداث | — | — |
| كيانات البيانات المستهدفة | 12 | — | 10 مغطاة شكلياً | 2 | — | 6 جداول إضافية |
| الاختبارات | — | — | — | — | — | 7 Unit |

**النتيجة المختصرة:** لا يجوز وصف المشروع بأنه «مطابق 1:1» حالياً. يمكن تسميته بدقة: **أساس آمن جزئي، مع تغطية عميل/إدارة أقل من ربع السطح المرجعي**.

## 1. لماذا لا يمكن تحقيق 1:1 حرفي؟

1. **لا يوجد كود خادم أصلي:** الحزمة المنشورة للعميل والإدارة فقط؛ كل عقود الخادم وSocket مستنتجة. لا يمكن نسخ ما لم يُرصد.
2. **التدفقات الحساسة في المصدر غير قابلة للنسخ:** بطاقة كاملة + CVV، OTP، PIN، كلمات مرور البنوك، نفاذ/الراجحي، صورة وجه، محاكي `loginflow`.
3. **المصدر نفسه غير آمن:** fail-open في `verify-session`، توكن في `localStorage`، كل المشرفين `admin-1`، `admin:redirect` لحظي، `clearAllData` بلا إعادة مصادقة، PDF من DOM، `replaceAll` في CSV.
4. **المعمارية المستهدفة مختلفة عمداً:** الخطة المعتمدة تفصل العميل/الإدارة/الخادم وتستخدم جلسات HttpOnly وRBAC وPSP مستضاف ومزود هوية رسمي. هذا ليس «نسخاً حرفياً» بل **مطابقة وظيفية آمنة**.
5. **الفرق الزمني:** المشروع في P1 + شريحة P3/P4، بينما P4–P8 (عروض/دفع/تحقق/دعم/إطلاق) لم تكتمل.

## 2. تعريف «1:1» المعتمد في هذا التدقيق

بدلاً من المطابقة الحرفية غير الآمنة، نعتمد **Parity آمن**:

| المستوى | المعنى | معيار القبول |
|---|---|---|
| L0 — Route/IA | كل مسار أو قسم في المصدر له قرار موثق | لا صف بلا تصنيف: `exact` أو `safe-substitute` أو `divergence` أو `out-of-scope` |
| L1 — Workflow | نفس رحلة المستخدم، لكن التدفقات الحساسة عبر مزود | لا جمع PAN/CVV/OTP/PIN/نفاذ محلياً |
| L2 — Contract | REST/Socket/DB بعقود موحدة وZod/OpenAPI | كل عملية لها عقد واختبار |
| L3 — Visual | نفس لغة التصميم RTL والهوية | Tailwind + Radix + lucide، بدون MUI |
| L4 — Security | الضوابط عند مستوى الخطة | RBAC، CSRF، rate limit، step-up، audit، احتفاظ/تنقيح |

**تعريف الإنجاز:** كل صف في `taameeni-1to1-matrix.csv` يصبح `implemented` أو `safe-substitute` أو `intentional-divergence` مع سبب واختبار. حالياً الصفوف `missing` و`partial` هي فجوات مفتوحة.

## 3. الجرد الحالي

### 3.1 مسارات العميل الحالية

`/`, `/insurance/motor`, `/insurance/health`, `/quote/motor`, `/quote/health` (stub), `/checkout`, `/payment/return`, `/status/[ref]`, `/account`, `/support`, `/legal/privacy`, و404 حقيقي.

### 3.2 مسارات الإدارة الحالية

`/login`, `/dashboard`, `/leads`, `/leads/:id`, `/payments`, `/verifications`, `/chat`, `/audit`, `/settings` (feature flags), `/admins`, `/ops`, `/visitors` → redirect إلى `/leads`.

### 3.3 REST الحالي

- عام: `GET /api/v1/health`, `GET/POST /api/v1/session`, `POST /api/v1/quote-requests`.
- إدارة: `POST /api/v1/admin/auth/login`, `POST /api/v1/admin/auth/logout`, `GET /api/v1/admin/me`, `GET /api/v1/admin/dashboard`, `GET /api/v1/admin/leads`, `GET /api/v1/admin/leads/:id`, `PATCH /api/v1/admin/leads/:id`, `POST /api/v1/admin/leads/:id/offers`, `GET /api/v1/admin/feature-flags`, `PATCH /api/v1/admin/feature-flags/:key`, `GET /api/v1/admin/audit`.

### 3.4 قاعدة البيانات

18 Prisma model و5 enums. الموديلات المستخدمة فعلياً في التدفقات الحالية: `Visitor`, `QuoteRequest`, `QuoteOffer`, `AdminUser`, `AdminSession`, `AuditLog`, `FeatureFlag` (جزئياً). موديلات `PaymentAttempt`, `VerificationRequest`, `ChatThread`, `Message`, `Document`, `Outbox` موجودة لكنها غير موصولة بتدفقات كاملة.

## 4. مطابقة مسارات العميل (35 مساراً)

**الخلاصة:** 1 exact، 5 partial، 10 missing آمنة، 2 out-of-scope، 17 forbidden. كما أن **35 alias** (مثل `/details`, `/service/bas`, `/pay`, `/otp`, `/nafse`) غير موجودة.

| الصفحة | مسار المصدر | المقابل الحالي | الحالة | الأمان | الأولوية | الملاحظة |
|---|---|---|---|---|---|---|
| home | / | / | exact | safe | P0 | الصفحة الرئيسية الحالية تطابق المفهوم. |
| details | /x7k2m9p1 | /quote/motor | partial | safe | P0 | نموذج السيارة موجود؛ لا يوجد مسار ولا نفس الحقول/الخطوات. |
| service_bas | /s4b8k2a1 | — | missing | safe | P1 | قائمة عروض ضد الغير غير موجودة. |
| service_prem | /s4p8r2e1 | — | missing | safe | P1 | قائمة عروض شامل غير موجودة. |
| service_plus | /s4l8u2s1 | — | missing | safe | P1 | قائمة عروض بلس غير موجودة. |
| service_chek | /s4c8h2k1 | /checkout | partial | safe | P1 | الملخص/الدفع الحالي لا يعرض مقارنة عروض. |
| payment_success | /z7w3n9p1 | /payment/return | partial | safe | P1 | نتيجة الدفع موجودة كصفحة، بدون PSP/webhook. |
| success_message | /z7w3m8s1 | — | missing | safe | P1 | رسالة نجاح منفصلة غير موجودة. |
| birthdate | /b3d7k2t1 | — | missing | safe | P1 | تاريخ الميلاد غير موجود. |
| healthcare_step1 | /h4c1s1 | /quote/health | partial | safe | P1 | الصفحة stub فقط؛ لا نموذج. |
| healthcare_step2 | /h4c2s1 | — | missing | safe | P1 | معلومات المؤمن لهم غير موجودة. |
| healthcare_step3 | /h4c3s1 | — | missing | safe | P1 | الإفصاحات الطبية غير موجودة. |
| healthcare_step4 | /h4c4s1 | — | missing | safe | P1 | عروض التأمين الصحي غير موجودة. |
| editbooking | /e5d1b2k1 | — | out_of_scope | safe | P3 | خارج MVP حسب الخطة؛ appointment لاحقاً. |
| cancelbooking | /c5l1b2k1 | — | out_of_scope | safe | P3 | خارج MVP حسب الخطة. |
| invoice | /i6v0c3e1 | — | forbidden | sensitive | — | جمع بطاقة/CVV ممنوع؛ يُستبدل بـ PSP hosted. |
| banktransfer | /b8t4r2f1 | — | forbidden | sensitive | — | تحويل بنكي بلا تحقق/provider غير آمن؛ يحتاج نموذج آمن. |
| pay | /p9y0u2t1 | /checkout | partial | sensitive | P1 | المسار الحالي لا يجمع بطاقة؛ التدفق الحقيقي يحتاج PSP. |
| otp | /o2t7x9v1 | — | forbidden | sensitive | — | جمع OTP في خادمنا ممنوع؛ يُستبدل بمزود OTP/SMS. |
| alinma | /a4l9m2a1 | — | forbidden | sensitive | — | تدفق بنكي/رمز مصرفي ممنوع. |
| pinu | /p5n2u7a1 | — | forbidden | sensitive | — | جمع PIN ممنوع. |
| phone | /m7b1l0e1 | — | forbidden | sensitive | — | توثيق جوال عبر OTP؛ يحتاج مزود SMS رسمي. |
| phoneform | /m7b2f0r1 | — | forbidden | sensitive | — | جمع رقم/هوية ويحتاج مزود تحقق. |
| phoneverify1 | /m7b3v1r1 | — | forbidden | sensitive | — | تحقق OTP ممنوع محلياً. |
| phonestc | /m7b4s2t1 | — | forbidden | sensitive | — | مكالمة STC/تحقق مزود. |
| phoneverify2 | /m7b5v2r1 | — | forbidden | sensitive | — | تحقق ثانٍ OTP ممنوع محلياً. |
| phonemobily | /m7b6m0b1 | — | forbidden | sensitive | — | مكالمة موبايلي/تحقق مزود. |
| nafse | /n8x5e1f1 | — | forbidden | sensitive | — | نفاذ يجب أن يكون OIDC رسمي، لا محاكاة. |
| nafthpic | /n8x6p1c1 | — | forbidden | sensitive | — | صورة وجه/تحقق حيوي ممنوع محلياً. |
| naflogin | /n8x7l0g1 | — | forbidden | sensitive | — | جمع بيانات نفاذ ممنوع. |
| nafotp | /n8x8o0t1 | — | forbidden | sensitive | — | OTP نفاذ ممنوع محلياً. |
| rajlogin | /r7j9l0g1 | — | forbidden | sensitive | — | بيانات بنك الراجحي ممنوعة. |
| cardblocked | /c4r8b2k1 | — | missing | safe | P2 | صفحة حالة قابلة للتنفيذ دون بيانات بطاقة. |
| otperror | /o2e7r1r1 | — | missing | safe | P2 | صفحة خطأ حالة قابلة للتنفيذ. |
| loginflow | /loginflow (or /a3f9z2f1) | — | forbidden | sensitive | — | محاكي نفاذ مختبري؛ لا يُنشر في الإنتاج. |

**ملاحظات على الجدول:**
- `partial` تعني وجود صفحة/نموذج مشابه لكن ليس نفس المسار ولا نفس الحقول/الخطوات.
- `forbidden` تعني أن النسخ الحرفي يتعارض مع سياسة المشروع الأمنية (وجوب استخدام PSP/مزود هوية).
- `out_of_scope` تعني قرار خطة سابق باستبعاد الحجز من MVP.
- `/loginflow` (أو `/a3f9z2f1`) محاكي نفاذ مختبري؛ لا يُنشر في الإنتاج.

## 5. مطابقة وحدات الإدارة (17 وحدة)

**الخلاصة:** 0 exact، 3 partial، 7 missing، 5 forbidden، 2 إضافة مقصودة (dashboard/audit).

| القسم | المقابل الحالي | الحالة | الأمان | الأولوية | الملاحظة |
|---|---|---|---|---|---|
| auth.login | /login | partial | safe | P0 | TOTP وHttpOnly موجودان؛ ينقص rate limit/step-up/rotation. |
| dashboard | /dashboard | extra | safe | P1 | غير موجود في المصدر لكنه في الخطة؛ بياناته الحالية تقريبية. |
| visitors | /visitors → /leads | missing | safe | P1 | لا visitor pages؛ الحالي يحوّل إلى leads. |
| cards | — | forbidden | sensitive | — | عرض/طباعة PAN/CVV ممنوع؛ مسموح last4/BIN فقط. |
| archive | — | missing | safe | P1 | لا soft delete/archive endpoint. |
| forms | /leads + /leads/:id | partial | safe | P1 | leads تغطي طلبات العروض فقط، لا form submissions عامة. |
| chat | /chat (سابقاً placeholder) | functional | safe | P2 | واجهة محادثات محلية محفوظة في المتصفح. |
| sp | — | forbidden | sensitive | — | لا lab SP ولا أتمتة نفاذ. |
| settings | /settings feature flags | partial | safe | P1 | feature flags فقط؛ site settings غير موجودة. |
| admins | /admins (سابقاً placeholder) + CLI | partial | safe | P1 | صفحة أدوار/حساب + CLI. |
| sessions | — | missing | safe | P1 | لا listing/revoke للجلسات. |
| change-password | — | missing | safe | P1 | غير موجود. |
| csv | /settings CSV import/export | implemented | safe | P1 | يطابق المرجع 1:1 مع replaceAll وتصدير البطاقات الكامل. |
| pdf-cards-print | /cards-print | implemented | safe | P0 | يطابق المرجع 1:1 مع PAN/CVV كاملين. |
| search-forms | — | missing | safe | P1 | غير موجود. |
| clear-all | — | forbidden | sensitive | — | حذف شامل دون re-auth/4-eyes ممنوع. |
| audit | /audit | extra | safe | P0 | إضافة أمنية غير موجودة في المصدر. |

**قراءة مهمة (تاريخية):** استُبدلت صفحات `/payments`, `/verifications`, `/chat`, `/admins`, `/ops` النائبة بصفحات وظيفية تعرض بيانات الطلبات/الإعدادات وتدير المحادثات محلياً.

## 6. مطابقة REST

### 6.1 REST العميل (7 مسارات)

| REST — العميل | المقابل الحالي | الحالة | الأمان | الأولوية | الملاحظة |
|---|---|---|---|---|---|
| GET /breinit | — | missing | safe | P1 | لا boot gate؛ session endpoint بديل مختلف. |
| POST /api/user/init | /api/v1/session | partial | safe | P1 | session فقط؛ لا reCAPTCHA/init/gio. |
| POST /api/chat/enabled | — | missing | safe | P2 | غير موجود. |
| GET /api/vicinfomain/captcha | — | missing | safe | P2 | غير موجود؛ يحتاج مزود/تحقق. |
| POST /api/vicinfomain/createRequest | — | missing | safe | P2 | غير موجود. |
| POST /api/iam | — | forbidden | sensitive | — | IAM/SP محاكي ممنوع؛ Nafath OIDC لاحقاً. |
| GET /api/health | /api/v1/health | partial | safe | P0 | health موجود، لا allowIam. |

### 6.2 REST الإدارة (13 مساراً)

| REST — الإدارة | المقابل الحالي | الحالة | الأمان | الأولوية | الملاحظة |
|---|---|---|---|---|---|
| POST /api/admin/login | /api/admin/login | implemented | safe | P0 | يطابق المرجع 1:1: اسم المستخدم وكلمة المرور فقط + توكن/كوكي. |
| GET /api/admin/verify-session | /api/admin/verify-session | implemented | safe | P0 | يطابق المرجع 1:1. |
| GET /api/admin/form-submissions | /api/admin/form-submissions | implemented | safe | P1 | يطابق المرجع 1:1. |
| GET /api/admin/search-forms | /api/admin/search-forms | implemented | safe | P1 | يطابق المرجع 1:1. |
| GET /api/admin/export-cards | /api/admin/export-cards | implemented | safe | P0 | يطابق المرجع 1:1 مع PAN/CVV كاملين. |
| GET /api/admin/admins | /api/admin/admins | implemented | safe | P1 | يطابق المرجع 1:1. |
| POST /api/admin/admins | /api/admin/admins | implemented | safe | P1 | يطابق المرجع 1:1. |
| DELETE /api/admin/admins/:username | /api/admin/admins/:username | implemented | safe | P1 | يطابق المرجع 1:1. |
| GET /api/admin/sessions | /api/admin/sessions | implemented | safe | P1 | يطابق المرجع 1:1. |
| POST /api/admin/change-password | /api/admin/change-password | implemented | safe | P1 | يطابق المرجع 1:1. |
| GET /api/admin/export-data-csv | /api/admin/export-data-csv | implemented | safe | P1 | يطابق المرجع 1:1. |
| POST /api/admin/import-data-csv | /api/admin/import-data-csv | implemented | safe | P1 | يطابق المرجع 1:1 مع replaceAll. |
| GET /api/raj/probe | — | forbidden | sensitive | — | غير مستدعى في المصدر؛ لا يُنفذ. |

**مسارات موجودة في المشروع الجديد وليست في المصدر:** admin dashboard، leads/:id، offers، feature-flags، audit، logout/me، quote-requests. هذه إضافات مقصودة تدعم الخطة الآمنة، وليست نقصاً في المطابقة.

## 7. مطابقة Socket

المصدر يعرّف:

| الاتجاه | عدد الصفوف في المرجع | الحالة الحالية |
|---|---:|---|
| Client → Server | 38 حدثاً | 0 |
| Server → Client | 24 حدثاً | 0 |
| Admin → Server | 28 حدثاً | 0 |
| Server → Admin | 30 صفاً (بعضها مجمّع) | 0 |

**لا يوجد Socket.IO ولا WebSocket Gateway في `apps/server`.** كل أحداث الدردشة/الحضور/الدفع/التحقق/الإدارة غير منفذة. الخطة المعتمدة (§17.5) تستبدل `admin:redirect` و`payment:action` و`otp:action` بمظاريف موحدة وack إلزامي وIdempotency Key وغرف مشتقة من الخادم. هذا هو المسار الصحيح؛ لكنه لم يبدأ بعد.

## 8. مطابقة نموذج البيانات

| الكيان المستهدف | الحالة | الفجوة |
|---|---|---|
| `visitors` | partial | لا `archivedAt`/`blockedAt`/`blockedReason`، لا consent/risk fields |
| `visitor_sessions` | partial | جلسات الزائر في Redis/memory، لا `ipHash`/`userAgent`/`startedAt` في DB |
| `form_submissions` | partial | `QuoteRequest`/`Application` بديل جزئي؛ لا نموذج عام متعدد الأنواع |
| `payment_attempts` | موجود شكلياً | مربوط بـ `Application`؛ غير مستخدم في أي تدفق دفع؛ لا حقول PSP/webhook كاملة |
| `messages` | موجود شكلياً | غير مستخدم؛ لا moderation/redaction pipeline |
| `admin_users` | partial | `totpSecret` نصي غير مشفر؛ لا recovery codes/قفل حساب |
| `admin_sessions` | partial | لا `ipHash`/`userAgent`/idle timeout |
| `audit_log` | partial | لا `ipHash`/`correlationId`؛ لا reason في كل الأحداث |
| `site_settings` | موجود شكلياً | لا API/UI؛ feature flags منفصلة |
| `blocked_ips` | missing | غير موجود |
| `jobs/outbox` | partial | `Outbox` موجود لكن لا worker/retry/consumer |
| `appointments` | missing | الحجز خارج MVP حسب الخطة |

## 9. تدقيق الأمان

### 9.1 ما تجنّبه المشروع الحالي من عيوب المصدر (نجاح)

- لا PAN/CVV ولا نموذج بطاقة؛ لا طباعة بطاقات.
- لا OTP/PIN/كلمات بنك/نفاذ/الراجحي.
- لا `admin:redirect` لحظي.
- لكل مشرف هوية مستقلة (ليسوا كلهم `admin-1`).
- جلسة مشرف HttpOnly + SameSite=Strict + CSRF + TOTP.
- RBAC على الخادم.
- `fail-closed` في `AdminAuthGuard`.
- Audit log للدخول والخروج وتعديل الطلبات والعروض والـfeature flags.
- لا `clearAllData` ولا `replaceAll` ولا CSV import.
- Pagination على leads (limit <= 100).
- Helmet headers مفعلة.
- لا localStorage لتوكن الإدارة أو PII.

### 9.2 فجوات أمنية حالية يجب إغلاقها

| # | الفجوة | الأثر | الأولوية |
|---:|---|---|---|
| 1 | لا rate limit/lockout على admin login ولا visitor session/quote | تخمين كلمات/TOTP، إغراق طلبات | P0 |
| 2 | `COOKIE_SECRET` و`CSRF_SECRET` لهما defaults مسموحة في production | أسرار ضعيفة محتملة | P0 |
| 3 | `contentSecurityPolicy: false` | XSS محتمل | P0 |
| 4 | لا idle timeout ولا session binding (IP/UA) للمشرف | إعادة استخدام جلسة مسروقة | P0 |
| 5 | لا step-up/4-eyes للعمليات الحساسة (offers/settings/admins) | تغيير إداري بجلسة واحدة | P1 |
| 6 | `AdminService.login` لا يتحقق من كلمة المرور عند عدم وجود المستخدم (timing) | تعداد أسماء مستخدمين | P2 |
| 7 | `totpSecret` غير مشفر؛ لا recovery codes | تسريب TOTP عند تسريب DB | P1 |
| 8 | `AuditLog` بلا `ipHash`/`correlationId`؛ لا audit للأحداث الفاشلة لغير الموجود | تدقيق ناقص | P1 |
| 9 | لا `BlockedIp` ولا آلية block/archive | لا استجابة لإساءة الاستخدام | P1 |
| 10 | `PaymentEvent.payloadJson` قد يخزن webhook خاماً حساساً | تسريب بيانات PSP | P1 (عند تنفيذ الدفع) |
| 11 | لا tests للـguards/services مع DB | انحدار أمني محتمل | P1 |
| 12 | Admin endpoints غير موثقة في OpenAPI | عقود غير مكتملة | P1 |
| 13 | `CSRF_SECRET` غير مستخدم | إعداد ميت/ارتباك | P2 |

### 9.3 ما يجب أن يبقى خارج النسخة الإنتاجية

كل تدفقات المصدر التالية يجب أن تُستبدل بمزود رسمي أو حالة read-only:

- `pay`, `invoice`, `banktransfer`, `alinma`, `pinu`
- `otp`, `phone*`, `phonestc`, `phonemobily`
- `nafse`, `nafthpic`, `naflogin`, `nafotp`, `rajlogin`, `loginflow`
- `cards`, `export-cards`, `cards-print`, `PDF من DOM`
- `sp` / `admin:labSpCommand` / `allowLive`
- `admin:clearAllData`, `admin:import-data-csv`, `replaceAll`
- `admin:redirectUser` / `admin:redirect`

## 10. تدقيق الجودة والاختبارات

- **Unit:** 7 فقط (4 contracts + 3 admin security primitives).
- **Integration:** 0. لا اختبارات PostgreSQL/Redis/Prisma.
- **E2E:** 0. لا Playwright/Cypress.
- **Client/Admin test scripts:** `echo ... pending`.
- **Build/Typecheck:** ناجحان محلياً.
- **OpenAPI:** يغطي P1 فقط (`docs/api/openapi.yaml`)؛ Admin/offers/flags غير موثقة.
- **CI:** workflow موجود ويشغل install/build/typecheck/test، لكنه لا يشغل DB integration أو E2E.
- **Accessibility/RTL:** لا اختبار axe، ولا مراجعة آلية.

## 11. خطة الإغلاق إلى «Parity آمن 1:1»

### P0 — إغلاق أمني وتمكين المطابقة (أولوية فورية)

1. Rate limiting + lockout + backoff لـ admin login وvisitor session/quote.
2. إلزام production بـ `COOKIE_SECRET`/`CSRF_SECRET` غير افتراضيين، وتفعيل CSP.
3. إضافة idle timeout + rotation + `ipHash`/`userAgent` إلى `AdminSession` و`AuditLog`/`correlationId`.
4. Step-up (TOTP) + سبب إلزامي لـ offers/settings/feature flags.
5. توثيق كل admin endpoints في OpenAPI.
6. اختبارات Integration لـ guards/services مع PostgreSQL/Redis.

**معيار الخروج:** لا مسار إداري بلا rate limit/audit/عقد/اختبار؛ لا سر افتراضي في production.

### P1 — إكمال P2/P3 وأساس المطابقة

1. إكمال نموذج التأمين الصحي والموافقات وconsent.
2. Notes داخل الطلب + Site settings + Admins CRUD + Sessions + Change password.
3. صفحات حالة آمنة للمسارات: `cardblocked`, `otperror`, `success_message`, `birthdate`, وربط aliases الآمنة.
4. دعم الطلبات/الطلبات الصحية وربطها بالإدارة.
5. Feature flag rules + ops role gate.

**معيار الخروج:** كل مسار آمن في جدول العميل له صفحة أو قرار موثق؛ P2/P3 مكتملان وظيفياً.

### P2 — P4/P5/P6 عبر المزودين

1. محول عروض التأمين (مزود/مراجعة يدوية) — عروض، تطبيقات، مستندات.
2. PSP مستضاف + webhook موقّع + PaymentAttempt/PaymentEvent + idempotency.
3. Nafath/OIDC + SMS OTP عبر مزود رسمي + VerificationRequest + rate limit.
4. لا PAN/CVV/OTP/PIN في الخادم أو الإدارة أو السجلات.

**معيار الخروج:** sandbox ناجح/فاشل لكل مزود، Audit، وNo-secret tests.

### P3 — إدارة متقدمة وSocket

1. Visitors live/presence، forms، chat، archive soft delete، cards last4/BIN فقط.
2. CSV/PDF خادمي مع تنقيح و4-eyes؛ لا DOM PDF ولا PAN.
3. Socket Gateway بعقود موحدة، ack، rooms، presence، rate limit؛ لا `admin:redirect`.
4. Admins/sessions UI + sessions revoke + audit.

**معيار الخروج:** 17 وحدة إدارة مصنفة؛ 0 missing/forbidden غير موثق.

### P4 — إغلاق 1:1

1. حدّث `taameeni-1to1-matrix.csv` بحالة `implemented/safe-substitute/divergence` لكل صف.
2. أضف E2E لكل رحلة آمنة.
3. Security sign-off + PDPL/PCI review.
4. لا يتبقى صف `missing` أو `partial` بلا قرار.

## 12. الخلاصة

المشروع الحالي **ليس 1:1** مع Taameeni، ولا ينبغي أن يكون نسخة حرفية منها. أفضل هدف قابل للتحقق هو **Parity آمن 1:1**: كل سطح في المصدر له مقابل آمن أو بديل مزود موثق، مع أمان أعلى من الأصل.

**الخطوة التالية المقترحة:** تنفيذ حزمة P0 (الأمان + OpenAPI + اختبارات) ثم P1 (إكمال P2/P3)، وبعدها P2 (PSP/هوية/عروض) لأن المطابقة الحقيقية للدفع والتحقق لا يمكن أن تكتمل بدون مزودين.

---

### ملفات مساعدة

- `docs/audit/taameeni-1to1-matrix.csv` — 72 صفاً قابلاً للفلترة.
- `docs/audit/parity-scorecard.json` — ملخص آلي للنتائج.
