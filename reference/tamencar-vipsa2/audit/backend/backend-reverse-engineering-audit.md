# تحليل Reverse Engineering وفحص معمارية النظام الخلفي (Backend)

**النطاق:** `https://doctamworkerme.mysemitgo.workers.dev` — وواجهة `/breinit` والمسارات المرتبطة بها
**تاريخ الفحص:** 2026-12-29
**نوع الفحص:** فحص آمن غير تدميري فقط (GET/HEAD/OPTIONS + اعتراض المتصفح محلياً). **لم يتم إرسال أي طلب POST/PUT/PATCH/DELETE إلى الخدمة الحية**، ولم تُجرَ أي محاولة لتجاوز الحظر الجغرافي أو المصادقة أو الوصول إلى أسرار.
**أدلة الفحص الخام:** `insurance_TAMENI/reference/tamencar-vipsa2/audit/backend/`
**فهرس الأدلة:** `insurance_TAMENI/reference/tamencar-vipsa2/audit/backend/evidence_index.json`
**جرد المسارات:** `insurance_TAMENI/reference/tamencar-vipsa2/audit/backend/endpoints_inventory.json`

---

## 1. ملخص النظام الخلفي

النظام الخلفي هو **خدمة HTTP خلف Cloudflare Workers** على نطاق فرعي من `workers.dev` (`doctamworkerme.mysemitgo.workers.dev`). ما يمكن إثباته مباشرة من الخارج:

- الاستضافة عبر **Cloudflare** وطبقة Worker: `Server: cloudflare`، `CF-RAY`، DNS على عناوين Cloudflare، شهادة TLS لنطاق `*.mysemitgo.workers.dev`، و`/cdn-cgi/trace` يعمل ويعيد `colo=SIN` و`loc=SG`.
- طبقة **CORS عالمية** تتعامل مع `OPTIONS` قبل التوجيه: تعكس `Origin` المسموح، تعيد `204`، وتسمح بأساليب عامة وترويسات متعددة، وتعيد `403 {"error":"cors_not_allowed","message":"Origin not in CORS_ALLOWED_ORIGINS"}` عند أصل غير مسموح أو غياب `Origin` في طلب preflight.
- طبقة **حظر جغرافي (Geo restriction)** قبل التوجيه: كل طلب غير `OPTIONS` من بيئة الفحص (سنغافورة) — بما في ذلك `/` و`/breinit` و`/api/health` ومسار غير موجود — يعيد:
  `403` مع `{"error":"geo_not_allowed","message":"This service is only available from allowed regions.","country":"SG"}`.
  هذا يمنع من بيئة الفحص رؤية استجابات الـ handlers الناجحة أو التحقق من وجود مسار بعينه عبر 404/405.
- حزمة العميل الحالية (المرجع `tamencar-vipsa2`) تستدعي فعلياً **`GET /breinit`** عند تحميل الصفحة؛ عند فشلها (403 هنا) تعيد المحاولة **4 مرات** خلال ~3.6 ثانية. بعد نجاح `/breinit` (تمت محاكاته محلياً في المتصفح فقط) تستدعي **`POST /api/user/init`** بجسم JSON يحتوي `browserInfo` و`uuid` وترويسة `X-Recaptcha-Token`.
- عقد العميل العام (من نسخة سابقة مفككة من حزمة الموقع `reference/decompiled/client.pretty.js`) يوضح مسارات إضافية: `/api/health`، `/api/chat/enabled`، `/api/vicinfomain/captcha`، `/api/vicinfomain/createRequest`، `/api/iam`، وSocket.IO على `/socket.io/`. هذه العقود **متوسطة الثقة** لأنها من حزمة سابقة وليست استجابات حية من الخادم الحالي.
- لا توجد أدلة مباشرة على D1 أو KV أو R2 أو Durable Objects أو محرك قاعدة بيانات محدد أو إطار عمل خلفي محدد أو أسماء ملفات/مجلدات داخلية. هذه العناصر مصنفة صراحة «غير قابلة للتحقق» أدناه.

**حدود مهمة:** الفحص جرى من بلد غير مسموح (`SG`) حسب استجابة Cloudflare؛ لذلك لا يمكن الجزم ببنية الـ handlers الداخلية أو قواعد البيانات أو التخزين. ما ورد أدناه يفصل بوضوح بين **حقيقة مباشرة** و**استنتاج مرجح** و**غير قابل للتحقق**.

---

## 2. التقنيات والبنية التشغيلية المكتشفة

### 2.1 طبقة الحافة (Cloudflare) — مؤكد بدليل مباشر

| العنصر | الدليل |
|---|---|
| Cloudflare edge + Workers subdomain | `Server: cloudflare` و`CF-RAY: a71b8bc49964f75b-SIN` في كل الاستجابات؛ النطاق `*.workers.dev` |
| DNS | `A 104.21.83.33`, `A 172.67.211.34` (IPv4)، وعناوين IPv6 من نطاق Cloudflare |
| TLS | شهادة `CN=mysemitgo.workers.dev`، SAN `DNS:*.mysemitgo.workers.dev, DNS:mysemitgo.workers.dev`، مُصدر Let's Encrypt YE2، TLSv1.3 |
| `/cdn-cgi/trace` | `200 text/plain` (321 بايت): `h=doctamworkerme.mysemitgo.workers.dev`, `colo=SIN`, `loc=SG`, `tls=TLSv1.3`, `http=http/1.1`, `sni=plaintext`, `warp/gateway/rbi=off` (تم إخفاء IP/UA الخاصين ببيئة الاختبار في الملف المؤرشف) |
| Cloudflare telemetry | ترويسات `Report-To` و`Nel` الخاصة بـ Cloudflare NEL |

### 2.2 Runtime والتقنية — ما ثبت وما لم يثبت

- **مؤكد:** الخدمة تعمل خلف Cloudflare وتستجيب عبر Worker/edge script؛ الاستجابات JSON مخصصة وليست صفحة Cloudflare عامة، ورسائل الخطأ تكشف منطق تطبيق مخصص (CORS/geo).
- **مرجح:** الـ Worker مكتوب بـ JavaScript/TypeScript على Cloudflare Workers runtime (مؤشرات `workers.dev`، `CF-RAY`، ورسائل `CORS_ALLOWED_ORIGINS` التي تبدو متغير بيئة/إعداد Worker). لا دليل على إطار routing معين مثل Hono/Itty Router.
- **مرجح:** وجود خدمة/بوابة IAM خارجية منفصلة يستدعيها Worker عبر `IAM_UPSTREAM_BASE` (رسالة تشخيصية في العميل القديم تذكر Railway origin: «IAM gateway unavailable (502). Railway origin may be down — check server deploy and IAM_UPSTREAM_BASE»). هذه رسالة من كود العميل العام، وليست استجابة خادم حالية.
- **غير قابل للتحقق:** اسم ملف الدخول (Entry Point)، `wrangler.toml`، اسم الـ Worker، الحساب، طريقة النشر (Wrangler/CI/Dashboard)، Bindings، أو بنية المجلدات الداخلية.

---

## 3. قائمة Endpoints وHTTP Methods

> **تنبيه:** أسلوب `OPTIONS` يعيد `204` عالمياً لكل المسارات المفحوصة (بما فيها مسار غير موجود و`/socket.io/`) مع `Access-Control-Allow-Methods: GET, POST, PUT, PATCH, DELETE, OPTIONS, HEAD`. هذه قائمة عامة من طبقة CORS **وليست دليلاً على أن كل مسار يدعم كل هذه الأساليب**. كما أن الحظر الجغرافي يسبق التوجيه من بيئة الفحص، لذلك أساليب المسارات غير الـ GET لم تُختبر حياً حفاظاً على قيد «عدم تنفيذ عمليات إنشاء/تعديل».

| # | Method | Path | مصدر إثبات Method | الغرض المعلن/المستنتج | حالة الفحص الحي |
|---:|---|---|---|---|---|
| 1 | `GET` | `/breinit` | حزمة العميل الحالية (طلب حي مرصود) + decompile سابق | تهيئة/بوابة bootstrap قبل `/api/user/init` | `403 geo_not_allowed` من SG؛ 4 محاولات GET |
| 2 | `POST` | `/api/user/init` | حزمة العميل الحالية (التقاط الطلب محلياً) + decompile سابق | تهيئة هوية الزائر/الجلسة، `userInfo`، حالة المحادثة، قائمة بادئات البطاقات المحظورة | لم يُرسل للخادم (اعتُرض وأُجهض محلياً)؛ `OPTIONS 204` |
| 3 | `GET` | `/api/health` | decompile سابق | فحص صحة/حالة البوابة و`allowIam` | `403 geo_not_allowed` |
| 4 | `POST` | `/api/chat/enabled` | decompile سابق | قراءة علم تفعيل المحادثة | لم يُرسل (POST)؛ `OPTIONS 204` |
| 5 | `GET` | `/api/vicinfomain/captcha` | decompile سابق | إنشاء/جلب جلسة CAPTCHA وصورة للتحقق من بيانات المركبة | لم يُرسل (GET يُنشئ جلسة خادم)؛ `OPTIONS 204` |
| 6 | `POST` | `/api/vicinfomain/createRequest` | decompile سابق | طلب بيانات مركبة عبر `sequenceNumber` + CAPTCHA | لم يُرسل (POST)؛ `OPTIONS 204` |
| 7 | `POST` | `/api/iam` | decompile سابق | بوابة إجراءات Nafath/IAM: تسجيل دخول، OTP، PIN، وجه، طلبات SP | لم يُرسل (POST)؛ `OPTIONS 204` |
| 8 | `GET/POST` (Socket.IO) | `/socket.io/` | decompile سابق + مسار Socket.IO الافتراضي | قناة realtime للمحادثة والأحداث والتحقق | لم يتم handshake؛ `OPTIONS 204` |
| — | `GET` | `/cdn-cgi/trace` | endpoint قياسي من Cloudflare وليس من تطبيق الـ Backend | معلومات اتصال عامة | `200 text/plain` (321 بايت) |

**المسارات غير المكتشفة:** لم يُعثر على أي مسار Admin REST في حزمة العميل العامة المفحوصة. CORS يسمح بترويسة `Authorization` لكن لم يُرصد استخدامها في طلبات العميل الرئيسية. البحث العام على الويب عن النطاق أعاد 0 نتائج، وهذا لا يثبت عدم وجود توثيق غير مفهرس.

---

## 4. جداول Request / Response Schemas

> الرموز: **[حي-حالي]** = مثبت من حزمة العميل الحالية أو استجابة حية؛ **[عقد-سابق]** = مستخرج من `reference/decompiled/client.pretty.js` (حزمة سابقة عامة) ويمثل عقد العميل المتوقع لا استجابة الخادم الحالية؛ **[استنتاج]** = استنتاج من رسائل الخطأ/الترويسات.

### 4.1 `GET /breinit`

| العنصر | القيمة |
|---|---|
| Request | لا body، لا query. العميل يرسل `credentials: "include"`؛ الطلب الحي حمل `origin: https://tamencar-vipsa2.web.app` و`accept: */*`. |
| Headers إضافية | لا توجد ترويسات مخصصة في الطلب الحي. |
| Success expected [عقد-سابق] | استجابة 2xx؛ إن كانت JSON تقبل `true` أو `{"ok":true}`؛ وإن تعذر parse لـ 2xx يعتبرها العميل نجاحاً. |
| Error / retry | يعيد المحاولة 4 مرات (0/400/900/1500ms في decompile؛ القياس الحالي: 4 محاولات عند ~310, 940, 1875, 3579ms)؛ يعيد المحاولة على 429؛ بعد الفشل يرمي `breinit_failed`. |
| Live status | `403` + `{"error":"geo_not_allowed","message":"This service is only available from allowed regions.","country":"SG"}` (جميع الطلبات). |

### 4.2 `POST /api/user/init`

**Request [حي-حالي + عقد-سابق]:**

| الحقل | النوع | إلزامي في العميل | الوصف |
|---|---|---|---|
| `uuid` | `string` (UUID v4) | نعم | من `crypto.randomUUID()` أو fallback |
| `browserInfo` | `object` | نعم | كائن معلومات المتصفح المرسل من العميل |
| `browserInfo.browser` | `string` | نعم | `Firefox` / `Chrome` / `Safari` / `Edge` / `Opera` / `Unknown` |
| `browserInfo.browserVersion` | `string` | نعم | نسخة المتصفح |
| `browserInfo.os` | `string` | نعم | نظام التشغيل |
| `browserInfo.device` | `string` | نعم | `Desktop` / `Mobile` / `Tablet` |
| `browserInfo.userAgent` | `string` | نعم | User-Agent الكامل |
| `browserInfo.language` | `string` | نعم | لغة المتصفح |
| `browserInfo.languages` | `string[]` | نعم | لغات المتصفح |
| `browserInfo.platform` | `string` | نعم | منصة المتصفح |
| `browserInfo.screenWidth` | `number` | نعم | عرض الشاشة |
| `browserInfo.screenHeight` | `number` | نعم | ارتفاع الشاشة |
| `browserInfo.timezone` | `string` | نعم | المنطقة الزمنية IANA |

**Headers [حي-حالي]:** `Content-Type: application/json`، `X-Recaptcha-Token: <token>` (عند تفعيل reCAPTCHA؛ في الالتقاط المحلي تم استخدام token وهمي للاختبار)، و`X-Api-Session-Token` إن وُجد token مخزن في `sessionStorage["salama_api_session_token"]`.
**Body حقيقي تم التقاطه من الحزمة الحالية (طلب لم يُرسل للخادم):**
`{"browserInfo":{"browser":"Chrome","browserVersion":"131.0.6778.33","os":"Android","device":"Desktop","userAgent":"...","language":"ar-SA","languages":["ar-SA"],"platform":"Linux x86_64","screenWidth":1280,"screenHeight":720,"timezone":"UTC"},"uuid":"<uuid>"}`

**Response Schema المتوقع [عقد-سابق]:**

| الحقل | النوع | ملاحظات |
|---|---|---|
| `userInfo.uuid` | `string` | مطلوب من العميل؛ غيابه يسبب `Server did not return UUID` |
| `userInfo.visitTime` | `string` ISO | يُحفظ في cookie `salama_user_first_visit` |
| `userInfo.ip`, `country`, `countryCode`, `city`, `region` | `string` | تُخزن في cookies `salama_user_*` (ip/country/countryCode/city/region) عند قيمها غير الافتراضية |
| `blockedCardPrefixes` | `string[]` | يُخزن JSON في cookie إن وُجد |
| `isChatEnabled` | `boolean \| number(1) \| string("1")` | يتحول إلى cookie `isChatEnabled` |
| `message` | `string` | يُقرأ مع أخطاء مثل `country_not_allowed` / `geo_not_allowed` |
| `error` | `string` | `recaptcha_required` / `recaptcha_misconfigured` / `country_not_allowed` / `geo_not_allowed` |
| `countryCode` | `string` | في خطأ الحظر الجغرافي |
| Response header | `X-Api-Session-Token` | يُحفظ في `sessionStorage["salama_api_session_token"]` |

**معالجة الأخطاء [عقد-سابق]:** 4 محاولات مع تأخير متزايد 400/800/1200ms بين المحاولات؛ timeout 15000ms؛ عند 403 مع `recaptcha_required`/`recaptcha_misconfigured` يُمسح session token ويعاد المحاولة؛ عند 403 مع `country_not_allowed`/`geo_not_allowed` يعيد العميل `userInfo` fallback ويطلق حدث `user:blocked`؛ أخطاء الشبكة/`Failed to fetch`/`NetworkError`/`cors` ترمي `cors_error` وت clearing client UUID.

### 4.3 `GET /api/health`

| العنصر | القيمة |
|---|---|
| Request [عقد-سابق] | GET، credentials include عبر Jd wrapper؛ headers اختيارية: `X-Client-Uuid` (من UUID المخزن)، `X-CSRF-Token` (من socket event `csrf:token`)؛ وwrapper يضيف `X-Api-Session-Token` إن وُجد و`X-Recaptcha-Token` عند الحاجة (action `api_init`). |
| Response expected [عقد-سابق] | JSON؛ يقرأ العميل `ok: boolean` و`allowIam: boolean`. واجهة الفحص تعرض: `Gateway offline — npm run gateway` عند `ok===false`؛ `Gateway mock-only (ALLOW_IAM=0)` عند `allowIam===false`؛ وإلا `Live IAM`. |
| Live [حي-حالي] | `403 geo_not_allowed` (GET/HEAD)؛ `OPTIONS 204`؛ لا يمكن رؤية استجابة health من SG. |

### 4.4 `POST /api/chat/enabled`

| العنصر | القيمة |
|---|---|
| Request [عقد-سابق] | POST بلا body؛ `Content-Type: application/json`؛ `fetch` لا يضيف `credentials: "include"` ولا ترويسات auth في الكود المفحوص. |
| Response expected [عقد-سابق] | JSON `{isChatEnabled: boolean | 1 | "1"}`؛ القيمة `true`/`1`/`"1"` = مفعل، غير ذلك = معطل. عمليات fetch غير الناجحة تُتجاهل بصمت. |
| Live [حي-حالي] | `OPTIONS 204` فقط؛ لم يُرسل POST. |

### 4.5 `GET /api/vicinfomain/captcha`

| العنصر | القيمة |
|---|---|
| Request [عقد-سابق] | GET؛ `accept: application/json`؛ `credentials: include`؛ عبر Jd wrapper مع إمكانية `X-Api-Session-Token` و`X-Recaptcha-Token`؛ timeout افتراضي 20s (من fetch). |
| Response expected [عقد-سابق] | JSON: `sessionId: string` (مطلوب)، `captchaUuid: string` (مطلوب)، `imageB64?: string`، `imageDataUrl?: string` (أو يُبنى `data:image/jpeg;base64,<imageB64>`). |
| Errors [عقد-سابق] | `vicinfomain_captcha_http_<status>` عند فشل HTTP أو غياب `sessionId`/`captchaUuid`؛ `vicinfomain_captcha_missing_image` عند غياب الصورة. |
| Live [حي-حالي] | لم يُنفذ GET حفاظاً على عدم إنشاء جلسة captcha على الخادم؛ `OPTIONS 204`. |

### 4.6 `POST /api/vicinfomain/createRequest`

| الحقل/العنصر | النوع | ملاحظات |
|---|---|---|
| `sequenceNumber` | `string` | يُطبع بإزالة whitespace/`-`/`_`؛ مطلوب |
| `jcaptcha` | `string` | إجابة CAPTCHA؛ مطلوب |
| `vicinfomainSessionId` | `string` | من استجابة captcha؛ مطلوب |
| `captchaUuid` | `string` | من استجابة captcha؛ مطلوب |
| Headers | JSON | `accept: application/json`, `content-type: application/json`, `credentials: include`, وwrapper auth/reCAPTCHA |
| Response ناجحة [عقد-سابق] | JSON كائن أو مصفوفة؛ يُؤخذ أول عنصر `request` ويُستخرج: `vehicleMaker`, `vehicleModel`, `modelYear`, `vin`, `customId`, `makerLogo` (string أو كائن يُستخرج منه مسار/رابط), `plateInfo` (كائن أو null). النجاح يتطلب واحداً على الأقل من `vehicleMaker`/`vehicleModel`/`vin`. |
| استجابة خطأ معروفة [عقد-سابق] | `message === "invalid.recaptcha"` → حالة `invalid_captcha`; `message === "vehicle.info.does.not.exist"` → `vehicle_not_found`; غير ذلك `failed` مع `errorCode` = `http_<status>` أو `unknown`. |
| Live [حي-حالي] | لم يُرسل POST؛ `OPTIONS 204`. |

### 4.7 `POST /api/iam`

| العنصر | القيمة |
|---|---|
| Request headers [عقد-سابق] | `Content-Type: application/json`، `X-Lab-Session-Id` (UUID في `sessionStorage["nafath-lab-session-id"]`)، `X-Client-Uuid` إن وُجد، `X-CSRF-Token` إن وُجد؛ عبر Jd wrapper مع reCAPTCHA action `iam_request` و`X-Api-Session-Token`. |
| Request body [عقد-سابق] | `{envelope: {Action, Parameters}, allowLive: boolean (default true), labSessionId: string, uuid: string|null, csrfToken: string|null}` |
| Actions المدعومة في العميل [عقد-سابق] | `SubmitLogin` (username, password, appVersion, teamId, deviceInfo)، `SubmitOtp` (token, transId, id, byPassStep:null, otp:number)، `SubmitPinActivation` (token, transId, id, pin, pushNotifToken)، `SubmitFaceActivation` (token, transId, id, face|byPassStep)، `GetSpRequests` (token, id, appVersion, teamId, deviceInfo)، `AcceptSpRequest` (token, transId, id, step, deviceInfo, value). |
| Response [عقد-سابق] | JSON؛ الحقول المستخدمة في التحليل: `data`, `Code`, `result`, `Message`, `requestInfo`, `spRequests`, `token`, `transId`, `id`. يخزن العميل token/transId/id في `sessionStorage/localStorage["nafath-iam-session-v1"]`. |
| Error handling [عقد-سابق] | إن كانت الاستجابة HTML أو 502/503/504: رسالة `IAM gateway unavailable (502). Railway origin may be down — check server deploy and IAM_UPSTREAM_BASE.` أو `IAM gateway error (HTTP ...)`؛ إن كانت `!ok` وبلا `data` يرمي `error`/`message`/`HTTP <status>`. |
| Live [حي-حالي] | لم يُرسل POST؛ `OPTIONS 204`. |

### 4.8 Socket.IO `/socket.io/`

| العنصر | القيمة [عقد-سابق] |
|---|---|
| URL/Path | Base URL + `/` مع path افتراضي `/socket.io`؛ transports `["websocket","polling"]`؛ `withCredentials: true`؛ `timeout: 20000`، reconnection مع تأخير 1000–10000ms ومحاولات غير محدودة. |
| Auth/Query | `query: {recaptchaToken}` عند تفعيل reCAPTCHA؛ headers إضافية `X-Api-Session-Token` و`X-Recaptcha-Token` عند وجودهما؛ `auth: {adminToken}` لواجهة admin من `localStorage["admin_token"]` (لم نرصد استخدامه في العميل الرئيسي). |
| أحداث خادم → عميل | `connect`, `connect_error`, `user:joined`, `user:uuidAssigned`, `csrf:token`, `site:publicSettings`, `user:blocked`, `chat:history`, `chat:message`, `live:update`, `live:updatesHistory` |
| أحداث عميل → خادم | `user:join` `{userId,userName,userType:"client",userInfo}`, `chat:message` `{message,targetUserId?,csrfToken?}`, `booking:update` `{...,uuid,csrfToken}`, `user:getChatHistory`, `user:pageNavigation`, `user:typingStatus`, وأحداث الدفع/OTP/PIN/Alinma/الهاتف/Nafath. |
| Live [حي-حالي] | `OPTIONS /socket.io/` = 204 مع CORS؛ لم يتم فتح handshake. |

---


### 4.9 أكواد HTTP المرصودة والمتوقعة

| الكود | السياق | الدليل/المصدر |
|---:|---|---|
| `200` | `/cdn-cgi/trace` (endpoint منصة Cloudflare، ليس API تطبيق) | استجابة حية `probes/cdn_cgi_trace.json` |
| `204` | `OPTIONS` لأصل مسموح لأي مسار مفحوص (بما فيه مسار غير موجود، `/socket.io/`، `/api/*`) | استجابات live في `probes/*_options*.json` |
| `403` | طلب فعلي (GET/HEAD) من بلد غير مسموح: `{"error":"geo_not_allowed","message":"This service is only available from allowed regions.","country":"SG"}` | `probes/base_get.json`, `breinit_get_origin_ref.json`, `api_health_get.json`, `unknown_route_get.json` |
| `403` | `OPTIONS` بأصل غير مسموح أو بلا `Origin`: `{"error":"cors_not_allowed","message":"Origin not in CORS_ALLOWED_ORIGINS"}` | `probes/breinit_options_alt_origin.json`, `breinit_options_no_origin.json` |
| `2xx` | متوقع لنجاح `/breinit` (`true` أو `{"ok":true}` أو 2xx بلا JSON صالح) | عقد العميل السابق (لم يتحقق حياً من SG) |
| `429` | يعيد العميل محاولة `/breinit` عند استلامه | منطق العميل السابق |
| `403` | متوقع لأخطاء reCAPTCHA/Geo: `recaptcha_required`, `recaptcha_misconfigured`, `country_not_allowed`, `geo_not_allowed` | عقد العميل السابق |
| `400/401/404/405/422/500` | غير متحقق منها لهذه المسارات من بيئة الفحص بسبب الحظر الجغرافي | — |
| `502/503/504` | أخطاء بوابة IAM المتوقعة في العميل (HTML أو استجابة غير JSON) | رسالة `/api/iam` في العميل السابق |

---

## 5. مخطط تدفق الطلبات (Request Flow)

### 5.1 المسار المرصود مباشرة لطلب `GET /breinit` من بيئة الفحص

```text
المتصفح (الموقع المرجعي)
  │ fetch(GET https://doctamworkerme.mysemitgo.workers.dev/breinit)
  │ Origin: https://tamencar-vipsa2.web.app ; credentials: include
  ▼
Cloudflare edge (DNS/TLS/Worker front)
  │ Server: cloudflare ; CF-RAY: ...-SIN
  ▼
طبقة CORS [مؤكدة]
  │ غير OPTIONS: الأصل مسموح → تضيف Access-Control-Allow-Origin/credentials
  ▼
طبقة الحظر الجغرافي [مؤكدة]
  │ بلد الطلب SG غير مسموح → HTTP 403 JSON:
  │ {"error":"geo_not_allowed","message":"This service is only available from allowed regions.","country":"SG"}
  ▼
[لم يُصل الطلب إلى handler /breinit ولا إلى routing بسبب الحظر]
```

### 5.2 تدفق preflight لطلب `OPTIONS`

```text
OPTIONS أي_مسار (حتى مسار غير موجود أو /socket.io/)
  │ Origin مطلوب
  ├─ أصل ضمن CORS_ALLOWED_ORIGINS (مثل https://tamencar-vipsa2.web.app)
  │    → 204 No Content + Access-Control-Allow-Origin/<Origin> + credentials + methods +
  │      Access-Control-Allow-Headers = نفس القائمة المطلوبة في الطلب (echo) + max-age 86400
  └─ أصل غير مسموح أو Origin غائب
       → 403 {"error":"cors_not_allowed","message":"Origin not in CORS_ALLOWED_ORIGINS"}
```

**ملاحظة:** `OPTIONS` لا يخضع للحظر الجغرافي (يعيد 204 لأصل مسموح من SG)، بينما الطلبات الفعلية تخضع له. كما أن `OPTIONS` يسبق routing (204 حتى للمسار غير الموجود).

### 5.3 التدفق المتوقع للطلبات الفعلية بعد اجتياز الحظر الجغرافي (استنتاجي)

```text
Request فعلي (GET/POST...) بعد CORS/Geo
  ▼
طبقة توجيه/معالجة [مرجحة؛ العقد من العميل]
  ├─ GET /breinit ─────────────► 2xx true / {ok:true}
  ├─ POST /api/user/init ──────► تحقق (JSON/reCAPTCHA/Geo/Session) ─► userInfo + X-Api-Session-Token
  ├─ GET /api/health ──────────► JSON {ok, allowIam?...}
  ├─ POST /api/chat/enabled ───► JSON {isChatEnabled}
  ├─ GET /api/vicinfomain/captcha ─► JSON {sessionId, captchaUuid, image...}
  ├─ POST /api/vicinfomain/createRequest ─► JSON {request:{vehicle...}} أو رسالة خطأ
  ├─ POST /api/iam ────────────► [مرجح] استدعاء بوابة IAM خارجية (IAM_UPSTREAM_BASE / Railway) ─► JSON
  └─ /socket.io/ ──────────────► Socket.IO realtime (chat/booking/payment/verification events)
```

**ترتيب الطبقات:** المؤكد أن CORS preflight يعمل قبل routing والحظر الجغرافي؛ وأن الحظر الجغرافي يعمل قبل routing (لأن مساراً غير موجود أعاد نفس 403 geo). أما ترتيب التحقق من reCAPTCHA/الجلسة داخل handler فغير قابل للتحقق عن بعد.

---


### 5.4 العلاقات الوظيفية بين المسارات (مدعومة بعقد العميل)

- **`/breinit` → `/api/user/init`:** العميل ينفذ `/breinit` أولاً (مع 4 محاولات) ولا يرسل `/api/user/init` إلا بعد نجاحه؛ فشل `/breinit` يوقف التهيئة برمز `breinit_failed`.
- **`/api/user/init` → بقية الجلسة:** استجابة init تزود العميل بـ `userInfo` و`isChatEnabled` و`blockedCardPrefixes` وترويسة `X-Api-Session-Token` (إن وُجدت) التي يستخدمها wrapper الطلبات اللاحقة.
- **`/api/chat/enabled`:** استدعاء مستقل لقراءة علم المحادثة (on mount وعند فتح المحادثة)، ولا يعتمد على جسم init في الكود المفحوص.
- **`/api/vicinfomain/captcha` → `/api/vicinfomain/createRequest`:** استجابة captcha توفر `sessionId` و`captchaUuid` المطلوبين في جسم createRequest مع `jcaptcha` و`sequenceNumber`.
- **`/api/iam`:** تسلسل إجراءات (`SubmitLogin` ← `SubmitOtp`/`SubmitPinActivation`/`SubmitFaceActivation` ← `GetSpRequests`/`AcceptSpRequest`) يستخدم `token`/`transId`/`id` المحفوظة في جلسة IAM لدى العميل، ويرسل `X-CSRF-Token` عند توفره.
- **Socket.IO `/socket.io/`:** مصدر حدث `csrf:token` وبعض أحداث التحديث/المحادثة؛ التوكن يُستخدم لاحقاً في ترويسات HTTP (`/api/iam`، `/api/health`) وبعض رسائل socket.

---

## 6. شجرة Backend الموثقة

**وسيلة التصنيف:**
- **[مؤكد]** دليل مباشر من استجابة حية أو سلوك متصفح حالي أو ثابت في الحزمة الحالية.
- **[مرجح]** مؤشر تقني قوي (عقد عميل سابق/رسالة خطأ/ترويسات) دون تحقق حي كامل.
- **[غير قابل للتحقق]** لا يمكن إثباته من API/الحزمة العامة؛ يتطلب Source Code أو صلاحيات نشر.

```text
doctamworkerme.mysemitgo.workers.dev  [مؤكد: Cloudflare edge + *.workers.dev]
│
├── Cloudflare Edge / Runtime  [مؤكد: Server:cloudflare, CF-RAY, TLS CN=mysemitgo.workers.dev, DNS Cloudflare]
│   ├── TLS/Host *.mysemitgo.workers.dev  [مؤكد]
│   ├── /cdn-cgi/trace (platform endpoint)  [مؤكد: 200 text/plain; colo=SIN loc=SG]
│   └── Worker script (اسم الملف/الحساب/طريقة النشر)  [غير قابل للتحقق]
│
├── Global CORS Layer  [مؤكد: OPTIONS 204/403 + headers]
│   ├── Origin allowlist (env config name "CORS_ALLOWED_ORIGINS" in error body)  [مؤكد الاسم/السلوك؛ القيم الكاملة غير معروفة]
│   ├── Credentials allowed  [مؤكد: access-control-allow-credentials: true]
│   ├── Exposed header X-Api-Session-Token  [مؤكد]
│   └── Echo Access-Control-Request-Headers on preflight  [مؤكد]
│
├── Global Geo Restriction Layer  [مؤكد: 403 geo_not_allowed مع country=SG]
│   └── آلية قراءة البلد (Cloudflare geolocation / request.cf.country مرجحة)  [مرجح]
│
├── معالجة API / Router  [مرجح كطبقة توجيه؛ التفاصيل الداخلية غير قابلة للتحقق]
│   ├── GET /breinit  [مؤكد طلب حي من الحزمة الحالية؛ handler/200 body غير متحقق حياً]
│   ├── POST /api/user/init  [مؤكد طلب من الحزمة الحالية + schema body؛ response schema من عقد العميل]
│   ├── GET /api/health  [مرجح: عقد عميل سابق + 403 حي]
│   ├── POST /api/chat/enabled  [مرجح: عقد عميل سابق]
│   ├── GET /api/vicinfomain/captcha  [مرجح: عقد عميل سابق]
│   ├── POST /api/vicinfomain/createRequest  [مرجح: عقد عميل سابق]
│   ├── POST /api/iam  [مرجح: عقد عميل سابق]
│   └── /socket.io/ (Socket.IO)  [مرجح: عقد عميل سابق + OPTIONS عام]
│
├── Middleware/Services المحتملة (سلوك لا هيكل ملفات)  [مرجح]
│   ├── تحقق reCAPTCHA/Turnstile  [مرجح: headers X-Recaptcha-Token / cf-turnstile-response + site keys + client logic]
│   ├── جلسة/هوية زائر (X-Api-Session-Token / UUID / CSRF)  [مرجح: client storage + expose header]
│   └── تكامل IAM خارجي (IAM_UPSTREAM_BASE / Railway origin)  [مرجح من نص رسالة خطأ العميل]
│
├── Controllers / Services / Repositories بأسماء ملفات  [غير قابل للتحقق — لا تُختلق أسماء]
├── Database engine/schema (PostgreSQL/MySQL/D1/...؟)  [غير قابل للتحقق]
├── Bindings: D1 / KV / R2 / Durable Objects  [غير قابل للتحقق — لا دليل مباشر]
├── File Storage  [غير قابل للتحقق — لا دليل]
├── Cache  [غير قابل للتحقق — لا دليل خادم؛ max-age الخاص بـ CORS إعداد متصفح]
├── Background Jobs  [غير قابل للتحقق]
└── Logging / Error Handling
    ├── استجابات JSON للأخطاء (geo/cors)  [مؤكد]
    ├── Cloudflare NEL/Report-To  [مؤكد على مستوى الحافة]
    └── logging داخلي/مراقبة/تنبيهات  [غير قابل للتحقق]
```

---

## 7. تحليل المصادقة والصلاحيات

### ما ثبت من السلوك والعقود
- **CORS allowlist:** الأصل `https://tamencar-vipsa2.web.app` مسموح؛ أصل آخر (`https://example.invalid`) وغياب Origin في `OPTIONS` يعيدان `403 cors_not_allowed` ورسالة تذكر `CORS_ALLOWED_ORIGINS` (اسم إعداد بيئة مفترض في الخدمة).
- **رفض جغرافي عام:** يعتمد على بلد الطلب الظاهر من Cloudflare (`country: "SG"` في الاستجابة)؛ لا يوجد دليل على تجاوز أو ترويسة بديلة.
- **آليات هوية/JD من عقد العميل السابق:**
  - `X-Api-Session-Token`: ترويسة تُقرأ من `sessionStorage["salama_api_session_token"]` وتُرسل عبر wrapper الطلبات، وتُستخرج من response header بنفس الاسم (مُدرجة في `Access-Control-Expose-Headers`).
  - `uuid`: معرّف زائر يُرسل في body `/api/user/init` ويُخزن في cookie `salama_user_uuid`/`localStorage`.
  - `X-CSRF-Token`: يُستقبل من حدث Socket.IO `csrf:token` ويُرسل مع `/api/iam` و`/api/health` وبعض أحداث socket.
  - `X-Recaptcha-Token` / `g-recaptcha-response` / Turnstile headers: مُدرجة في allowed headers ويرسلها العميل عند التفعيل؛ المفاتيح العامة للموقع ظاهرة في الحزمة (`VITE_RECAPTCHA_SITE_KEY`, `VITE_TURNSTILE_SITE_KEY`)، وهي مفاتيح عامة وليست أسراراً.
  - `Authorization`: مسموح في CORS لكن لم يُرصد استخدامه في طلبات العميل الرئيسية.
  - `admin_token`: في عقد العميل القديم يُستخدم كـ `auth.adminToken` لاتصال Socket.IO بواجهة admin؛ لم نرصد له مسار REST.
- **التفويض (Authorization):** لا يمكن إثبات وجود RBAC/أدوار أو سياسات صلاحيات على الخادم من API وحده؛ ما وُجد هو مؤشرات على سياق زائر/جلسة ومفتاح admin للـ socket في العميل السابق.

### ما لا يمكن التحقق منه
- كيف تُنشأ/تُوقّع/تُخزن `X-Api-Session-Token` أو CSRF أو الجلسات؛ هل هي JWT أم opaque token أم مخزنة في KV/D1؟ غير معروف.
- هل التحقق من reCAPTCHA/Turnstile يتم فعلياً على الخادم وما درجة إلزامه؟ رسالة `recaptcha_required`/`recaptcha_misconfigured` في عقد العميل تشير إلى ذلك، لكن لم نرصدها حياً.
- هل توجد حماية Rate limiting/WAF أو قواعد إضافية؟ غير قابلة للتحقق من API دون استجابات ناجحة أو صلاحيات.

---

## 8. قواعد البيانات والخدمات الخارجية (مدعومة بالأدلة)

### 8.1 قواعد البيانات والتخزين
- **لا يوجد دليل مباشر** من الاستجابات الحية (كل الطلبات محجوبة جغرافياً) على نوع قاعدة البيانات أو وجود D1/KV/R2/Durable Objects.
- **استنتاج عام فقط:** وجود عمليات init/visitor وchat/history/verification وrequests يعني وجود حالة خادم أو تخزين مرتبط، لكن **شكله ومكانه (D1، KV، PostgreSQL خارجي، خدمة خارجية...) غير معروف** ولا يجوز الجزم به.
- **لا يجوز استنتاج** أسماء جداول أو مخطط Prisma/Drizzle أو ملفات migrations من API.

### 8.2 الخدمات الخارجية التي تدعمها الأدلة

| الخدمة | الدليل | مستوى الثقة |
|---|---|---|
| Cloudflare Edge/Workers | `Server: cloudflare`، `CF-RAY`، TLS/DNS، `/cdn-cgi/trace` | مؤكد |
| Google reCAPTCHA v3 | الحزمة العامة تحتوي site key (`6LdBVy...`) وscript URL `https://www.google.com/recaptcha/api.js?render=...`، والعميل يرسل `X-Recaptcha-Token` مع `/api/user/init` (التقط حياً محلياً) | مرتفع للاستخدام في العميل؛ التحقق الخادمي مرجح |
| Cloudflare Turnstile | site key عام في الحزمة (`0x4AAAAAADBVJXDKno5ekmDP`) وscript URL وترويسات مسموحة `cf-turnstile-response`/`CF-Turnstile-Token`/`X-Turnstile-Token` | مرتفع لاستخدام العميل؛ دور الخادم مرجح |
| بوابة IAM خارجية (Nafath/IAM) | رسالة العميل القديم تذكر `IAM_UPSTREAM_BASE` و«Railway origin may be down» عند 502؛ مسار `/api/iam` | مرجح (نص عميل عام، غير متحقق حياً) |
| مزود معلومات المركبات (VicInfoMain) | مسار `/api/vicinfomain/*` وردود متوقعة تحتوي بيانات مركبة وCAPTCHA؛ مزود الخدمة الفعلي غير مذكور | مرجح وجود تكامل خلفي؛ هوية المزود غير قابلة للتحقق |
| `mojaz.com.sa` | رابط في العميل لبناء `makerLogo` (`https://mojaz.com.sa/mojaz/` + مسار) | مؤكد استخدام العميل للرابط؛ ليس بالضرورة اتصال Worker به |
| Socket.IO / Realtime | مسار `/socket.io` وعقد الأحداث في العميل السابق | مرجح |
| Cloudflare NEL Reporting | `Report-To`/`Nel` في الاستجابات | مؤكد (حافة Cloudflare) |

**غير مدعوم بأي دليل:** وجود D1/KV/R2/Durable Objects أو Redis/Postgres/MySQL/Mongo أو S3 أو خدمة بريد/رسائل محددة. لا توجد أدلة على File Storage أو Cache خادمي أو Background Jobs.

---

## 9. المكتبات والاعتماديات التي أمكن تحديدها

### 9.1 من الحزمة العامة (Frontend/Client — ليست دليلاً على مكتبات الخادم)
- React 18.3.1 / React DOM 18.3.1-next (من أرشيف الحزمة).
- React Router 6.30.2 / `@remix-run/router` 1.23.1.
- Socket.IO client (كود يشبه `socket.io-client` مع `Manager`/`Socket`/`/socket.io` path).
- Google reCAPTCHA v3 script.
- Cloudflare Turnstile script (`challenges.cloudflare.com/turnstile/v0/api.js?render=explicit`).
- MediaPipe tasks-vision 0.10.14 وface landmarker (وظائف الوجه في العميل؛ ليست دليل خادم).
- MUI components وlucide-react وTailwind/Vite (واجهة أمامية).

### 9.2 ما يمكن قوله عن Backend
- **مؤكد:** خدمة HTTP على Cloudflare Workers runtime (JavaScript/TypeScript runtime) مع CORS/geo معالجين داخلياً؛ Cloudflare NEL.
- **مرجح:** Gateway/proxy خارجي لـ IAM (من رسالة `IAM_UPSTREAM_BASE`/Railway)؛ مسارات إضافية لـ captcha/vehicle/chat.
- **غير قابل للتحقق:** أي إطار Routing/Validation/ORM محدد (Hono, Zod, Prisma, Drizzle, etc.)؛ لا توجد `package.json` خلفية متاحة ولا استجابات كافية لإثبات المكتبات.

---

## 10. نقاط الغموض والمعلومات التي تتطلب Source Code أو صلاحيات إضافية

1. **الحظر الجغرافي:** من بيئة الفحص (`SG`) كل GET/HEAD يُرجع 403 قبل routing؛ لا يمكن معرفة 200/4xx للمسارات أو body الناجح دون اختبار من بلد مسموح أو صلاحية نشر. لم نحاول تجاوزه التزاماً بالضوابط.
2. **Routing الداخلي:** هل `/breinit` مسار مستقل أم middleware؟ ما آلية 404/405 للمسارات غير الموجودة؟ لا يمكن تمييزها تحت الحظر الجغرافي.
3. **الـ Entry Point وملفات المصدر:** أسماء الملفات/المجلدات الداخلية، إطار العمل، ترتيب middleware، وبنية الـ Worker غير قابلة للاستخراج من API. لم نخترع `controllers/` أو `services/`.
4. **قاعدة البيانات/Bindings:** لا دليل على D1/KV/R2/DO أو DB خارجي؛ يتطلب `wrangler.toml`/لوحة Cloudflare أو Source Code.
5. **المصادقة:** آلية إصدار/توقيع/انتهاء `X-Api-Session-Token`، CSRF، الجلسات، دور reCAPTCHA/Turnstile، وصلاحيات admin.
6. **تفاصيل handlers:** صحة schemas بقية endpoints، أكواد HTTP الدقيقة، حدود المعدل، التحقق من المدخلات، الرسائل الكاملة، ومعالجة الأخطاء الداخلية.
7. **التكاملات الخارجية:** هل IAM يعمل على Railway فعلاً؟ ما عنوان/عقد `IAM_UPSTREAM_BASE`؟ ما مزود بيانات المركبات؟ هل Socket.IO مدمج في نفس Worker أم خدمة منفصلة؟
8. **التشغيل:** Logging، monitoring، background jobs، file storage، cache، آلية النشر، أسرار البيئة (لم نحاول الوصول إليها).

---

## 11. مستوى الثقة والأدلة لكل استنتاج

| الاستنتاج | التصنيف | الدليل الأساسي | الثقة |
|---|---|---|---|
| الاستضافة Cloudflare Workers subdomain | مؤكد | DNS/TLS/`Server`/`CF-RAY`/`/cdn-cgi/trace` — `probes/` و`dns_tls_evidence.json` | عالية |
| CORS preflight عالمي + origin allowlist | مؤكد | استجابات `OPTIONS` 204/403 (`probes/breinit_options*.json`، `unknown_options_ref.json`) | عالية |
| Geo block قبل routing من SG | مؤكد | 403 موحد لكل المسارات (`probes/*_get*.json`) | عالية |
| الحزمة الحالية تستدعي `GET /breinit` | مؤكد | `browser_captures/live_get_breinit.json` و`breinit_retry_timing.json` | عالية |
| الحزمة الحالية ترسل `POST /api/user/init` بالـ schema المذكور | مؤكد للطلب | `browser_captures/mocked_breinit_then_user_init.json` (اعتراض محلي دون إرسال) | عالية للطلب |
| response schema لـ `/api/user/init` وبقية endpoints | عقد عميل | `reference/decompiled/client.pretty.js` (نسخة حزمة سابقة) | متوسطة |
| وجود handler لـ `/api/health` و`chat` و`vicinfomain` و`iam` وSocket.IO | مرجح | عقد العميل السابق + ثوابت الحزمة الحالية (API base/token key) | متوسطة |
| وجود بوابة IAM خارجية/Railway | مرجح | نص رسالة خطأ العميل القديم `IAM_UPSTREAM_BASE` | متوسطة |
| وجود DB/D1/KV/R2/DO | غير قابل للتحقق | لا دليل مباشر | — |
| أسماء ملفات/مجلدات/إطار عمل خلفي | غير قابل للتحقق | لا يمكن استخراجها من API | — |
| Logging/background jobs/file storage/cache | غير قابل للتحقق | لا دليل | — |

---

## 12. توصيات لاستكمال الفحص عند توفير صلاحيات إضافية

1. **إعادة الفحص من بلد/شبكة مسموحة (بدون تجاوز):** تنفيذ `GET /breinit` و`GET /api/health` و`OPTIONS` وتوثيق الحالة/الترويسات/الأجسام. هذا وحده سيثبت shape استجابات health/breinit.
2. **صلاحية مالك Cloudflare Worker:** مراجعة `wrangler.toml`/`wrangler.jsonc` (اسم الـ Worker، entry point، compatibility date)، Bindings (D1/KV/R2/DO/Service bindings)، متغيرات البيئة وأسماء الأسرار (بدون طباعة قيمها)، ومسارات zones/workers.dev.
3. **مراجعة Source Code/Repository:** التحقق من router، middleware order، controllers/handlers، validation library، طبقة قاعدة البيانات والـ migrations، ومعالجة الأخطاء/اللوجات.
4. **مراقبة السجلات من جهة المالك:** `wrangler tail` أو Cloudflare Logpush/Logs أثناء طلبات اختبار معزولة لمعرفة ترتيب middleware والـ handler ورسائل الأخطاء الداخلية.
5. **اختبار Endpoints غير المدمرة من بيئة اختبار معتمدة:** استخدام جلسة اختبار مصرح بها لـ `/api/user/init` (بيانات اختبار)، ثم `/api/health` و`/api/chat/enabled`؛ توثيق أكواد الحالة والـ response headers.
6. **التحقق من التكاملات الخارجية:** تأكيد عنوان بوابة IAM (`IAM_UPSTREAM_BASE`) وسلوك 502/503/504، مزود بيانات المركبات، وخدمة Socket.IO (هل على نفس النطاق/Worker؟)، وسياسة reCAPTCHA/Turnstile الخادمية.
7. **مراجعة الأمان/الخصوصية:** التحقق من صلاحية `CORS_ALLOWED_ORIGINS`، سياسة rate limiting/WAF، تدوير الجلسات/CSRF، تخزين UUID/cookies، وحماية بيانات الزوار — ذلك يتطلب صلاحيات المالك وليس الفحص الخارجي.

---

## ملحق الأدلة

- `reference/tamencar-vipsa2/audit/backend/endpoints_inventory.json` — الجرد المنظم لكل endpoint مع schemas وثقة.
- `reference/tamencar-vipsa2/audit/backend/probes/` — استجابات GET/HEAD/OPTIONS الخام المنقّحة (بدون قيم cookies حساسة؛ تم إخفاء IP/UA الاختباريين في trace).
- `reference/tamencar-vipsa2/audit/backend/browser_captures/` — التقاط المتصفح الحالي لـ `/breinit` وطلب `/api/user/init` (طلب الأخير أُوقف محلياً ولم يصل للخادم).
- `reference/tamencar-vipsa2/audit/backend/harness/` — سكربتات الفحص القابلة لإعادة التشغيل (Playwright؛ تتطلب حجب الطلبات غير الآمنة).
- `reference/tamencar-vipsa2/audit/backend/dns_tls_evidence.json` — DNS/TLS.
- `reference/tamencar-vipsa2/audit/backend/evidence_index.json` — فهرس الملفات والبصمات والادعاءات.
- `reference/decompiled/client.pretty.js` — نسخة العميل السابقة المفككة (مصدر عقد المسارات الإضافية؛ ليست حزمة `tamencar-vipsa2` الحالية بالضبط).
- `reference/tamencar-vipsa2/pretty.js` السطور ~69768–69793 — ثوابت الحزمة الحالية (`VITE_API_BASE`، مفاتيح reCAPTCHA/Turnstile العامة، `salama_api_session_token`).

**التزام بالضوابط:** لم يتم إرسال أي طلب تعديلي للخدمة الحية؛ لم تُختبر POST/PUT/PATCH/DELETE؛ لم يُنفذ handshake لـ Socket.IO؛ لم يُتجاوز الحظر الجغرافي أو المصادقة؛ ولم تُنسب أي أسماء ملفات أو مكونات داخلية غير مثبتة.
