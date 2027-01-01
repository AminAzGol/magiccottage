import assert from "node:assert/strict";
import { afterEach, describe, test } from "node:test";
import { canonicalMetadata, canonicalUrl, listingHeading, listingMetadata, listingSeoTitle, productMetadata, productPageDescription, productPageTitle, productTypePhrase, siteUrl } from "../../web/src/lib/seo.ts";
import {
  PRODUCTION_SITE_ORIGIN,
  canonicalHostRedirectUrl,
  canonicalSiteOrigin,
  isPassthroughPath,
  requestHostname,
  requestProtocol,
} from "../../web/src/lib/site-redirect.ts";

const originalSiteUrl = process.env.NEXT_PUBLIC_SITE_URL;

afterEach(() => {
  if (originalSiteUrl === undefined) delete process.env.NEXT_PUBLIC_SITE_URL;
  else process.env.NEXT_PUBLIC_SITE_URL = originalSiteUrl;
});

function headers(init: Record<string, string>) {
  const map = new Map(Object.entries(init).map(([key, value]) => [key.toLowerCase(), value]));
  return { get: (name: string) => map.get(name.toLowerCase()) ?? null };
}

describe("canonical host redirects", () => {
  test("301 targets keep path and query for every production alias", () => {
    const cases = [
      { host: "magiccotage.ir", protocol: "http" as const },
      { host: "www.magiccotage.ir", protocol: "http" as const },
      { host: "www.magiccotage.ir", protocol: "https" as const },
      { host: "magiccottage.ir", protocol: "http" as const },
      { host: "magiccottage.ir", protocol: "https" as const },
      { host: "www.magiccottage.ir", protocol: "http" as const },
      { host: "www.magiccottage.ir", protocol: "https" as const },
    ];
    for (const item of cases) {
      assert.equal(
        canonicalHostRedirectUrl({
          host: item.host,
          protocol: item.protocol,
          pathname: "/shop",
          search: "?q=mug",
          siteOrigin: PRODUCTION_SITE_ORIGIN,
        }),
        "https://magiccotage.ir/shop?q=mug",
      );
    }
  });

  test("the canonical https apex is left alone", () => {
    assert.equal(
      canonicalHostRedirectUrl({
        host: "magiccotage.ir",
        protocol: "https",
        pathname: "/product/rabbit-mug",
        search: "",
        siteOrigin: PRODUCTION_SITE_ORIGIN,
      }),
      null,
    );
  });

  test("staging and localhost never redirect to production", () => {
    for (const host of ["staging.magiccottage.ir", "localhost", "127.0.0.1", "localhost:5173"]) {
      assert.equal(
        canonicalHostRedirectUrl({
          host,
          protocol: "http",
          pathname: "/shop",
          search: "?q=mug",
          siteOrigin: PRODUCTION_SITE_ORIGIN,
        }),
        null,
      );
    }
    assert.equal(
      canonicalHostRedirectUrl({
        host: "www.magiccotage.ir",
        protocol: "https",
        pathname: "/",
        siteOrigin: "https://staging.magiccottage.ir",
      }),
      null,
    );
  });

  test("forwarded https proto wins over an internal http URL", () => {
    const incoming = headers({
      host: "magiccotage.ir",
      "x-forwarded-proto": "https",
      "x-forwarded-host": "magiccotage.ir",
    });
    assert.equal(requestHostname(incoming, "localhost:5173"), "magiccotage.ir");
    assert.equal(requestProtocol(incoming, "http:"), "https");
    assert.equal(
      canonicalHostRedirectUrl({
        host: requestHostname(incoming),
        protocol: requestProtocol(incoming, "http:"),
        pathname: "/",
        siteOrigin: PRODUCTION_SITE_ORIGIN,
      }),
      null,
    );
  });

  test("cf-visitor and forwarded headers also report the client protocol", () => {
    assert.equal(requestProtocol(headers({ "cf-visitor": '{"scheme":"https"}' }), "http:"), "https");
    assert.equal(requestProtocol(headers({ forwarded: "for=1.2.3.4;proto=https" }), "http:"), "https");
    assert.equal(requestProtocol(headers({ host: "magiccotage.ir" }), "http:"), "http");
  });
});

describe("404 passthrough paths", () => {
  test("assets, crawl files, and API mounts are not storefront 404s", () => {
    for (const path of [
      "/_next/static/chunk.js",
      "/_next/image",
      "/favicon.ico",
      "/robots.txt",
      "/sitemap.xml",
      "/api/products",
      "/oauth/authorize",
      "/.well-known/oauth-authorization-server",
      "/mcp",
      "/torob_api/v1",
    ]) {
      assert.equal(isPassthroughPath(path), true, path);
    }
    assert.equal(isPassthroughPath("/this-page-does-not-exist"), false);
    assert.equal(isPassthroughPath("/product/missing"), false);
  });
});

describe("canonical metadata and crawl files", () => {
  test("production fallbacks use https://magiccotage.ir", () => {
    delete process.env.NEXT_PUBLIC_SITE_URL;
    assert.equal(canonicalSiteOrigin(""), PRODUCTION_SITE_ORIGIN);
    assert.equal(siteUrl(), "https://magiccotage.ir");
    assert.equal(canonicalUrl("/shop"), "https://magiccotage.ir/shop");
    assert.deepEqual(canonicalMetadata("/shop").alternates, { canonical: "https://magiccotage.ir/shop" });
    assert.equal(canonicalMetadata("/shop").openGraph?.url, "https://magiccotage.ir/shop");
    assert.equal(productTypePhrase("ماگ فانتزی", "سرامیکی"), "ماگ فانتزی سرامیکی");
    assert.equal(productTypePhrase("ماگ فانتزی", "ماگ سرامیکی"), "ماگ فانتزی سرامیکی");
    assert.equal(productPageTitle("ماگ کریتوس", "ماگ سرامیکی", "ماگ فانتزی"), "ماگ کریتوس — ماگ فانتزی سرامیکی");
    assert.equal(productPageTitle("ماگ تایتان دیواری", "سرامیکی", "ماگ فانتزی"), "ماگ تایتان دیواری — ماگ فانتزی سرامیکی");
    assert.equal(productPageTitle("شات نقاشی", "سرامیکی", "فنجان و شات"), "شات نقاشی — فنجان و شات سرامیکی");
    const longName = "ماگ دست‌ساز با نام خیلی طولانی که خودش از سقف عنوان نتایج جستجو رد می‌شود";
    assert.equal(productPageTitle(longName, "سرامیکی", "ماگ فانتزی"), longName);
    const description = productPageDescription({
      name: "شات نقاشی",
      subtitle: "سرامیکی",
      description: "می‌گن هر شات یه معجون کوچیکه که از دل یک دنیای خیالی بیرون اومده؛ هرکدوم با نقش و نگاری متفاوت و قصه‌ای مخصوص خودش.",
    });
    assert.match(description, /^سرامیکی /);
    assert.ok(description.length <= 160);
    assert.doesNotMatch(description, /هری‌ پاتر، هالویین، کریسمس/);
    const metadata = productMetadata({
      path: "/product/شات-نقاشی",
      name: "شات نقاشی",
      subtitle: "سرامیکی",
      description: "قصهٔ شات",
      typeName: "فنجان و شات",
    });
    assert.equal(metadata.title, "شات نقاشی — فنجان و شات سرامیکی");
    assert.equal(metadata.description, "سرامیکی قصهٔ شات");
    assert.equal(metadata.openGraph?.title, metadata.title);
    assert.equal(metadata.openGraph?.description, metadata.description);
    assert.equal(metadata.alternates?.canonical, canonicalUrl("/product/شات-نقاشی"));
    assert.equal(listingHeading({ name: "ماگ فانتزی", h1: "ماگ فانتزی سرامیکی" }), "ماگ فانتزی سرامیکی");
    assert.equal(listingHeading({ name: "ماگ فانتزی", h1: "" }), "ماگ فانتزی");
    assert.equal(listingSeoTitle({ name: "ماگ فانتزی", h1: "ماگ فانتزی سرامیکی", seoTitle: "" }), "ماگ فانتزی سرامیکی");
    assert.equal(listingSeoTitle({ name: "هری پاتر", h1: "", seoTitle: "ماگ فانتزی سرامیکی هری پاتر" }), "ماگ فانتزی سرامیکی هری پاتر");
    const listing = listingMetadata({
      path: "/shop/mugs",
      search: { q: "", tag: "", craft: "", sort: "newest", page: "1", minPrice: "", maxPrice: "", inStock: "", theme: "" },
      title: "ماگ فانتزی سرامیکی",
      description: "ماگ دست‌ساز",
    });
    assert.equal(listing.title, "ماگ فانتزی سرامیکی");
    assert.equal(listing.openGraph?.title, "ماگ فانتزی سرامیکی");
    assert.equal(listing.openGraph?.description, "ماگ دست‌ساز");
    assert.equal(`${siteUrl()}/sitemap.xml`, "https://magiccotage.ir/sitemap.xml");
    assert.equal(`${siteUrl()}/robots.txt`, "https://magiccotage.ir/robots.txt");
  });

  test("staging keeps NEXT_PUBLIC_SITE_URL and two-t API hosts stay untouched", () => {
    process.env.NEXT_PUBLIC_SITE_URL = "https://staging.magiccottage.ir";
    assert.equal(siteUrl(), "https://staging.magiccottage.ir");
    assert.equal(canonicalUrl("/"), "https://staging.magiccottage.ir/");
    assert.equal(`${siteUrl()}/sitemap.xml`, "https://staging.magiccottage.ir/sitemap.xml");
    assert.equal(PRODUCTION_SITE_ORIGIN.includes("magiccottage.ir"), false);
  });
});
