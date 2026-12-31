import "./regression-dom-shim.ts";
import assert from "node:assert/strict";
import { describe, test } from "node:test";
import {
  citiesOf,
  computeSellPrice,
  createOrderSchema,
  encodeSitePath,
  fieldLabelFa,
  formatIranianMobile,
  formatIssueLine,
  formatJalali,
  formatNumberFa,
  formatToman,
  formatZodIssues,
  isPromotionLive,
  markdownMediaEmbed,
  mediaIdsFromMarkdown,
  normalizeIranianMobile,
  normalizeSlug,
  persianYear,
  productInventoryIssues,
  toLatinDigits,
  toPersianDigits,
  upsertProductSchema,
} from "@magic-cottage/shared";
import { mapPrismaException } from "../src/common/prisma-exception.filter.js";
import { parseCraftingDays } from "../src/settings/crafting.js";
import { formatTorobDate, parseTorobRequest, productPageUrl, slugFromPageUrl } from "../src/torob/torob.mapper.js";
import { matchesQuery } from "../../web/src/lib/admin-search.ts";
import { ApiError, clearAdminToken, clearCustomerToken, formatApiError, getAdminToken, getCustomerToken, setAdminToken, setCustomerToken } from "../../web/src/lib/api.ts";
import { cartCollectionIds, cartLineKey, cartLineQty, cartProductIds, useCart } from "../../web/src/lib/cart.ts";
import { redirectCanonicalSlug } from "../../web/src/lib/canonical-slug.ts";
import { latinDigitFromKey } from "../../web/src/lib/latin-digits-input.ts";
import { coverMedia, coverUrl, listingMedia, videoPreviewSrc } from "../../web/src/lib/media.ts";
import { discountPercent } from "../../web/src/components/Price.tsx";
import { orderAwaitingPayment, orderNeedsPayment } from "../../web/src/components/OrderDetails.tsx";
import { parseShopSearch, shopFilterCount, shopHref, shopProductQuery } from "../../web/src/lib/shop-query.ts";
import { homepageShelfThemes } from "../../web/src/lib/home-shelves.ts";
import { paymentMethodLabel } from "../../web/src/lib/payment-method-label.ts";
import { themeChipHref, themeChipIsActive } from "../../web/src/lib/theme-shop-path.ts";
import { productTileEyebrow } from "../../web/src/lib/tile-eyebrow.ts";

const productId = "00000000-0000-4000-8000-000000000101";
const skuId = "00000000-0000-4000-8000-000000000102";
const pieceId = "00000000-0000-4000-8000-000000000103";
const collectionId = "00000000-0000-4000-8000-000000000104";

describe("pre-oauth shared and shop logic", () => {
  test("iranian mobiles fold 09, +98, 0098, and persian digits", () => {
    assert.equal(normalizeIranianMobile("09121234567"), "09121234567");
    assert.equal(normalizeIranianMobile("+98 912 123 4567"), "09121234567");
    assert.equal(normalizeIranianMobile("00989121234567"), "09121234567");
    assert.equal(normalizeIranianMobile("۰۹۱۲۱۲۳۴۵۶۷"), "09121234567");
    assert.equal(formatIranianMobile("09121234567"), "۰۹۱۲ ۱۲۳ ۴۵۶۷");
  });

  test("iranian mobiles reject short and non-mobile numbers", () => {
    assert.equal(normalizeIranianMobile("02112345678"), null);
    assert.equal(normalizeIranianMobile("0912"), null);
    assert.equal(normalizeIranianMobile("not-a-phone"), null);
    assert.equal(toLatinDigits("۱۲۳"), "123");
    assert.equal(toPersianDigits("123"), "۱۲۳");
  });

  test("toman and jalali formatters stay in the persian locale", () => {
    assert.match(formatToman(890000), /تومان/);
    assert.equal(formatNumberFa(12), toPersianDigits(12));
    assert.match(persianYear(new Date("2026-12-11T00:00:00Z")), /^\d{4}$/);
    assert.match(formatJalali("2026-12-11T00:00:00Z"), /\d|۰|۱/);
  });

  test("slugs fold arabic lookalikes, spaces, and latin case", () => {
    assert.equal(normalizeSlug("  Rabbit Mug  "), "rabbit-mug");
    assert.equal(normalizeSlug("كلكسيون ي"), "کلکسیون-ی");
    assert.equal(normalizeSlug("---"), "");
    assert.equal(encodeSitePath("/product/rabbit-mug"), "/product/rabbit-mug");
    assert.notEqual(encodeSitePath("/product/ماگ"), "/product/ماگ");
  });

  test("sell price applies the product discount and the best live promotion", () => {
    const priced = computeSellPrice({
      baseToman: 100_000,
      discountPercent: 10,
      promotions: [
        { title: "درصد", percent: 5 },
        { title: "مبلغ", amountToman: 20_000 },
      ],
    });
    assert.equal(priced.afterDiscount, 90_000);
    assert.equal(priced.priceToman, 70_000);
    assert.equal(priced.compareAtToman, 100_000);
    assert.equal(priced.promotion?.title, "مبلغ");
  });

  test("a promotion outside its window or turned off does not apply", () => {
    const now = new Date("2026-06-01T00:00:00Z");
    assert.equal(isPromotionLive({ isActive: false }, now), false);
    assert.equal(isPromotionLive({ isActive: true, startsAt: "2026-07-01T00:00:00Z" }, now), false);
    assert.equal(isPromotionLive({ isActive: true, endsAt: "2026-05-01T00:00:00Z" }, now), false);
    assert.equal(isPromotionLive({ isActive: true, startsAt: "2026-05-01T00:00:00Z", endsAt: "2026-07-01T00:00:00Z" }, now), true);
    const plain = computeSellPrice({ baseToman: 50_000 });
    assert.equal(plain.priceToman, 50_000);
    assert.equal(plain.compareAtToman, null);
  });

  test("markdown media tokens are extracted once and can be embedded", () => {
    const id = "11111111-1111-4111-8111-111111111111";
    const markdown = `${markdownMediaEmbed(id, "جلد")} و دوباره ${markdownMediaEmbed(id)}`;
    assert.deepEqual(mediaIdsFromMarkdown(markdown), [id]);
    assert.deepEqual(mediaIdsFromMarkdown("بدون تصویر"), []);
  });

  test("province lookup returns cities and an empty list for an unknown name", () => {
    assert.ok(citiesOf("تهران").includes("تهران"));
    assert.deepEqual(citiesOf("ناموجود"), []);
  });

  test("product inventory rules reject duplicate pieces and option values", () => {
    const pieces = productInventoryIssues({
      kind: "VARIANT",
      pieces: [{ name: "سبز" }, { name: "سبز" }],
    });
    assert.ok(pieces.some((issue) => issue.message.includes("تکراری")));
    const options = productInventoryIssues({
      kind: "STANDARD",
      options: [{ name: "اندازه", values: ["کوچک", "کوچک"] }],
      skus: [{ values: ["کوچک"] }],
    });
    assert.ok(options.some((issue) => issue.path.includes("values")));
    const parsed = upsertProductSchema.safeParse({
      slug: "ok",
      name: "کالا",
      description: "شرح کافی",
      origin: "کارگاه",
      weightGram: 10,
      priceToman: 1000,
      kind: "VARIANT",
    });
    assert.equal(parsed.success, false);
  });

  test("order schema rejects an empty cart and a short address", () => {
    const parsed = createOrderSchema.safeParse({
      fullName: "ن",
      phone: "123",
      province: "",
      city: "",
      addressLine: "کوتاه",
      shippingMethodId: "not-a-uuid",
      items: [],
    });
    assert.equal(parsed.success, false);
    if (!parsed.success) {
      const issues = formatZodIssues(parsed.error.issues);
      assert.ok(issues.length >= 2);
      assert.match(formatIssueLine(issues[0]), /:/);
      assert.equal(fieldLabelFa("phone"), "موبایل");
    }
  });

  test("crafting days accept 1 through 180 and reject blanks", () => {
    assert.equal(parseCraftingDays("30"), 30);
    assert.equal(parseCraftingDays("180"), 180);
    assert.equal(parseCraftingDays("0"), null);
    assert.equal(parseCraftingDays("181"), null);
    assert.equal(parseCraftingDays("12.5"), null);
    assert.equal(parseCraftingDays(""), null);
    assert.equal(parseCraftingDays(null), null);
  });

  test("prisma unique and missing-record errors become shop errors", () => {
    const duplicate = mapPrismaException({ code: "P2002", meta: { target: ["slug"] } });
    assert.equal(duplicate?.getStatus(), 400);
    const missing = mapPrismaException({ code: "P2025" });
    assert.equal(missing?.getStatus(), 404);
    assert.equal(mapPrismaException(new Error("other")), null);
    const badId = new Error("invalid uuid");
    badId.name = "PrismaClientValidationError";
    assert.equal(mapPrismaException(badId)?.getStatus(), 400);
  });

  test("torob request parser accepts a page and rejects an empty or mixed body", () => {
    const page = parseTorobRequest({ page: 1, sort: "date_added_desc" });
    assert.equal(page.ok, true);
    if (page.ok) assert.equal(page.value.mode, "page");
    const empty = parseTorobRequest({});
    assert.equal(empty.ok, false);
    const mixed = parseTorobRequest({ page_urls: ["https://shop.example/product/a"], page: 1 });
    assert.equal(mixed.ok, false);
    assert.equal(parseTorobRequest(null).ok, false);
  });

  test("torob urls keep the product slug and tehran offset", () => {
    const url = productPageUrl("https://magiccottage.ir/", "rabbit-mug");
    assert.equal(url, "https://magiccottage.ir/product/rabbit-mug");
    assert.equal(slugFromPageUrl(url), "rabbit-mug");
    assert.equal(slugFromPageUrl("not a url"), null);
    assert.match(formatTorobDate(new Date("2026-12-11T00:00:00Z")), /\+03:30$/);
  });

  test("shop search keeps defaults and drops the default sort and page from the href", () => {
    const search = parseShopSearch({ q: ["عسل", "ignored"], sort: "", page: undefined });
    assert.equal(search.q, "عسل");
    assert.equal(search.sort, "newest");
    assert.equal(search.page, "1");
    assert.equal(shopHref("/shop", { ...search, q: "" }), "/shop");
    assert.match(shopHref("/shop", search), /^\/shop\?q=/);
    assert.equal(shopFilterCount(search), 1);
    const filtered = shopHref("/shop/tea", { ...search, sort: "price-asc", minPrice: "10", page: "2" });
    assert.match(filtered, /sort=price-asc/);
    assert.match(filtered, /page=2/);
    assert.equal(shopFilterCount({ ...search, tag: "night", minPrice: "1" }, "tea"), 3);
  });

  test("catalog query string forwards the shelf and a page size", () => {
    const query = shopProductQuery({ categorySlug: "tea", q: "ماگ", page: "3" });
    assert.equal(query.get("category"), "tea");
    assert.equal(query.get("q"), "ماگ");
    assert.equal(query.get("page"), "3");
    assert.equal(query.get("pageSize"), "12");
  });

  test("homepage shelves keep only active nav theme hubs", () => {
    const themes = [
      { id: "1", slug: "harry-potter", name: "هری پاتر", kind: "FANDOM" as const, sortOrder: 1, isActive: true, showInNav: true },
      { id: "2", slug: "hidden", name: "پنهان", kind: "FANDOM" as const, sortOrder: 2, isActive: true, showInNav: false },
      { id: "3", slug: "off", name: "خاموش", kind: "OCCASION" as const, sortOrder: 3, isActive: false, showInNav: true },
      { id: "4", slug: "anime", name: "انیمه", kind: "FANDOM" as const, sortOrder: 4, isActive: true, showInNav: true },
    ];
    assert.deepEqual(
      homepageShelfThemes(themes).map((theme) => theme.slug),
      ["harry-potter", "anime"],
    );
    assert.deepEqual(homepageShelfThemes(null), []);
  });

  test("admin order cards name the payment provider and do not guess Zibal when unpaid", () => {
    assert.equal(paymentMethodLabel({ paidAt: "2026-12-31T00:00:00.000Z", paymentProvider: "zibal" }), "زیبال");
    assert.equal(paymentMethodLabel({ paidAt: "2026-12-31T00:00:00.000Z", paymentProvider: "torobpay" }), "ترب‌پی");
    assert.equal(paymentMethodLabel({ paidAt: null, paymentProvider: "torobpay" }), "ترب‌پی · پرداخت نشده");
    assert.equal(paymentMethodLabel({ paidAt: null, paymentProvider: null }), "پرداخت نشده");
    assert.equal(paymentMethodLabel({ paidAt: "2026-12-31T00:00:00.000Z", paymentProvider: "other-gateway" }), "other-gateway");
  });

  test("theme chips open the mug subcategory only while browsing mugs", () => {
    assert.equal(themeChipHref("harry-potter", "/shop"), "/theme/harry-potter");
    assert.equal(themeChipHref("harry-potter", "/shop/mugs"), "/shop/mugs/harry-potter");
    assert.equal(themeChipHref("halloween-gothic", "/shop/mugs"), "/shop/mugs/halloween-gothic");
    assert.equal(themeChipHref("anime-ghibli", "/shop/mugs/harry-potter"), "/shop/mugs/anime-ghibli");
    assert.equal(themeChipHref("cottagecore-nature", "/shop/mugs"), "/shop/mugs/cottagecore-nature");
    assert.equal(themeChipHref("gift-ideas", "/shop/mugs"), "/theme/gift-ideas");
    assert.equal(themeChipHref("harry-potter", "/shop/cups-and-shots"), "/theme/harry-potter");
    assert.equal(themeChipIsActive("harry-potter", "/shop/mugs/harry-potter"), true);
    assert.equal(themeChipIsActive("harry-potter", "/theme/harry-potter"), true);
  });

  test("product tiles hide the active category eyebrow and keep collection names", () => {
    const mug = {
      collection: null,
      shelf: { id: "s", slug: "mugs", name: "ماگ" },
      primaryShelf: { id: "s", slug: "mugs", name: "ماگ" },
      subcategory: { id: "c", slug: "harry-potter", name: "هری پاتر", parentSlug: "mugs" },
    };
    assert.equal(productTileEyebrow(mug), "ماگ");
    assert.equal(productTileEyebrow(mug, ["mugs"]), "");
    assert.equal(productTileEyebrow({ ...mug, collection: { id: "col", slug: "set", name: "ست صبحانه" } }, ["mugs"]), "ست صبحانه");
  });

  test("admin search matches folded case and treats an empty query as everything", () => {
    assert.equal(matchesQuery("  ", "ماگ"), true);
    assert.equal(matchesQuery("MUG", "Rabbit Mug", null), true);
    assert.equal(matchesQuery("شمع", "ماگ", 120), false);
  });

  test("cart keys keep crafted lines apart and quantities stay on standard lines", () => {
    const standard = { kind: "STANDARD" as const, productId, skuId, quantity: 2 };
    const crafted = { ...standard, crafting: true };
    assert.notEqual(cartLineKey(standard), cartLineKey(crafted));
    assert.equal(cartLineQty(standard), 2);
    assert.equal(cartLineQty({ kind: "UNIQUE", productId }), 1);
    assert.deepEqual(cartProductIds([standard, { kind: "COLLECTION", collectionId }]), [productId]);
    assert.deepEqual(cartCollectionIds([{ kind: "COLLECTION", collectionId }, standard]), [collectionId]);
    assert.equal(cartLineKey({ kind: "VARIANT", productId, pieceId }), `v:${pieceId}`);
  });

  test("the cart store merges standard quantities and removes a line at zero", () => {
    useCart.getState().clear();
    const line = { kind: "STANDARD" as const, productId, skuId, quantity: 2 };
    useCart.getState().add(line);
    useCart.getState().add({ ...line, quantity: 3 });
    const key = cartLineKey(line);
    assert.equal(useCart.getState().count(), 5);
    useCart.getState().setQty(key, 4);
    assert.equal(useCart.getState().count(), 4);
    useCart.getState().add({ kind: "UNIQUE", productId });
    useCart.getState().setQty(cartLineKey({ kind: "UNIQUE", productId }), 9);
    assert.equal(useCart.getState().count(), 5);
    useCart.getState().setQty(key, 0);
    useCart.getState().remove(cartLineKey({ kind: "UNIQUE", productId }));
    assert.equal(useCart.getState().count(), 0);
    useCart.getState().clear();
  });

  test("cover helpers prefer a still image and video previews seek the first frame", () => {
    const image = { id: "img", url: "/uploads/a.webp", alt: "", kind: "IMAGE" as const };
    const video = { id: "vid", url: "/uploads/a.mp4", alt: "", kind: "VIDEO" as const };
    assert.equal(listingMedia({ media: [video], images: [image] }).length, 1);
    assert.equal(listingMedia({ images: [image] })[0]?.id, "img");
    assert.equal(listingMedia(null).length, 0);
    assert.equal(coverUrl({ media: [video, image] }), "/uploads/a.webp");
    assert.equal(coverUrl({ imageUrl: "/uploads/legacy.webp" }), "/uploads/legacy.webp");
    assert.equal(coverMedia([]) , null);
    assert.equal(coverMedia({ imageUrl: "/uploads/legacy.webp" })?.kind, "IMAGE");
    assert.equal(videoPreviewSrc("/uploads/a.mp4"), "/uploads/a.mp4#t=0.1");
    assert.equal(videoPreviewSrc("/uploads/a.mp4#t=1"), "/uploads/a.mp4#t=1");
  });

  test("persian digit keys become latin digits and latin keys are left alone", () => {
    assert.equal(latinDigitFromKey("۵"), "5");
    assert.equal(latinDigitFromKey("5"), null);
    assert.equal(latinDigitFromKey("Enter"), null);
  });

  test("price helpers and order payment flags", () => {
    assert.equal(discountPercent(70_000, 100_000), 30);
    assert.equal(discountPercent(100_000, 90_000), 0);
    assert.equal(discountPercent(10, null), 0);
    const awaiting = { status: "AWAITING_PAYMENT", paidAt: null, canPay: true };
    assert.equal(orderNeedsPayment(awaiting as never), true);
    assert.equal(orderAwaitingPayment({ ...awaiting, canPay: false } as never), true);
    assert.equal(orderNeedsPayment({ ...awaiting, canPay: false } as never), false);
    assert.equal(orderNeedsPayment({ status: "PENDING_REVIEW", paidAt: "2026-01-01", canPay: false } as never), false);
  });

  test("admin and customer tokens round-trip through storage and api errors keep field labels", () => {
    setAdminToken("admin-token");
    assert.equal(getAdminToken(), "admin-token");
    clearAdminToken();
    assert.equal(getAdminToken(), null);
    setCustomerToken("customer-token");
    assert.equal(getCustomerToken(), "customer-token");
    clearCustomerToken();
    assert.equal(getCustomerToken(), null);

    const error = new ApiError("fallback", 400, {
      issues: [{ field: "slug", message: "این slug قبلاً استفاده شده" }],
    });
    assert.match(error.message, /slug/);
    assert.equal(formatApiError(error), error.message);
    assert.equal(formatApiError(new Error("nope")), "خطای سرور");
    assert.equal(formatApiError("nope"), "خطای سرور");
  });

  test("a non-canonical product slug redirects and a stored slug does not", () => {
    assert.equal(redirectCanonicalSlug("/product", "rabbit-mug"), "rabbit-mug");
    assert.throws(() => redirectCanonicalSlug("/product", "Rabbit Mug"));
  });
});
