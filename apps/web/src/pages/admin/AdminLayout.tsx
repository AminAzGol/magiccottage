import { NavLink, Outlet, useNavigate } from "react-router";
import { OrnamentDefs } from "../../components/OrnamentDefs";
import { clearAdminToken, getAdminToken } from "../../lib/api";
import { useEffect } from "react";

export function AdminLayout() {
  const navigate = useNavigate();
  useEffect(() => {
    if (!getAdminToken()) navigate("/admin/login");
  }, [navigate]);

  return (
    <>
      <OrnamentDefs />
      <header className="site-header">
        <span className="shop-name">دفتر کلبه</span>
        <nav>
          <NavLink to="/admin/products">کالاها</NavLink>
          <NavLink to="/admin/categories">دسته‌ها</NavLink>
          <NavLink to="/admin/tags">برچسب‌ها</NavLink>
          <NavLink to="/admin/shipping">ارسال</NavLink>
          <NavLink to="/admin/orders">سفارش‌ها</NavLink>
          <NavLink to="/">فروشگاه</NavLink>
        </nav>
        <button
          type="button"
          className="wax-seal"
          onClick={() => {
            clearAdminToken();
            navigate("/admin/login");
          }}
        >
          خروج
        </button>
      </header>
      <main className="site-main">
        <Outlet />
      </main>
    </>
  );
}
