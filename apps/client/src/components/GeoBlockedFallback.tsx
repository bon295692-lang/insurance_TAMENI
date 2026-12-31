/**
 * Reference geo-block fallback surface.
 *
 * Markup, copy, image and utility classes mirror the reference bundle's
 * geo_not_allowed fallback screen (the reference renders this in place of the
 * interactive app when /breinit returns 403 geo_not_allowed).
 */
const REFERENCE_FONT_FAMILY =
  '"Noto Kufi Arabic", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Oxygen, Ubuntu, Cantarell, "Fira Sans", "Droid Sans", "Helvetica Neue", sans-serif';

export function GeoBlockedFallback() {
  return (
    <div
      className="fixed inset-0 bg-blue-100/50  flex items-center justify-center z-50"
      style={{ fontFamily: REFERENCE_FONT_FAMILY, color: "rgba(0, 0, 0, 0.87)" }}
    >
      <section
        className="flex justify-center items-center bg-[#f1f9ff] border-y border-slate-100 overflow-hidden p-6 lg:py-12"
        style={{ fontFamily: REFERENCE_FONT_FAMILY }}
      >
        <div className="box flex flex-col-reverse justify-between lg:flex-row gap-3 lg:gap-6 lg:items-center">
          <div className="pt-4 pb-8 lg:py-12 lg:w-[56%] text-center">
            <h1
              className="text-xl lg:text-xl font-bold text-slate-900 mb-2 !leading-snug"
              style={{ fontFamily: REFERENCE_FONT_FAMILY }}
            >
              طريقك إلى تغطية مطمئنة
            </h1>
            <p
              className="text-slate-600 text-base lg:text-xl mb-6 leading-relaxed text-center"
              style={{ fontFamily: REFERENCE_FONT_FAMILY }}
            >
              حلول تأمين للمركبات تساعدك على اختيار التغطية المناسبة بسرعة، وبخطوات بسيطة.
            </p>
          </div>
          <div className="w-full lg:w-[44%]">
            <div className="relative flex justify-center items-center mx-auto">
              <img
                src="/assets/homehero.png"
                loading="eager"
                decoding="async"
                alt="المنصة الأذكى لمقارنة عروض تأمين السيارات في السعودية"
                width="900"
                height="1000"
                className="relative w-full h-auto rtl:scale-x-[-1] max-w-[280px] sm:max-w-[360px] md:max-w-[420px] lg:max-w-full"
              />
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
