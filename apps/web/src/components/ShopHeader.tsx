"use client";

import { useEffect, useLayoutEffect } from "react";
import { usePathname } from "next/navigation";
import { formatNumberFa } from "@magic-cottage/shared";
import { BasketIcon } from "./Icons";
import { NavLink } from "./NavLink";
import { ShopWordmark } from "./ShopWordmark";
import { readStoredCartCount } from "../lib/cart-badge-boot";
import { useCart, useCartReady } from "../lib/cart";
import type { Category, ThemeCard } from "../lib/types";
import { encodeSitePath } from "@magic-cottage/shared";

const links = [
  { href: "/", label: "خانه" },
  { href: "/shop", label: "فروشگاه" },
  { href: "/about", label: "درباره ما" },
  { href: "/track", label: "سفارش من" },
];

export function ShopHeader({ types = [], themes = [] }: { types?: Category[]; themes?: ThemeCard[] }) {
  const count = useCart((s) => s.items.reduce((sum, item) => sum + (item.kind === "STANDARD" ? item.quantity : 1), 0));
  const ready = useCartReady();
  const pathname = usePathname();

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
        <nav className="shop-nav" aria-label="ناوبری اصلی">
          {links.map((link) => (
            <NavLink key={link.href} href={link.href} end={link.href === "/"}>
              {link.label}
            </NavLink>
          ))}
        </nav>
        <nav className="shop-nav-tax" aria-label="خرید بر اساس محصول و تم">
          <details
            className="shop-menu"
            onToggle={(event) => {
              const current = event.currentTarget;
              if (!current.open) return;
              current.parentElement?.querySelectorAll("details.shop-menu").forEach((node) => {
                if (node !== current) (node as HTMLDetailsElement).open = false;
              });
            }}
          >
            <summary>خرید بر اساس محصول</summary>
            <ul>
              {types
                .filter((item) => item.showInNav !== false)
                .map((item) => (
                  <li key={item.id}>
                    <a href={encodeSitePath(`/shop/${item.slug}`)}>{item.name}</a>
                    {item.children?.length ? (
                      <ul>
                        {item.children
                          .filter((child) => child.showInNav !== false)
                          .map((child) => (
                            <li key={child.id}>
                              <a href={encodeSitePath(`/shop/${item.slug}/${child.slug}`)}>{child.name}</a>
                            </li>
                          ))}
                      </ul>
                    ) : null}
                  </li>
                ))}
            </ul>
          </details>
          <details
            className="shop-menu"
            onToggle={(event) => {
              const current = event.currentTarget;
              if (!current.open) return;
              current.parentElement?.querySelectorAll("details.shop-menu").forEach((node) => {
                if (node !== current) (node as HTMLDetailsElement).open = false;
              });
            }}
          >
            <summary>خرید بر اساس فرنچایز / تم</summary>
            <ul>
              {themes
                .filter((theme) => theme.showInNav !== false)
                .map((theme) => (
                  <li key={theme.id}>
                    <a href={encodeSitePath(`/theme/${theme.slug}`)}>{theme.name}</a>
                  </li>
                ))}
            </ul>
          </details>
        </nav>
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
