"use client";

import type { MouseEvent } from "react";
import Link from "next/link";
import { ShopWordmark } from "./ShopWordmark";

const SAMANDEHI_VERIFY =
  "https://logo.samandehi.ir/Verify.aspx?id=344348&p=xlaoaodsaodsxlaoaodsmcsi";

function openSamandehi(event: MouseEvent<HTMLAnchorElement>) {
  event.preventDefault();
  window.open(
    SAMANDEHI_VERIFY,
    "Popup",
    "toolbar=no, scrollbars=no, location=no, statusbar=no, menubar=no, resizable=0, width=450, height=630, top=30",
  );
}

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
          />
        </a>
        <a
          referrerPolicy="origin"
          href={SAMANDEHI_VERIFY}
          target="Popup"
          rel="noopener"
          onClick={openSamandehi}
        >
          <img
            referrerPolicy="origin"
            id="rgvjwlaowlaorgvjwlaooeuk"
            alt="لوگوی ساماندهی"
            src="https://logo.samandehi.ir/logo.aspx?id=344348&p=qftishwlshwlqftishwlaqgw"
          />
        </a>
      </div>
      <p className="footer-note">
        پرداخت آنلاین نداریم؛ سفارش ثبت می‌شود و برای هماهنگی پرداخت با شما تماس می‌گیریم.
      </p>
    </footer>
  );
}
