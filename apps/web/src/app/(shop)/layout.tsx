import { Suspense, type ReactNode } from "react";
import { PostHogRecorder } from "@/components/PostHogRecorder";
import { OrnamentDefs } from "@/components/OrnamentDefs";
import { RouteLoading } from "@/components/RouteLoading";
import { ShopFooter } from "@/components/ShopFooter";
import { ShopHeader } from "@/components/ShopHeader";

function StorefrontFallback() {
  return (
    <main className="site-main" id="main">
      <RouteLoading />
    </main>
  );
}

function ShopFrame({ children }: { children: ReactNode }) {
  return (
    <>
      <main className="site-main" id="main">
        {children}
      </main>
      <ShopFooter />
    </>
  );
}

export default function ShopLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <PostHogRecorder />
      <OrnamentDefs />
      <a className="skip-link" href="#main">
        پرش به محتوای اصلی
      </a>
      <ShopHeader />
      <Suspense fallback={<StorefrontFallback />}>
        <ShopFrame>{children}</ShopFrame>
      </Suspense>
    </>
  );
}
