import { NavLink, Outlet } from "react-router";
import { OrnamentDefs } from "./OrnamentDefs";
import { useCart } from "../lib/cart";
import { formatNumberFa } from "@magic-cottage/shared";

const links = [
  { to: "/", label: "خانه" },
  { to: "/shop", label: "فروشگاه" },
  { to: "/track", label: "پیگیری سفارش" },
];

export function Layout() {
  const count = useCart((s) => s.items.reduce((sum, item) => sum + item.quantity, 0));

  return (
    <>
      <OrnamentDefs />
      <header className="site-header">
        <NavLink to="/" className="shop-name">
          کلبه جادویی
        </NavLink>
        <nav>
          {links.map((link) => (
            <NavLink key={link.to} to={link.to} end={link.to === "/"}>
              {link.label}
            </NavLink>
          ))}
        </nav>
        <NavLink to="/cart" className="basket-link">
          سبد حصیری
          {count > 0 ? <span className="basket-count">{formatNumberFa(count)}</span> : null}
        </NavLink>
      </header>
      <main className="site-main">
        <Outlet />
      </main>
      <footer className="site-footer">
        <p>کلبه جادویی — سفارش ثبت می‌شود و برای هماهنگی پرداخت با شما تماس می‌گیریم.</p>
      </footer>
    </>
  );
}
