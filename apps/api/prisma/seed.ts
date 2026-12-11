import "dotenv/config";
import { existsSync } from "fs";
import { join, resolve } from "path";
import { PrismaClient } from "../src/generated/prisma/client.js";
import { PrismaPg } from "@prisma/adapter-pg";
import * as argon2 from "argon2";
import { saveOptimizedImage } from "../src/common/optimize-image";

const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL as string });
const prisma = new PrismaClient({ adapter });

const root = resolve(__dirname, "../../..");

async function copyImage(from: string, basename: string): Promise<string> {
  if (!existsSync(from)) return `/uploads/${basename}.webp`;
  return saveOptimizedImage(from, basename);
}

async function main() {
  await prisma.orderItem.deleteMany();
  await prisma.order.deleteMany();
  await prisma.productMedia.deleteMany();
  await prisma.collectionMedia.deleteMany();
  await prisma.shelfMedia.deleteMany();
  await prisma.media.deleteMany();
  await prisma.productPiece.deleteMany();
  await prisma.productSku.deleteMany();
  await prisma.productOptionValue.deleteMany();
  await prisma.productOption.deleteMany();
  await prisma.product.deleteMany();
  await prisma.origin.deleteMany();
  await prisma.promotion.deleteMany();
  await prisma.collection.deleteMany();
  await prisma.tag.deleteMany();
  await prisma.shelf.deleteMany();
  await prisma.shippingMethod.deleteMany();
  await prisma.oauthAuthorizationCode.deleteMany();
  await prisma.oauthGrant.deleteMany();
  await prisma.oauthAuditLog.deleteMany();
  await prisma.oauthClient.deleteMany();
  await prisma.adminUser.deleteMany();
  await prisma.siteSetting.deleteMany();

  const rabbit = await copyImage(
    join(root, "assets/Generated Image August 28, 2026 - 7_45PM.png"),
    "rabbit-mug",
  );
  const cocoa = await copyImage(join(root, "refimages/713b7b4648c5aaed330383d127dcaf67.jpg"), "midnight-cocoa");
  const felix = await copyImage(join(root, "refimages/07391af0777e3c83aa0c629575af7254.jpg"), "felix-felicis");
  const kitchen = await copyImage(join(root, "refimages/d6399aa651c21df8b31b2cfd51a7abc0.jpg"), "herb-kitchen");
  const library = await copyImage(join(root, "refimages/d2226b01b933c97b903181e431e7fbc9.jpg"), "moon-library");
  const burrow = await copyImage(join(root, "refimages/c3f6e85377d6d65f3673aeaf4ad3e830.jpg"), "tree-burrow");
  const tavern = await copyImage(join(root, "refimages/1efd7ff7273f97c816ad110c8fd41d5a.jpg"), "tavern-hearth");
  const potions = await copyImage(join(root, "refimages/7caf3756a23745e2a56317e9dc5fdf8b.jpg"), "potion-sheet");
  const rabbitAlt = await copyImage(
    join(root, "assets/Generated Image August 28, 2026 - 7_44PM.png"),
    "rabbit-mug-alt",
  );

  async function mediaId(url: string, alt: string) {
    const existing = await prisma.media.findUnique({ where: { url } });
    if (existing) return existing.id;
    const row = await prisma.media.create({
      data: { url, alt, kind: "IMAGE", mimeType: "image/webp" },
    });
    return row.id;
  }

  const rabbitMedia = await mediaId(rabbit, "ماگ سرامیکی با نقش خرگوش سفید");
  const rabbitAltMedia = await mediaId(rabbitAlt, "نمای دیگر ماگ خرگوش");
  const cocoaMedia = await mediaId(cocoa, "دستور کاکائوی نیمه‌شب");
  const felixMedia = await mediaId(felix, "شیشهٔ معجون سعادت روی پوست کهنه");
  const kitchenMedia = await mediaId(kitchen, "آشپزخانه با دسته‌های گیاه خشک");
  const libraryMedia = await mediaId(library, "کتابخانهٔ گرم زیر نور ماه");
  const burrowMedia = await mediaId(burrow, "کلبهٔ گرم زیر ریشهٔ درخت");
  const tavernMedia = await mediaId(tavern, "اجاق گرم مهمانخانه");
  const potionsMedia = await mediaId(potions, "کارت‌های شیشه و معجون");

  const [tea, cocoaCat, vessels, candles, preserves, herbs] = await Promise.all([
    prisma.shelf.create({
      data: {
        slug: "tea",
        name: "هری‌ پاتر",
        description: "اکسوری و یادگاری‌های دنیای جادو",
        sortOrder: 1,
        gallery: { create: [{ mediaId: libraryMedia, sortOrder: 0 }] },
      },
    }),
    prisma.shelf.create({
      data: {
        slug: "cocoa",
        name: "شکلات و کاکائو",
        description: "نوشیدنی‌های نیمه‌شب و معجون‌های شیرین",
        sortOrder: 2,
        gallery: { create: [{ mediaId: cocoaMedia, sortOrder: 0 }] },
      },
    }),
    prisma.shelf.create({
      data: {
        slug: "vessels",
        name: "سرامیک",
        description: "ظروف و ماگ‌های سرامیکی با نقش‌های کهن",
        sortOrder: 3,
        gallery: { create: [{ mediaId: rabbitMedia, sortOrder: 0 }] },
      },
    }),
    prisma.shelf.create({
      data: {
        slug: "candles",
        name: "هالویین",
        description: "شمع و اکسوری شب‌های هالویین",
        sortOrder: 4,
        gallery: { create: [{ mediaId: tavernMedia, sortOrder: 0 }] },
      },
    }),
    prisma.shelf.create({
      data: {
        slug: "preserves",
        name: "کریسمس",
        description: "اکسوری و یادگاری‌های کریسمس",
        sortOrder: 5,
        gallery: { create: [{ mediaId: potionsMedia, sortOrder: 0 }] },
      },
    }),
    prisma.shelf.create({
      data: {
        slug: "herbs",
        name: "اکسوری",
        description: "اکسوری‌های کوچک قفسه‌های کلبه",
        sortOrder: 6,
        gallery: { create: [{ mediaId: kitchenMedia, sortOrder: 0 }] },
      },
    }),
  ]);

  const enchanted = await prisma.collection.create({
    data: {
      slug: "enchanted",
      name: "مجموعه افسون‌زده",
      description: "سفال‌های دست‌ساز کارگاه کلبه؛ خرید کل مجموعه با تخفیف.",
      discountPercent: 15,
      sortOrder: 1,
      shelfId: vessels.id,
      gallery: { create: [{ mediaId: rabbitMedia, sortOrder: 0 }] },
    },
  });

  const [night, garden, rare, cozy, ritual] = await Promise.all([
    prisma.tag.create({ data: { slug: "night", name: "نیمه‌شب" } }),
    prisma.tag.create({ data: { slug: "garden", name: "باغی" } }),
    prisma.tag.create({ data: { slug: "rare", name: "کمیاب" } }),
    prisma.tag.create({ data: { slug: "cozy", name: "گرم و نرم" } }),
    prisma.tag.create({ data: { slug: "ritual", name: "آیینی" } }),
  ]);

  async function originId(name: string) {
    const row = await prisma.origin.upsert({
      where: { name },
      create: { name },
      update: {},
    });
    return row.id;
  }

  const rabbitMug = await prisma.product.create({
    data: {
      slug: "rabbit-mug",
      name: "ماگ خرگوش سفید",
      subtitle: "سفال دست‌ساز · چندگونه",
      description:
        "فنجانی سبز-آبی با قاب زرین. هر نسخه لعاب و ترک متفاوتی دارد؛ می‌توانید چند گونه را با هم بردارید.",
      originId: await originId("کارگاه کلبه"),
      property: "گرم‌نگه‌دار",
      weightGram: 380,
      priceToman: 890_000,
      kind: "VARIANT",
      isFeatured: true,
      shelves: { connect: [{ id: vessels.id }] },
      collections: { connect: [{ id: enchanted.id }] },
      tags: { connect: [{ id: rare.id }, { id: cozy.id }] },
      gallery: {
        create: [
          { mediaId: rabbitMedia, sortOrder: 0 },
          { mediaId: rabbitAltMedia, sortOrder: 1 },
        ],
      },
      pieces: {
        create: [
          { name: "نسخهٔ سبز با قاب زرین", imageUrl: rabbit, mediaId: rabbitMedia, isAvailable: true, sortOrder: 0 },
          { name: "نسخهٔ مهتابی با ترک طلا", imageUrl: rabbitAlt, mediaId: rabbitAltMedia, isAvailable: true, sortOrder: 1 },
        ],
      },
    },
  });

  await prisma.product.create({
    data: {
      slug: "stoneware-bowl",
      name: "کاسهٔ سنگی اجاق",
      subtitle: "سفال · تک‌موجودی",
      description: "کاسه‌ای یکتا با لعاب خاکستری و رگه‌های طلایی. فقط همین یک قطعه در کارگاه مانده.",
      originId: await originId("کارگاه کلبه"),
      property: "گرماگیر",
      weightGram: 620,
      priceToman: 640_000,
      kind: "UNIQUE",
      uniqueAvailable: true,
      isFeatured: false,
      shelves: { connect: [{ id: vessels.id }] },
      collections: { connect: [{ id: enchanted.id }] },
      tags: { connect: [{ id: cozy.id }] },
      gallery: { create: [{ mediaId: tavernMedia, sortOrder: 0 }] },
    },
  });

  const hearth = await prisma.product.create({
    data: {
      slug: "hearth-candle",
      name: "شمع اجاق",
      subtitle: "موم زنبور · موجودی‌دار",
      description: "شمعی از موم زنبور با بوی چوب سوخته و پوست پرتقال. در دو اندازه.",
      originId: await originId("کندوی باغ"),
      property: "روشنایی گرم",
      weightGram: 320,
      priceToman: 340_000,
      discountPercent: 10,
      kind: "STANDARD",
      isFeatured: true,
      shelves: { connect: [{ id: candles.id }] },
      tags: { connect: [{ id: cozy.id }, { id: night.id }] },
      gallery: { create: [{ mediaId: tavernMedia, sortOrder: 0 }] },
    },
  });

  const size = await prisma.productOption.create({
    data: {
      productId: hearth.id,
      name: "اندازه",
      sortOrder: 0,
      values: { create: [{ label: "کوچک", sortOrder: 0 }, { label: "بزرگ", sortOrder: 1 }] },
    },
    include: { values: true },
  });
  const small = size.values.find((v) => v.label === "کوچک")!;
  const large = size.values.find((v) => v.label === "بزرگ")!;
  await prisma.productSku.create({
    data: {
      productId: hearth.id,
      stock: 10,
      isDefault: true,
      mediaId: tavernMedia,
      optionValues: { connect: [{ id: small.id }] },
    },
  });
  await prisma.productSku.create({
    data: {
      productId: hearth.id,
      stock: 6,
      isDefault: false,
      mediaId: potionsMedia,
      optionValues: { connect: [{ id: large.id }] },
    },
  });

  const standards: Array<{
    slug: string;
    name: string;
    subtitle: string;
    description: string;
    origin: string;
    property: string;
    weightGram: number;
    priceToman: number;
    discountPercent?: number;
    stock: number;
    isFeatured: boolean;
    shelfId: string;
    tags: { id: string }[];
    mediaIds: string[];
  }> = [
    {
      slug: "midnight-cocoa",
      name: "کاکائوی داغ نیمه‌شب",
      subtitle: "پودر کاکائو · کمیاب",
      description: "مخلوط کاکائوی تیره با دارچین و اندکی فلفل. برای شب‌هایی که جنگل پشت پنجره خاموش است.",
      origin: "انبار ادویه",
      property: "گرم‌کننده",
      weightGram: 250,
      priceToman: 420_000,
      stock: 20,
      isFeatured: true,
      shelfId: cocoaCat.id,
      tags: [night, ritual],
      mediaIds: [cocoaMedia],
    },
    {
      slug: "felix-brew",
      name: "معجون سعادت",
      subtitle: "شربت گیاهی · افسانه‌ای",
      description: "شربتی طلایی از بهارنارنج و زعفران. شادی نمی‌آورد، اما عصر جمعه را کمی درخشان‌تر می‌کند.",
      origin: "قفسهٔ شیشه‌ها",
      property: "دلگرم",
      weightGram: 200,
      priceToman: 560_000,
      stock: 12,
      isFeatured: true,
      shelfId: tea.id,
      tags: [rare, ritual],
      mediaIds: [felixMedia],
    },
    {
      slug: "lavender-bundles",
      name: "دستهٔ اسطوخودوس",
      subtitle: "گیاه خشک · معمولی",
      description: "دسته‌های بنفش که از تیرک چوبی آویخته‌اند. برای کمد لباس و خواب آرام.",
      origin: "باغ پشتی",
      property: "آرام‌بخش",
      weightGram: 80,
      priceToman: 185_000,
      stock: 30,
      isFeatured: false,
      shelfId: herbs.id,
      tags: [garden, cozy],
      mediaIds: [kitchenMedia],
    },
    {
      slug: "forest-chamomile",
      name: "گل بابونهٔ جنگلی",
      subtitle: "گل خشک · معمولی",
      description: "گل‌های ریز بابونه با اندکی بهارنارنج. مناسب شب‌های بلند زمستان.",
      origin: "چمنزار شمالی",
      property: "خواب‌آور ملایم",
      weightGram: 60,
      priceToman: 210_000,
      stock: 24,
      isFeatured: false,
      shelfId: tea.id,
      tags: [garden, cozy],
      mediaIds: [burrowMedia],
    },
    {
      slug: "library-incense",
      name: "عطر کتابخانه",
      subtitle: "صمغ و چوب · کمیاب",
      description: "چوب‌های نازک با بوی کاغذ کهنه، سرو و وانیل. برای شب مطالعه.",
      origin: "کتابخانهٔ درختی",
      property: "خوشبو",
      weightGram: 90,
      priceToman: 275_000,
      stock: 18,
      isFeatured: false,
      shelfId: candles.id,
      tags: [night, ritual],
      mediaIds: [libraryMedia],
    },
    {
      slug: "wildflower-honey",
      name: "عسل گل‌های وحشی",
      subtitle: "عسل خام · کمیاب",
      description: "عسلی تیره از گل‌های حاشیهٔ جنگل. در قاشق چوبی سرو شود.",
      origin: "کندوی پیر",
      property: "شیرین و صمغی",
      weightGram: 350,
      priceToman: 480_000,
      stock: 10,
      isFeatured: true,
      shelfId: preserves.id,
      tags: [garden, rare],
      mediaIds: [kitchenMedia],
    },
    {
      slug: "rose-jam",
      name: "گل محمدی کریسمس",
      subtitle: "اکسوری · معمولی",
      description: "گلبرگ‌های معطر در شهد کم‌شیرین. برای نان صبح و پنیر کهنه.",
      origin: "باغ رز",
      property: "عطر گل",
      weightGram: 280,
      priceToman: 295_000,
      stock: 14,
      isFeatured: false,
      shelfId: preserves.id,
      tags: [garden, cozy],
      mediaIds: [potionsMedia],
    },
    {
      slug: "moon-tea",
      name: "یادگاری ماه",
      subtitle: "اکسوری هری‌ پاتر · کمیاب",
      description: "برگ‌درشت با گل‌گاوزبان و پوست لیمو. رنگ فنجان را کبود می‌کند.",
      origin: "قفسهٔ مهتاب",
      property: "شب‌بیدار",
      weightGram: 100,
      priceToman: 245_000,
      stock: 22,
      isFeatured: false,
      shelfId: tea.id,
      tags: [night, ritual],
      mediaIds: [libraryMedia],
    },
    {
      slug: "spice-cocoa-bark",
      name: "شکلات دارچینی",
      subtitle: "تخته شکلات · معمولی",
      description: "شکلات تلخ هفتاد درصد با دارچین و نمک دریا. خرد کنید در کاکائوی داغ.",
      origin: "میز شکلات",
      property: "تلخ و گرم",
      weightGram: 120,
      priceToman: 310_000,
      stock: 15,
      isFeatured: false,
      shelfId: cocoaCat.id,
      tags: [night, cozy],
      mediaIds: [cocoaMedia],
    },
  ];

  for (const item of standards) {
    const { tags, mediaIds, stock, shelfId, origin, ...data } = item;
    await prisma.product.create({
      data: {
        ...data,
        kind: "STANDARD",
        originId: await originId(origin),
        shelves: { connect: [{ id: shelfId }] },
        tags: { connect: tags.map((tag) => ({ id: tag.id })) },
        gallery: {
          create: mediaIds.map((id, index) => ({ mediaId: id, sortOrder: index })),
        },
        skus: { create: [{ stock, isDefault: true }] },
      },
    });
  }

  await prisma.promotion.create({
    data: { title: "پیشواز پاییز قفسه‌ها", percent: 10, isActive: true, shelfId: vessels.id },
  });
  await prisma.promotion.create({
    data: { title: "جادوی مجموعه", percent: 5, isActive: true, collectionId: enchanted.id },
  });

  await prisma.siteSetting.create({
    data: { key: "home.promoText", value: "۲۰ درصد تخفیف پیشواز پاییز" },
  });

  await prisma.shippingMethod.createMany({
    data: [
      { name: "پست پیشتاز", priceToman: 85_000, estimatedDays: 3, isActive: true },
      { name: "پست سفارشی", priceToman: 55_000, estimatedDays: 6, isActive: true },
      { name: "پیک درون‌شهری", priceToman: 120_000, estimatedDays: 1, isActive: true },
    ],
  });

  const username = process.env.ADMIN_USERNAME ?? "admin";
  const password = process.env.ADMIN_PASSWORD ?? "cottage123";
  await prisma.adminUser.create({
    data: { username, passwordHash: await argon2.hash(password) },
  });

  console.log("Seed complete. Admin:", username, "variant product:", rabbitMug.slug);
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
