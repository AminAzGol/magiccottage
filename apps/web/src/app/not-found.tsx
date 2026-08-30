import { OrnamentDefs } from "@/components/OrnamentDefs";
import { ShopFooter } from "@/components/ShopFooter";
import { ShopHeader } from "@/components/ShopHeader";
import { NotFoundPage } from "@/views/NotFoundPage";

export default function NotFound() {
  return (
    <>
      <OrnamentDefs />
      <a className="skip-link" href="#main">
        پرش به محتوای اصلی
      </a>
      <ShopHeader />
      <main className="site-main" id="main">
        <NotFoundPage />
      </main>
      <ShopFooter />
    </>
  );
}
