"use client";

import type { MouseEvent } from "react";
import Link from "next/link";
import { ShopWordmark } from "./ShopWordmark";
import type { Category, ThemeCard } from "../lib/types";
import { encodeSitePath } from "@magic-cottage/shared";

function zibalTrustUrl() {
  return `https://gateway.zibal.ir/trustMe/${window.location.hostname}`;
}

function openZibalTrust(event: MouseEvent<HTMLAnchorElement>) {
  event.preventDefault();
  window.open(
    zibalTrustUrl(),
    "ZibalTrust",
    "width=450, height=600, scrollbars=no, resizable=no",
  );
}

export function ShopFooter({ types = [], themes = [] }: { types?: Category[]; themes?: ThemeCard[] }) {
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
      <p>اکسوری و سرامیک، هری‌ پاتر، هالویین و کریسمس از قفسه‌های یک کلبهٔ جنگلی.</p>
      <nav className="footer-nav" aria-label="ناوبری پاورقی">
        <Link href="/shop">فروشگاه</Link>
        <Link href="/about">درباره ما</Link>
        <Link href="/articles">مقالات</Link>
        <Link href="/cart">سبد حصیری</Link>
        <Link href="/track">سفارش من</Link>
      </nav>
      {types.length ? (
        <nav className="footer-nav footer-nav--tax" aria-label="انواع محصول">
          {types
            .filter((item) => item.showInNav !== false)
            .map((item) => (
              <a key={item.id} href={encodeSitePath(`/shop/${item.slug}`)}>
                {item.name}
              </a>
            ))}
        </nav>
      ) : null}
      {themes.length ? (
        <nav className="footer-nav footer-nav--tax" aria-label="تم‌ها">
          {themes
            .filter((theme) => theme.showInNav !== false)
            .map((theme) => (
              <a key={theme.id} href={encodeSitePath(`/theme/${theme.slug}`)}>
                {theme.name}
              </a>
            ))}
        </nav>
      ) : null}
      <div className="footer-badges" role="group" aria-label="نمادهای اعتماد">
        <a
          referrerPolicy="origin"
          target="_blank"
          rel="noopener"
          href="https://trustseal.enamad.ir/?id=325601&Code=bFCB8rsZiSbgbGwjTmp0"
        >
          <img
            referrerPolicy="origin"
            src="https://Trustseal.eNamad.ir/logo.aspx?id=325601&Code=bFCB8rsZiSbgbGwjTmp0"
            alt="نماد اعتماد الکترونیکی"
            id="bFCB8rsZiSbgbGwjTmp0"
            width={125}
            height={140}
          />
        </a>
        <a
          href="https://gateway.zibal.ir/trustMe/"
          title="پرداخت آنلاین زیبال"
          target="_blank"
          rel="noopener"
          onClick={openZibalTrust}
        >
          <img
            src="https://zibal.ir/trust/assets/2.png"
            alt="نشان اعتماد زیبال"
            width={109}
            height={152}
          />
        </a>
      </div>
      <p className="footer-note">
        پرداخت از طریق درگاه آنلاین انجام می‌شود؛ پس از پرداخت، وضعیت سفارش را از «سفارش من» ببینید.
      </p>
    </footer>
  );
}
