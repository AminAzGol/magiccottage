"use client";

import { useEffect, useLayoutEffect } from "react";
import { usePathname } from "next/navigation";
import { encodeSitePath, formatNumberFa, THEME_KIND_LABELS, THEME_KINDS } from "@magic-cottage/shared";
import { BasketIcon } from "./Icons";
import { NavLink } from "./NavLink";
import { ShopChipIcon } from "./ShopChipIcons";
import { ShopWordmark } from "./ShopWordmark";
import { readStoredCartCount } from "../lib/cart-badge-boot";
import { useCart, useCartReady } from "../lib/cart";
import type { Category, ThemeCard } from "../lib/types";

function closeSiblingMenus(current: HTMLDetailsElement) {
  current.parentElement?.querySelectorAll("details.shop-menu").forEach((node) => {
    if (node !== current) (node as HTMLDetailsElement).open = false;
  });
}

function shelfCount(item: Category) {
  return item._count?.primaryProducts ?? item._count?.products ?? 0;
}

function MenuMark({ name }: { name: string }) {
  return (
    <span className="shop-menu-mark" aria-hidden="true">
      {name.trim().slice(0, 1)}
    </span>
  );
}

export function ShopHeader({ types = [], themes = [] }: { types?: Category[]; themes?: ThemeCard[] }) {
  const count = useCart((s) => s.items.reduce((sum, item) => sum + (item.kind === "STANDARD" ? item.quantity : 1), 0));
  const ready = useCartReady();
  const pathname = usePathname();
  const navTypes = types.filter((item) => item.showInNav !== false);
  const navThemes = themes.filter((theme) => theme.showInNav !== false);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: "instant" });
  }, [pathname]);

  useLayoutEffect(() => {
    const root = document.documentElement;
    if (root.dataset.cartReady) return;
    const boot = readStoredCartCount();
    if (boot.count > 0) {
      root.dataset.cartCount = String(boot.count);
      root.style.setProperty("--cart-badge", JSON.stringify(boot.label));
    }
  }, []);

  useLayoutEffect(() => {
    if (!ready) return;
    const root = document.documentElement;
    root.dataset.cartReady = "1";
    if (count > 0) {
      root.dataset.cartCount = String(count);
      root.style.setProperty("--cart-badge", JSON.stringify(formatNumberFa(count)));
    } else {
      delete root.dataset.cartCount;
      root.style.removeProperty("--cart-badge");
    }
  }, [ready, count]);

  return (
    <header className="shop-header">
      <div className="shop-header-inner">
        <NavLink href="/" className="shop-name" end>
          <ShopWordmark />
        </NavLink>
        <nav className="shop-nav-tax" aria-label="خرید بر اساس محصول و تم">
          <details
            className="shop-menu"
            onToggle={(event) => {
              const current = event.currentTarget;
              if (!current.open) return;
              closeSiblingMenus(current);
            }}
          >
            <summary>خرید بر اساس محصول</summary>
            <div className="shop-menu-panel">
              <div className="shop-menu-head">
                <p className="shop-menu-kicker">نوع محصول</p>
                <span className="shop-menu-hint">قفسه را انتخاب کنید</span>
              </div>
              <ul className="shop-menu-grid">
                {navTypes.map((item) => {
                  const children = (item.children ?? []).filter((child) => child.showInNav !== false);
                  const total = shelfCount(item);
                  return (
                    <li key={item.id} className="shop-menu-group shop-menu-card">
                      <a href={encodeSitePath(`/shop/${item.slug}`)}>
                        <MenuMark name={item.name} />
                        <span className="shop-menu-label">{item.name}</span>
                        {total > 0 ? <small>{formatNumberFa(total)}</small> : null}
                      </a>
                      {children.length ? (
                        <ul>
                          {children.map((child) => {
                            const childCount = child._count?.subcategoryProducts ?? child._count?.products ?? 0;
                            return (
                              <li key={child.id}>
                                <a href={encodeSitePath(`/shop/${item.slug}/${child.slug}`)}>
                                  <span>{child.name}</span>
                                  {childCount > 0 ? <small>{formatNumberFa(childCount)}</small> : null}
                                </a>
                              </li>
                            );
                          })}
                        </ul>
                      ) : null}
                    </li>
                  );
                })}
              </ul>
            </div>
          </details>
          <details
            className="shop-menu"
            onToggle={(event) => {
              const current = event.currentTarget;
              if (!current.open) return;
              closeSiblingMenus(current);
            }}
          >
            <summary>خرید بر اساس فرنچایز / تم</summary>
            <div className="shop-menu-panel">
              {THEME_KINDS.map((kind) => {
                const group = navThemes.filter((theme) => theme.kind === kind);
                if (!group.length) return null;
                return (
                  <div key={kind} className="shop-menu-theme-group">
                    <p className="shop-menu-kicker">{THEME_KIND_LABELS[kind]}</p>
                    <ul className="shop-menu-theme-list">
                      {group.map((theme) => {
                        const total = theme._count?.products ?? 0;
                        return (
                          <li key={theme.id} className="shop-menu-card">
                            <a href={encodeSitePath(`/theme/${theme.slug}`)}>
                              <MenuMark name={theme.name} />
                              <span className="shop-menu-label">{theme.name}</span>
                              {total > 0 ? <small>{formatNumberFa(total)}</small> : null}
                            </a>
                          </li>
                        );
                      })}
                    </ul>
                  </div>
                );
              })}
            </div>
          </details>
        </nav>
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
              const href = encodeSitePath(`/theme/${theme.slug}`);
              const active = pathname === href || pathname.startsWith(`${href}/`);
              return (
                <a key={theme.id} href={href} className={`shop-chip${active ? " is-active" : ""}`}>
                  <ShopChipIcon slug={theme.slug} kind="theme" />
                  {theme.name}
                </a>
              );
            })}
          </div>
        </div>
        <NavLink href="/cart" className="basket-link">
          <BasketIcon />
          <span className="basket-text">سبد حصیری</span>
          {ready && count > 0 ? (
            <span className="basket-count">
              {formatNumberFa(count)}
              <span className="sr-only"> کالا در سبد</span>
            </span>
          ) : null}
        </NavLink>
      </div>
    </header>
  );
}
