import { useEffect } from "react";
import { NavLink, Outlet, useLocation } from "react-router";
import { formatNumberFa } from "@magic-cottage/shared";
import { OrnamentDefs } from "./OrnamentDefs";
import { BasketIcon } from "./Icons";
import { useCart } from "../lib/cart";

const links = [
  { to: "/", label: "خانه" },
  { to: "/shop", label: "فروشگاه" },
  { to: "/track", label: "پیگیری سفارش" },
];

export function Layout() {
  const count = useCart((s) => s.items.reduce((sum, item) => sum + item.quantity, 0));
  const { pathname } = useLocation();

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: "instant" });
  }, [pathname]);

  return (
    <>
      <OrnamentDefs />
      <a className="skip-link" href="#main">
        پرش به محتوای اصلی
      </a>
      <header className="shop-header">
        <div className="shop-header-inner">
          <NavLink to="/" className="shop-name" end>
            کلبه همه‌چی فروشی
          </NavLink>
          <nav className="shop-nav" aria-label="ناوبری اصلی">
            {links.map((link) => (
              <NavLink key={link.to} to={link.to} end={link.to === "/"}>
                {link.label}
              </NavLink>
            ))}
          </nav>
          <NavLink to="/cart" className="basket-link">
            <BasketIcon />
            <span className="basket-text">سبد حصیری</span>
            {count > 0 ? (
              <span className="basket-count">
                {formatNumberFa(count)}
                <span className="sr-only"> کالا در سبد</span>
              </span>
            ) : null}
          </NavLink>
        </div>
      </header>
      <main className="site-main" id="main">
        <Outlet />
      </main>
      <footer className="site-footer">
        <div className="footer-flourish" aria-hidden="true">
          <span />
          <svg viewBox="0 0 80 64">
            <g transform="translate(40 34)">
              <use href="#orn-spray-bloom" />
            </g>
          </svg>
          <span />
        </div>
        <p className="footer-name">کلبه همه‌چی فروشی</p>
        <p>چای، شمع، ماگ و مرباهایی از قفسه‌های یک کلبهٔ جنگلی.</p>
        <nav className="footer-nav" aria-label="ناوبری پاورقی">
          <NavLink to="/shop">فروشگاه</NavLink>
          <NavLink to="/cart">سبد حصیری</NavLink>
          <NavLink to="/track">پیگیری سفارش</NavLink>
        </nav>
        <p className="footer-note">
          پرداخت آنلاین نداریم؛ سفارش ثبت می‌شود و برای هماهنگی پرداخت با شما تماس می‌گیریم.
        </p>
      </footer>
    </>
  );
}
