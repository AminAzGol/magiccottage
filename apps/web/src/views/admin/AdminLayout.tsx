"use client";

import { useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { OrnamentDefs } from "../../components/OrnamentDefs";
import { NavLink } from "../../components/NavLink";
import { CloseIcon, MenuIcon } from "../../components/Icons";
import { clearAdminToken, getAdminToken } from "../../lib/api";

const groups = [
  {
    label: "عملیات",
    links: [
      { href: "/admin", label: "آمار", end: true },
      { href: "/admin/products", label: "کالاها" },
      { href: "/admin/categories", label: "قفسه‌ها (به‌زودی حذف می‌شود)" },
      { href: "/admin/themes", label: "تم‌ها" },
      { href: "/admin/collections", label: "مجموعه‌ها" },
      { href: "/admin/articles", label: "مقالات" },
      { href: "/admin/media", label: "رسانه" },
      { href: "/admin/promotions", label: "پروموشن‌ها" },
      { href: "/admin/tags", label: "برچسب‌ها" },
      { href: "/admin/shipping", label: "ارسال" },
      { href: "/admin/orders", label: "سفارش‌ها" },
      { href: "/admin/payments", label: "پرداخت‌ها" },
    ],
  },
  {
    label: "فنی",
    links: [
      { href: "/admin/redirects", label: "تغییرمسیرها" },
      { href: "/admin/sms", label: "پیامک‌ها" },
      { href: "/admin/notifications", label: "اعلان‌ها" },
      { href: "/admin/oauth", label: "برنامه‌های متصل" },
    ],
  },
];

export function AdminLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const [allowed, setAllowed] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    if (!getAdminToken()) {
      router.replace("/admin/login");
      return;
    }
    setAllowed(true);
  }, [router]);

  useEffect(() => {
    setMenuOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!menuOpen) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setMenuOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = previous;
      window.removeEventListener("keydown", onKey);
    };
  }, [menuOpen]);

  if (!allowed) return null;

  return (
    <div className="admin-shell">
      <OrnamentDefs />
      <header className="admin-topbar">
        <button
          type="button"
          className="admin-icon-btn"
          aria-label="منو"
          aria-expanded={menuOpen}
          onClick={() => setMenuOpen(true)}
        >
          <MenuIcon />
        </button>
        <span className="admin-topbar-title">دفتر کلبه</span>
        <button
          type="button"
          className="wax-seal wax-seal--sm"
          onClick={() => {
            clearAdminToken();
            router.push("/admin/login");
          }}
        >
          خروج
        </button>
      </header>
      {menuOpen ? (
        <button type="button" className="admin-drawer-backdrop" aria-label="بستن منو" onClick={() => setMenuOpen(false)} />
      ) : null}
      <aside className={`admin-drawer${menuOpen ? " is-open" : ""}`} aria-hidden={!menuOpen}>
        <div className="admin-drawer-head">
          منو
          <button type="button" className="admin-icon-btn" aria-label="بستن" onClick={() => setMenuOpen(false)}>
            <CloseIcon />
          </button>
        </div>
        <nav>
          {groups.map((group) => (
            <div key={group.label} className="admin-nav-group">
              <p className="admin-nav-group-label">{group.label}</p>
              {group.links.map((link) => (
                <NavLink key={link.href} href={link.href} end={link.end}>
                  {link.label}
                </NavLink>
              ))}
            </div>
          ))}
          <NavLink href="/" end>
            فروشگاه
          </NavLink>
        </nav>
      </aside>
      <main className="admin-main">{children}</main>
    </div>
  );
}
