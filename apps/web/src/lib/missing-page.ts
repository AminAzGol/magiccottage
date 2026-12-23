import { redirect } from "next/navigation";

/**
 * Missing storefront URLs go to `/`.
 * Use a temporary redirect (`redirect()` → 307): the slug is absent now, but it
 * may exist later, and a cached 301/308 would keep sending visitors home.
 */
export function redirectMissingPage(): never {
  redirect("/");
}
