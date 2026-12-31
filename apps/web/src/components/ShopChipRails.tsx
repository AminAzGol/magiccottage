"use client";

import { usePathname } from "next/navigation";
import { encodeSitePath } from "@magic-cottage/shared";
import { ShopChipIcon } from "./ShopChipIcons";
import { themeChipHref, themeChipIsActive } from "../lib/theme-shop-path";
import type { Category, ThemeCard } from "../lib/types";

export function ShopChipRails({ types = [], themes = [] }: { types?: Category[]; themes?: ThemeCard[] }) {
  const pathname = usePathname();
  const navTypes = types.filter((item) => item.showInNav !== false && item.kind !== "LEGACY_THEME" && item.kind !== "SUBCATEGORY");
  const navThemes = themes.filter((theme) => theme.showInNav !== false);

  return (
    <div className="shop-chip-rails">
      <div className="shop-chip-rail" aria-label="نوع محصول">
        {navTypes.map((item) => {
          const href = encodeSitePath(`/shop/${item.slug}`);
          const active = pathname === href || pathname.startsWith(`${href}/`);
          return (
            <a key={item.id} href={href} className={`shop-chip${active ? " is-active" : ""}`}>
              <ShopChipIcon slug={item.slug} kind="type" />
              {item.name}
            </a>
          );
        })}
      </div>
      <div className="shop-chip-rail shop-chip-rail--themes" aria-label="تم">
        {navThemes.map((theme) => {
          const href = encodeSitePath(themeChipHref(theme.slug, pathname));
          const active = themeChipIsActive(theme.slug, pathname);
          return (
            <a key={theme.id} href={href} className={`shop-chip${active ? " is-active" : ""}`}>
              <ShopChipIcon slug={theme.slug} kind="theme" />
              {theme.name}
            </a>
          );
        })}
      </div>
    </div>
  );
}
