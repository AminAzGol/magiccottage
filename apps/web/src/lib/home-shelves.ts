import type { ThemeCard } from "./types";

const HOMEPAGE_SHELF_LIMIT = 6;

/** Homepage «قفسه‌ها» tiles: active fandom/theme hubs only, never product types or legacy shelves. */
export function homepageShelfThemes(themes: ThemeCard[] | null | undefined, limit = HOMEPAGE_SHELF_LIMIT): ThemeCard[] {
  if (!themes?.length) return [];
  return themes
    .filter((theme) => theme.isActive !== false && theme.showInNav !== false)
    .slice(0, limit);
}
