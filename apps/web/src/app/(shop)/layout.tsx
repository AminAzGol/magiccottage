import { Suspense, type ReactNode } from "react";
import { PostHogRecorder } from "@/components/PostHogRecorder";
import { OrnamentDefs } from "@/components/OrnamentDefs";
import { RouteLoading } from "@/components/RouteLoading";
import { ShopFooter } from "@/components/ShopFooter";
import { ShopHeader } from "@/components/ShopHeader";
import { getCategoryTree, getThemes } from "@/lib/catalog";

function StorefrontFallback() {
  return (
    <main className="site-main" id="main">
      <RouteLoading />
    </main>
  );
}

async function ShopFrame({ children }: { children: ReactNode }) {
  const [types, themes] = await Promise.all([getCategoryTree(), getThemes()]);
  return (
    <>
      <main className="site-main" id="main">
        {children}
      </main>
      <ShopFooter types={types ?? []} themes={themes ?? []} />
    </>
  );
}

export default async function ShopLayout({ children }: { children: React.ReactNode }) {
  const [types, themes] = await Promise.all([getCategoryTree(), getThemes()]);
  return (
    <>
      <PostHogRecorder />
      <OrnamentDefs />
      <a className="skip-link" href="#main">
        پرش به محتوای اصلی
      </a>
      <ShopHeader types={types ?? []} themes={themes ?? []} />
      <Suspense fallback={<StorefrontFallback />}>
        <ShopFrame>{children}</ShopFrame>
      </Suspense>
    </>
  );
}
