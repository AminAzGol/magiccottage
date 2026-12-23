import { redirectMissingPage } from "@/lib/missing-page";

export const dynamic = "force-dynamic";

/** Unmatched storefront paths redirect home with a real 307, before any 404 render. */
export default function MissingPathPage() {
  redirectMissingPage();
}
