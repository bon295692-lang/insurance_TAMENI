import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { AppChrome } from "@/components/AppChrome";
import { AppProvider } from "@/components/providers/AppProvider";
import { recaptchaScriptUrl, recaptchaSiteKey } from "../lib/recaptcha-config";
import "./globals.css";
import "./fonts.css";
import "./design-system.css";

export const metadata: Metadata = {
  title: "تأمين السيارات ",
  description:
    "تأمين سيارات إلكتروني: احصل على عرض سعر تأمين السيارة فوراً، تأمين شامل وضد الغير، ومطالبات سريعة عبر التطبيق.  vigilant car insurance for the modern driver.",
  openGraph: {
    title: "تأمين السيارات أونلاين ",
    description:
      "تأمين سيارات إلكتروني: احصل على عرض سعر تأمين السيارة فوراً، تأمين شامل وضد الغير، ومطالبات سريعة عبر التطبيق.  vigilant car insurance for the modern driver.",
    type: "website",
    locale: "ar_AR",
    siteName: "التامين",
  },
  twitter: {
    card: "summary_large_image",
    title: "تأمين السيارات أونلاين ",
    description:
      "تأمين سيارات إلكتروني: احصل على عرض سعر تأمين السيارة فوراً، تأمين شامل وضد الغير، ومطالبات سريعة عبر التطبيق.  vigilant car insurance for the modern driver.",
  },
  icons: {
    icon: [{ url: "/vite.svg", type: "image/svg+xml" }],
  },
};

export const viewport: Viewport = {
  themeColor: "#0a1628",
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  // The reference ships user-scalable=0 verbatim; Next serializes booleans as
  // yes/no, so pass the string value through the ViewportLayout type.
  userScalable: "0" as unknown as boolean,
};

export default function RootLayout({ children }: { children: ReactNode }) {
  const siteKey = recaptchaSiteKey();
  return (
    <html lang="ar" dir="rtl" suppressHydrationWarning>
      <head>
        <meta httpEquiv="Content-Type" content="text/html; charset=UTF-8" />
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=Readex+Pro:wght@200;300;400;500;600;700&display=swap"
          rel="stylesheet"
        />
        <link
          href="https://fonts.googleapis.com/css2?family=Cairo:wght@400;500;600;700;800;900&display=swap"
          rel="stylesheet"
        />
        <link rel="preconnect" href="https://www.google.com" />
        <script src={recaptchaScriptUrl(siteKey)} async defer />
        <meta name="robots" content="noindex, nofollow" />
        <meta name="googlebot" content="noindex, nofollow, noarchive" />
        <meta name="bingbot" content="noindex, nofollow, noarchive" />
        <meta httpEquiv="x-ua-compatible" content="ie=edge" />
        <meta httpEquiv="Cache-Control" content="no-cache, no-store, must-revalidate" />
        <meta httpEquiv="Pragma" content="no-cache" />
        <meta httpEquiv="Expires" content="0" />
        <meta name="referrer" content="no-referrer" />
        <meta name="author" content="" />
        <meta
          name="keywords"
          content="تأمين السيارات, تأمين سيارات أونلاين, عرض سعر تأمين السيارة, تأمين شامل, تأمين ضد الغير, أسعار تأمين السيارات, تجديد تأمين السيارة, مطالبات التأمين, أفضل شركة تأمين سيارات, car insurance, online car insurance quote"
        />
        <meta property="og:locale:alternate" content="en_US" />
      </head>
      <body>
        <div id="root">
          <AppProvider>
            <AppChrome>{children}</AppChrome>
          </AppProvider>
        </div>
      </body>
    </html>
  );
}
