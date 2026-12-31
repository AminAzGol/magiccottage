import { canonicalMugThemeSlug, isMugThemeSlug } from "@magic-cottage/shared";

/** Mug listing slug for a theme, when that theme also has a mug page. */
export function mugSubcategoryForTheme(themeSlug: string): string | null {
  return isMugThemeSlug(themeSlug) ? themeSlug : null;
}

export function isMugShopPath(pathname: string): boolean {
  return pathname === "/shop/mugs" || pathname.startsWith("/shop/mugs/");
}

/** Theme chip target: mug listing when browsing mugs, otherwise the theme hub. */
export function themeChipHref(themeSlug: string, pathname: string): string {
  const mugTheme = mugSubcategoryForTheme(themeSlug);
  if (mugTheme && isMugShopPath(pathname)) return `/shop/mugs/${mugTheme}`;
  return `/theme/${themeSlug}`;
}

export function themeChipIsActive(themeSlug: string, pathname: string): boolean {
  const href = themeChipHref(themeSlug, pathname);
  if (pathname === href || pathname.startsWith(`${href}/`)) return true;
  const mugTheme = mugSubcategoryForTheme(themeSlug);
  if (!mugTheme) return false;
  if (pathname === `/shop/mugs/${mugTheme}`) return true;
  const legacy = pathname.match(/^\/shop\/mugs\/([^/]+)$/)?.[1];
  return Boolean(legacy && canonicalMugThemeSlug(legacy) === mugTheme);
}
