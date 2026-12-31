import { permanentRedirect, redirect } from "next/navigation";
import { encodeSitePath } from "@magic-cottage/shared";
import { getCategory, lookupRedirect } from "./catalog";

export async function applyConfiguredRedirect(path: string) {
  const hit = await lookupRedirect(path);
  if (!hit) return;
  const href = encodeSitePath(hit.targetPath);
  if (hit.statusCode === 302) redirect(href);
  permanentRedirect(href);
}

/** `/shop/harry-potter` when harry-potter is a subcategory → `/shop/mugs/harry-potter`. */
export async function redirectSubcategoryAtWrongLevel(slug: string) {
  const shelf = await getCategory(slug);
  if (shelf?.kind === "SUBCATEGORY" && shelf.parent?.slug) {
    permanentRedirect(encodeSitePath(`/shop/${shelf.parent.slug}/${shelf.slug}`));
  }
  return shelf;
}
