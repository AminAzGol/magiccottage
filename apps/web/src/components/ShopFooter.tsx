import Link from "next/link";
import { ShopWordmark } from "./ShopWordmark";

export function ShopFooter() {
  return (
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
      <p className="footer-name">
        <ShopWordmark />
      </p>
      <p>چای، شمع، ماگ و مرباهایی از قفسه‌های یک کلبهٔ جنگلی.</p>
      <nav className="footer-nav" aria-label="ناوبری پاورقی">
        <Link href="/shop">فروشگاه</Link>
        <Link href="/about">درباره ما</Link>
        <Link href="/articles">مقالات</Link>
        <Link href="/cart">سبد حصیری</Link>
        <Link href="/track">سفارش من</Link>
      </nav>
      <p className="footer-note">
        پرداخت آنلاین نداریم؛ سفارش ثبت می‌شود و برای هماهنگی پرداخت با شما تماس می‌گیریم.
      </p>
    </footer>
  );
}
