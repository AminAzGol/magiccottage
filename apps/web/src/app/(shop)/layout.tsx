import { PostHogRecorder } from "@/components/PostHogRecorder";
import { OrnamentDefs } from "@/components/OrnamentDefs";
import { ShopFooter } from "@/components/ShopFooter";
import { ShopHeader } from "@/components/ShopHeader";

export default function ShopLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <PostHogRecorder />
      <OrnamentDefs />
      <a className="skip-link" href="#main">
        پرش به محتوای اصلی
      </a>
      <ShopHeader />
      <main className="site-main" id="main">
        {children}
      </main>
      <ShopFooter />
    </>
  );
}
