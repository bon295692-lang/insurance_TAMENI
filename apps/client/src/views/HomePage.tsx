"use client";

import { useEffect } from "react";
import { useApp } from "@/components/providers/AppProvider";
import {
  HOME_BANNERS,
  HOME_COVERAGE_CARDS,
  HOME_FAQ,
  HOME_INSURER_LOGOS,
  HOME_PRODUCTS,
  WHY_ITEMS,
} from "@/lib/mock-data";
import {
  BadgePercentIcon,
  CarIcon,
  ChevronDownIcon,
  CircleCheckIcon,
  CircleQuestionMarkIcon,
  EyeIcon,
  HeartIcon,
  MedalIcon,
} from "@/components/ui/LucideIcons";

export function HomePage() {
  const { navigate, sendPageNavigation, t } = useApp();

  useEffect(() => {
    sendPageNavigation("الصفحة الرئيسية");
  }, [sendPageNavigation]);

  // Every CTA on the reference home page enters the new/renew (renew alias) flow.
  const startQuote = () => navigate("/renew");

  return (
    <main className="flex-1" dir="rtl">
      <div className="min-h-screen bg-background">
        <nav className="anim-fade-up [animation-delay:.1s] relative flex gap-6 border-b px-3 text-sm font-bold whitespace-nowrap">
          <button
            type="button"
            className="flex items-center gap-2 border-b-4 py-2.5 transition-colors border-primary text-primary"
          >
            <CarIcon className="h-5 w-5" />
            {t("السيارات")}
          </button>
          <button
            type="button"
            onClick={() => navigate("healthcare_step1")}
            className="flex items-center gap-2 border-b-4 py-2.5 transition-colors border-transparent hover:text-primary"
          >
            <HeartIcon className="h-5 w-5 fill-muted-foreground text-muted-foreground" />
            {t("الصحي")}
            <ChevronDownIcon className="h-4 w-4 transition-transform" />
          </button>
          <button
            type="button"
            onClick={() => navigate("healthcare_step2")}
            className="flex items-center gap-2 border-b-4 py-2.5 transition-colors border-transparent"
          >
            <HeartIcon className="h-5 w-5 fill-muted-foreground text-muted-foreground" />
            {t("الإقامة المميزة")}
          </button>
        </nav>

        <section className="bg-secondary px-4 pb-4">
          <div className="mx-auto max-w-[280px] pt-3">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/assets/cashback-hero-ar-DaG8FzI2.webp"
              alt={t("كاش باك 100% - 1,000 فائز")}
              width={1000}
              height={940}
              className="anim-fade-up anim-float w-full [animation-delay:.2s]"
            />
          </div>
          <h1 className="anim-fade-up mt-3 text-xl font-extrabold leading-snug">
            {t("أول منصة لتأمين السيارات في السعودية")}
          </h1>
          <p className="anim-fade-up mt-1.5 text-sm leading-relaxed text-muted-foreground">
            {t("جميع وأفضل شركات التأمين... في مكان واحد، لمجموعة واسعة من الخيارات وإصدار فوري لوثائق التأمين")}
          </p>
          <button
            type="button"
            onClick={startQuote}
            className="anim-fade-up [animation-delay:.8s] block text-center mt-3 w-full rounded-xl bg-primary py-2.5 text-base transition active:scale-95 font-bold text-primary-foreground cursor-pointer"
          >
            {t("ابدأ الآن")}
          </button>
          <div className="logo-marquee mt-4 w-[calc(100%+2rem)] -mx-4 overflow-hidden" dir="ltr">
            <div className="logo-track">
              {[false, true].map((hidden, groupIndex) => (
                <div key={groupIndex} className="logo-group" aria-hidden={hidden}>
                  {HOME_INSURER_LOGOS.map((logo) => (
                    <div
                      key={`${groupIndex}-${logo.src}`}
                      className="flex h-11 w-16 shrink-0 items-center justify-center rounded-xl border bg-background p-1.5 shadow-sm"
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={logo.src}
                        alt={hidden ? "" : t(logo.alt)}
                        loading="lazy"
                        className="max-h-full max-w-full object-contain"
                      />
                    </div>
                  ))}
                </div>
              ))}
            </div>
          </div>
          <p className="mt-3 text-xs text-muted-foreground">
            {t("هل تود شراء سيارة و ترغب في معرفة كل شيء عنها قبل الشراء؟")}
          </p>
        </section>

        <div className="space-y-3 px-4 py-4">
          {HOME_BANNERS.map((banner) => (
            <button
              key={banner.src}
              type="button"
              onClick={startQuote}
              className="reveal block w-full overflow-hidden rounded-2xl in cursor-pointer"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={banner.src} alt={t(banner.alt)} loading="lazy" className="w-full" />
            </button>
          ))}

          <section className="reveal pt-4 text-center in">
            <h2 className="text-2xl font-extrabold">{t("تأمين سيارات وأكثر!")}</h2>
            <p className="text-sm text-muted-foreground">{t("منتجات التأمين المتنوعة")}</p>
            <div className="mx-auto mt-3 flex w-fit rounded-xl bg-secondary p-1 text-sm font-bold">
              <span className="rounded-lg bg-background px-6 py-1.5 text-primary shadow">{t("للأفراد")}</span>
              <span className="px-6 py-1.5">{t("للشركات")}</span>
            </div>
          </section>
          <div className="-mx-4 flex gap-3 overflow-x-auto px-4 pb-1">
            {HOME_PRODUCTS.map((product) => (
              <div key={product.title} className="w-48 shrink-0 rounded-2xl border-2 p-3">
                <p className="font-bold">{t(product.title)}</p>
                <button
                  type="button"
                  onClick={startQuote}
                  className="mt-2 inline-block rounded-lg bg-secondary px-5 py-1.5 text-sm font-bold text-primary transition hover:bg-primary hover:text-primary-foreground active:scale-95 cursor-pointer"
                >
                  {t("ابدأ الآن")}
                </button>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={product.src}
                  alt={t(product.title)}
                  loading="lazy"
                  width={912}
                  height={736}
                  className="mt-2 h-28 w-full object-contain"
                />
              </div>
            ))}
          </div>

          <section className="reveal pt-4 text-center in">
            <h2 className="text-xl font-extrabold leading-snug">
              {t("هل يجب أن أشتري تأمينًا شاملًا أم تأمين طرف ثالث لسيارتي؟")}
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">
              {t("تحقق من مزايا كل نوع وقارن بينها لاتخاذ القرار الأفضل وفقًا لاحتياجاتك وميزانيتك.")}
            </p>
          </section>
          <div className="-mx-4 flex snap-x gap-3 overflow-x-auto px-4 pb-1">
            {HOME_COVERAGE_CARDS.map((card) => (
              <div
                key={card.title}
                className={`w-64 shrink-0 snap-center rounded-2xl border p-4 ${card.cardClass}`}
              >
                <span className={`inline-block rounded-full px-3 py-1 text-xs ${card.badgeClass}`}>
                  {t(card.badge)}
                </span>
                <p className="mt-2 font-bold">{t(card.title)}</p>
                <p className="mt-1 text-xs text-muted-foreground">{t(card.description)}</p>
                <button
                  type="button"
                  onClick={startQuote}
                  className="mt-3 block w-full rounded-lg bg-primary py-2 text-center text-sm text-primary-foreground transition active:scale-95 cursor-pointer"
                >
                  {t("اشتر الآن")}
                </button>
                <ul className="mt-3 space-y-1.5">
                  {card.items.map((item) => (
                    <li key={item} className="flex items-start gap-1.5 text-xs text-muted-foreground">
                      <CircleCheckIcon className="h-4 w-4 shrink-0 text-chart-2" />
                      {t(item)}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>

          <section className="reveal pt-4 text-center in">
            <h2 className="text-2xl font-extrabold">{t("لماذا تأميني؟")}</h2>
            <p className="text-sm text-muted-foreground">{t("اختر شريك تأمينك بذكاء")}</p>
          </section>
          {WHY_ITEMS.map((item) => (
            <div
              key={item.title}
              className="reveal flex items-center gap-3 rounded-2xl bg-secondary p-3 in"
            >
              <div className="rounded-full bg-background p-2.5">
                {item.icon === "medal" ? (
                  <MedalIcon className="h-6 w-6 text-primary" />
                ) : item.icon === "badge-percent" ? (
                  <BadgePercentIcon className="h-6 w-6 text-primary" />
                ) : (
                  <EyeIcon className="h-6 w-6 text-primary" />
                )}
              </div>
              <div>
                <p className="font-bold">{t(item.title)}</p>
                <p className="text-xs text-muted-foreground">{t(item.description)}</p>
              </div>
            </div>
          ))}

          <section className="reveal pt-4 text-center in">
            <h2 className="text-2xl font-extrabold">{t("الأسئلة الشائعة")}</h2>
            <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
              {t("مرحبًا! ستجد هنا إجابات على أغلب الأسئلة والاستفسارات المتعلقة بتأميني. إذا كنت بحاجة إلى مزيد من المساعدة، يمكنك إرسال استفسارك أو الاتصال بخدمة العملاء على الرقم 8002444455")}
            </p>
          </section>
          {HOME_FAQ.map((item) => (
            <details
              key={item.question}
              open
              className="reveal group rounded-2xl border bg-secondary/50 p-3 in"
            >
              <summary className="flex cursor-pointer list-none items-center gap-3">
                <span className="rounded-lg bg-background p-1.5">
                  <CircleQuestionMarkIcon className="h-5 w-5" />
                </span>
                <span className="flex-1 text-sm font-bold">{t(item.question)}</span>
                <span className="rounded-full border p-1">
                  <ChevronDownIcon className="h-4 w-4 transition group-open:rotate-180" />
                </span>
              </summary>
              <p className="mt-2 text-xs leading-relaxed text-muted-foreground">{t(item.answer)}</p>
            </details>
          ))}
        </div>
      </div>
    </main>
  );
}
