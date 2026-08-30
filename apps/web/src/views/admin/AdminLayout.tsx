"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { OrnamentDefs } from "../../components/OrnamentDefs";
import { NavLink } from "../../components/NavLink";
import { clearAdminToken, getAdminToken } from "../../lib/api";

export function AdminLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const [allowed, setAllowed] = useState(false);

  useEffect(() => {
    if (!getAdminToken()) {
      router.replace("/admin/login");
      return;
    }
    setAllowed(true);
  }, [router]);

  if (!allowed) return null;

  return (
    <>
      <OrnamentDefs />
      <header className="site-header">
        <span className="shop-name">دفتر کلبه</span>
        <nav>
          <NavLink href="/admin/products">کالاها</NavLink>
          <NavLink href="/admin/categories">دسته‌ها</NavLink>
          <NavLink href="/admin/tags">برچسب‌ها</NavLink>
          <NavLink href="/admin/shipping">ارسال</NavLink>
          <NavLink href="/admin/orders">سفارش‌ها</NavLink>
          <NavLink href="/">فروشگاه</NavLink>
        </nav>
        <button
          type="button"
          className="wax-seal"
          onClick={() => {
            clearAdminToken();
            router.push("/admin/login");
          }}
        >
          خروج
        </button>
      </header>
      <main className="site-main">{children}</main>
    </>
  );
}
