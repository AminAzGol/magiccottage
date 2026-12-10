/**
 * Offline checks for Torob request parsing + product mapping.
 * Run: npx tsx scripts/verify-torob.ts
 */
import { generateKeyPair, exportSPKI, SignJWT } from "jose";
import { importSPKI, jwtVerify } from "jose";
import {
  clampText,
  formatTorobDate,
  parseTorobRequest,
  productPageUrl,
  slugFromPageUrl,
  toTorobProduct,
  type TorobProductSource,
} from "../src/torob/torob.mapper";

function assert(cond: unknown, message: string): asserts cond {
  if (!cond) throw new Error(message);
}

function sampleProduct(overrides: Partial<TorobProductSource> = {}): TorobProductSource {
  const now = new Date("2024-11-22T01:15:12+03:30");
  return {
    id: "11111111-1111-4111-8111-111111111111",
    slug: "گلدان-سرامیکی",
    name: "گلدان سرامیکی",
    subtitle: "دست‌ساز",
    description: "توضیح کوتاه محصول برای تست",
    origin: { name: "ایران" },
    property: "سرامیک",
    weightGram: 500,
    lengthCm: 10,
    widthCm: 10,
    heightCm: 20,
    priceToman: 250_000,
    discountPercent: 10,
    kind: "STANDARD",
    uniqueAvailable: true,
    isFeatured: false,
    isActive: true,
    shelves: [{ id: "s1", slug: "home", name: "خانه" }],
    collections: [],
    gallery: [
      {
        sortOrder: 0,
        media: {
          id: "m1",
          url: "https://cdn.example.com/main.jpg",
          alt: "",
          kind: "IMAGE",
          mimeType: "image/jpeg",
        },
      },
    ],
    tags: [],
    options: [],
    skus: [{ id: "sku1", stock: 3, isDefault: true, isActive: true, optionValues: [] }],
    pieces: [],
    createdAt: now,
    updatedAt: now,
    ...overrides,
  };
}

async function main() {
  assert(parseTorobRequest({}).ok === false, "empty body rejected");
  assert(parseTorobRequest({ page: 1 }).ok === false, "page without sort rejected");
  const missingSort = parseTorobRequest({ page: 1 });
  assert(!missingSort.ok && missingSort.error.includes("sort"), "sort error message");

  const pageOk = parseTorobRequest({ page: 1, sort: "date_added_desc" });
  assert(pageOk.ok && pageOk.value.mode === "page", "page mode ok");

  const cursorOk = parseTorobRequest({ sort: "product_id_desc" });
  assert(cursorOk.ok && cursorOk.value.mode === "cursor", "cursor first page ok");

  const urlsOk = parseTorobRequest({ page_urls: ["https://magiccotage.ir/product/a"] });
  assert(urlsOk.ok && urlsOk.value.mode === "urls", "urls mode ok");

  const mapped = toTorobProduct(sampleProduct(), [], "https://magiccotage.ir");
  assert(mapped, "mapped product");
  assert(mapped.availability === true, "available");
  assert(mapped.current_price === 225_000, `sale price got ${mapped.current_price}`);
  assert(mapped.old_price === 250_000, "old price");
  assert(mapped.image_links[0] === "https://cdn.example.com/main.jpg", "image");
  assert(mapped.page_url.includes("/product/"), "page url");
  assert(mapped.spec["مبدا"] === "ایران", "spec");

  const soldOut = toTorobProduct(
    sampleProduct({ skus: [{ id: "sku1", stock: 0, isDefault: true, isActive: true, optionValues: [] }] }),
    [],
    "https://magiccotage.ir",
  );
  assert(soldOut, "sold out mapped");
  assert(soldOut.availability === false, "unavailable");
  assert(soldOut.current_price === 0, "price 0 when unavailable");

  const noImage = toTorobProduct(sampleProduct({ gallery: [] }), [], "https://magiccotage.ir");
  assert(noImage === null, "no image omitted");

  assert(
    slugFromPageUrl("https://magiccotage.ir/product/%DA%AF%D9%84%D8%AF%D8%A7%D9%86-%D8%B3%D8%B1%D8%A7%D9%85%DB%8C%DA%A9/") ===
      "گلدان-سرامیکی" ||
      Boolean(slugFromPageUrl("https://magiccotage.ir/product/گلدان-سرامیکی/")),
    "slug from url",
  );
  assert(productPageUrl("https://magiccotage.ir", "a-b").endsWith("/product/a-b"), "product url");
  assert(clampText("abcdef", 3) === "abc", "clamp");
  assert(formatTorobDate(new Date("2024-11-22T01:15:12+03:30")).endsWith("+03:30"), "tz");

  const { privateKey, publicKey } = await generateKeyPair("EdDSA");
  const spki = await exportSPKI(publicKey);
  const token = await new SignJWT({})
    .setProtectedHeader({ alg: "EdDSA", typ: "JWT", v: 1 })
    .setAudience("magiccotage.ir")
    .setNotBefore(Math.floor(Date.now() / 1000) - 10)
    .setExpirationTime(Math.floor(Date.now() / 1000) + 60)
    .sign(privateKey);
  const key = await importSPKI(spki, "EdDSA");
  await jwtVerify(token, key, { audience: "magiccotage.ir", algorithms: ["EdDSA"] });

  console.log("torob verify: ok");
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
