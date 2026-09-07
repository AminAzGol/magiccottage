import { Lalezar, Vazirmatn } from "next/font/google";
import type { Metadata, Viewport } from "next";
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
  preload: false,
});

const origin = siteUrl();
const verification = googleSiteVerification();

export const metadata: Metadata = {
  ...(origin ? { metadataBase: new URL(origin) } : {}),
  title: "کلبه همه‌چی فروشی — چای، شمع، ماگ و مربا",
  description:
    "کلبه همه‌چی فروشی؛ چای و دمنوش، شمع و بخور، ظرف و ماگ و مرباهای دست‌ساز. ارسال به سراسر ایران.",
  icons: {
    icon: [{ url: "/favicon.svg", type: "image/svg+xml" }],
    apple: "/favicon.svg",
  },
  ...(verification ? { verification: { google: verification } } : {}),
};

export const viewport: Viewport = {
  themeColor: "#2a1c16",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="fa"
      dir="rtl"
      className={`${vazirmatn.variable} ${lalezar.variable}`}
    >
      <body>
        <Providers>
          <div className="app-shell">{children}</div>
        </Providers>
      </body>
    </html>
  );
}
