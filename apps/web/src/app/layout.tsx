import { Lalezar, Vazirmatn } from "next/font/google";
import type { Metadata, Viewport } from "next";
import { CART_BADGE_BOOT } from "@/lib/cart-badge-boot";
import { googleSiteVerification, siteUrl } from "@/lib/seo";
import { Providers } from "./providers";
import "@/styles/ornaments.css";
import "@/styles/app.css";

const vazirmatn = Vazirmatn({
  subsets: ["arabic", "latin"],
  weight: ["400", "700"],
  variable: "--font-vazirmatn",
  display: "swap",
});

const lalezar = Lalezar({
  subsets: ["arabic", "latin"],
  weight: "400",
  variable: "--font-lalezar",
  display: "swap",
  preload: true,
  adjustFontFallback: true,
});

const origin = siteUrl();
const verification = googleSiteVerification();

export const metadata: Metadata = {
  ...(origin ? { metadataBase: new URL(origin) } : {}),
  title: "کلبه همه‌چی فروشی — هری‌ پاتر، هالویین، کریسمس، اکسوری و سرامیک",
  description:
    "کلبه همه‌چی فروشی؛ اکسوری و سرامیک دست‌ساز، کالاهای هری‌ پاتر، هالویین و کریسمس. ارسال به سراسر ایران.",
  keywords: ["هری‌ پاتر", "هالویین", "اکسوری", "سرامیک", "کریسمس", "کلبه همه‌چی فروشی"],
  openGraph: {
    title: "کلبه همه‌چی فروشی — هری‌ پاتر، هالویین، کریسمس، اکسوری و سرامیک",
    description:
      "اکسوری و سرامیک دست‌ساز، کالاهای هری‌ پاتر، هالویین و کریسمس. ارسال به سراسر ایران.",
    locale: "fa_IR",
    type: "website",
  },
  icons: {
    icon: [
      { url: "/favicon.ico", sizes: "48x48" },
      { url: "/favicon.svg", type: "image/svg+xml" },
      { url: "/favicon-16.png", type: "image/png", sizes: "16x16" },
      { url: "/favicon-32.png", type: "image/png", sizes: "32x32" },
      { url: "/favicon-256.png", type: "image/png", sizes: "256x256" },
    ],
    apple: [{ url: "/apple-touch-icon.png", sizes: "180x180" }],
  },
  ...(verification ? { verification: { google: verification } } : {}),
};

export const viewport: Viewport = {
  themeColor: "#2a1c16",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="fa"
      dir="rtl"
      className={`${vazirmatn.variable} ${lalezar.variable}`}
      suppressHydrationWarning
    >
      <body>
        <script dangerouslySetInnerHTML={{ __html: CART_BADGE_BOOT }} />
        <Providers>
          <div className="app-shell">{children}</div>
        </Providers>
      </body>
    </html>
  );
}
