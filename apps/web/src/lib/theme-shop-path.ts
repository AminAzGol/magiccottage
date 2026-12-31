/** Mug subcategory slug for a theme, when that theme has a mug shelf. */
export const MUG_SUBCATEGORY_FROM_THEME: Record<string, string> = {
  "harry-potter": "harry-potter",
  "halloween-gothic": "halloween",
  "anime-ghibli": "anime",
  christmas: "christmas",
  "movies-games": "movies-games",
  "cottagecore-nature": "fantasy-nature",
};

export function mugSubcategoryForTheme(themeSlug: string): string | null {
  return MUG_SUBCATEGORY_FROM_THEME[themeSlug] ?? null;
}

export function isMugShopPath(pathname: string): boolean {
  return pathname === "/shop/mugs" || pathname.startsWith("/shop/mugs/");
}

/** Theme chip target: mug subcategory when browsing mugs, otherwise the theme hub. */
export function themeChipHref(themeSlug: string, pathname: string): string {
  const subcategory = mugSubcategoryForTheme(themeSlug);
  if (subcategory && isMugShopPath(pathname)) return `/shop/mugs/${subcategory}`;
  return `/theme/${themeSlug}`;
}

export function themeChipIsActive(themeSlug: string, pathname: string): boolean {
  const href = themeChipHref(themeSlug, pathname);
  if (pathname === href || pathname.startsWith(`${href}/`)) return true;
  const subcategory = mugSubcategoryForTheme(themeSlug);
  return Boolean(subcategory && pathname === `/shop/mugs/${subcategory}`);
}
