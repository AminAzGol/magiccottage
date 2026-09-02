"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { formatNumberFa } from "@magic-cottage/shared";
import { BasketIcon } from "./Icons";
import { NavLink } from "./NavLink";
import { ShopWordmark } from "./ShopWordmark";
import { useCart, useCartReady } from "../lib/cart";

const links = [
  { href: "/", label: "خانه" },
  { href: "/shop", label: "فروشگاه" },
  { href: "/about", label: "درباره ما" },
  { href: "/track", label: "سفارش من" },
];

export function ShopHeader() {
  const count = useCart((s) => s.items.reduce((sum, item) => sum + (item.kind === "STANDARD" ? item.quantity : 1), 0));
  const ready = useCartReady();
  const pathname = usePathname();

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: "instant" });
  }, [pathname]);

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
