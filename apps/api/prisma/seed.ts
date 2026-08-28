import "dotenv/config";
import { copyFileSync, mkdirSync, existsSync } from "fs";
import { join, resolve } from "path";
import { PrismaClient } from "../src/generated/prisma/client.js";
import { PrismaPg } from "@prisma/adapter-pg";
import * as argon2 from "argon2";

const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL as string });
const prisma = new PrismaClient({ adapter });

const root = resolve(__dirname, "../../..");
const uploads = join(process.cwd(), "uploads");

function copyImage(from: string, name: string): string {
  mkdirSync(uploads, { recursive: true });
  const dest = join(uploads, name);
  if (existsSync(from)) copyFileSync(from, dest);
  return `/uploads/${name}`;
}

async function main() {
  await prisma.orderItem.deleteMany();
  await prisma.order.deleteMany();
  await prisma.productImage.deleteMany();
  await prisma.product.deleteMany();
  await prisma.tag.deleteMany();
  await prisma.category.deleteMany();
  await prisma.shippingMethod.deleteMany();
  await prisma.adminUser.deleteMany();

  const rabbit = copyImage(
    join(root, "assets/Generated Image August 28, 2026 - 7_45PM.png"),
    "rabbit-mug.png",
  );
  const cocoa = copyImage(join(root, "refimages/713b7b4648c5aaed330383d127dcaf67.jpg"), "midnight-cocoa.jpg");
  const felix = copyImage(join(root, "refimages/07391af0777e3c83aa0c629575af7254.jpg"), "felix-felicis.jpg");
  const kitchen = copyImage(join(root, "refimages/d6399aa651c21df8b31b2cfd51a7abc0.jpg"), "herb-kitchen.jpg");
  const library = copyImage(join(root, "refimages/d2226b01b933c97b903181e431e7fbc9.jpg"), "moon-library.jpg");
  const burrow = copyImage(join(root, "refimages/c3f6e85377d6d65f3673aeaf4ad3e830.jpg"), "tree-burrow.jpg");
  const tavern = copyImage(join(root, "refimages/1efd7ff7273f97c816ad110c8fd41d5a.jpg"), "tavern-hearth.jpg");
  const potions = copyImage(join(root, "refimages/7caf3756a53745e2a56317e9dc5fdf8b.jpg"), "potion-sheet.jpg");
  const rabbitAlt = copyImage(
    join(root, "assets/Generated Image August 28, 2026 - 7_44PM.png"),
    "rabbit-mug-alt.png",
  );

  const [tea, cocoaCat, vessels, candles, preserves, herbs] = await Promise.all([
    prisma.category.create({
      data: {
        slug: "tea",
        name: "چای و دمنوش",
        description: "برگ‌ها و گل‌هایی که شب‌های کلبه را گرم می‌کنند",
        sortOrder: 1,
      },
    }),
    prisma.category.create({
      data: {
        slug: "cocoa",
        name: "شکلات و کاکائو",
        description: "نوشیدنی‌های نیمه‌شب و معجون‌های شیرین",
        sortOrder: 2,
      },
    }),
    prisma.category.create({
      data: {
        slug: "vessels",
        name: "ظروف و ماگ",
        description: "فنجان‌ها و کاسه‌هایی با نقش‌های کهن",
        sortOrder: 3,
      },
    }),
    prisma.category.create({
      data: {
        slug: "candles",
        name: "شمع و بخور",
        description: "نور زرد شمع و بوی چوب و صمغ",
        sortOrder: 4,
      },
    }),
    prisma.category.create({
      data: {
        slug: "preserves",
        name: "مربا و عسل",
        description: "شیشه‌های کوچک از باغ و کندو",
        sortOrder: 5,
      },
    }),
    prisma.category.create({
      data: {
        slug: "herbs",
        name: "گیاهان خشک",
        description: "دسته‌های آویخته از سقف آشپزخانه",
        sortOrder: 6,
      },
    }),
  ]);

  const [night, garden, rare, cozy, ritual] = await Promise.all([
    prisma.tag.create({ data: { slug: "night", name: "نیمه‌شب" } }),
    prisma.tag.create({ data: { slug: "garden", name: "باغی" } }),
    prisma.tag.create({ data: { slug: "rare", name: "کمیاب" } }),
    prisma.tag.create({ data: { slug: "cozy", name: "گرم و نرم" } }),
    prisma.tag.create({ data: { slug: "ritual", name: "آیینی" } }),
  ]);

  const products = [
    {
      slug: "rabbit-mug",
      name: "ماگ خرگوش سفید",
      collectionLine: "مجموعه افسون‌زده",
      subtitle: "سفال دست‌ساز · کمیاب",
      description:
        "فنجانی سبز-آبی با قاب زرین و تصویر خرگوشی سفیدپوش. برای چای عصرگاهی کنار پنجرهٔ جنگلی.",
      catalogNo: "۰۰۱",
      origin: "کارگاه کلبه",
      property: "گرم‌نگه‌دار",
      weightGram: 380,
      priceToman: 890_000,
      compareAtToman: 1_050_000,
      stock: 8,
      isFeatured: true,
      categoryId: vessels.id,
      tags: [rare, cozy],
      images: [
        { url: rabbit, alt: "ماگ سرامیکی با نقش خرگوش سفید" },
        { url: rabbitAlt, alt: "نمای دیگر ماگ خرگوش" },
      ],
    },
    {
      slug: "midnight-cocoa",
      name: "کاکائوی داغ نیمه‌شب",
      collectionLine: "نوشیدنی‌های مهتابی",
      subtitle: "پودر کاکائو · کمیاب",
      description:
        "مخلوط کاکائوی تیره با دارچین و اندکی فلفل. برای شب‌هایی که جنگل پشت پنجره خاموش است.",
      catalogNo: "۰۰۲",
      origin: "انبار ادویه",
      property: "گرم‌کننده",
      weightGram: 250,
      priceToman: 420_000,
      stock: 20,
      isFeatured: true,
      categoryId: cocoaCat.id,
      tags: [night, ritual],
      images: [{ url: cocoa, alt: "دستور کاکائوی نیمه‌شب" }],
    },
    {
      slug: "felix-brew",
      name: "معجون سعادت",
      collectionLine: "داروخانهٔ کلبه",
      subtitle: "شربت گیاهی · افسانه‌ای",
      description:
        "شربتی طلایی از بهارنارنج و زعفران. شادی نمی‌آورد، اما عصر جمعه را کمی درخشان‌تر می‌کند.",
      catalogNo: "۰۰۳",
      origin: "قفسهٔ شیشه‌ها",
      property: "دلگرم",
      weightGram: 200,
      priceToman: 560_000,
      stock: 12,
      isFeatured: true,
      categoryId: tea.id,
      tags: [rare, ritual],
      images: [{ url: felix, alt: "شیشهٔ معجون سعادت روی پوست کهنه" }],
    },
    {
      slug: "lavender-bundles",
      name: "دستهٔ اسطوخودوس",
      collectionLine: "سقف آشپزخانه",
      subtitle: "گیاه خشک · معمولی",
      description: "دسته‌های بنفش که از تیرک چوبی آویخته‌اند. برای کمد لباس و خواب آرام.",
      catalogNo: "۰۰۴",
      origin: "باغ پشتی",
      property: "آرام‌بخش",
      weightGram: 80,
      priceToman: 185_000,
      stock: 30,
      isFeatured: false,
      categoryId: herbs.id,
      tags: [garden, cozy],
      images: [{ url: kitchen, alt: "آشپزخانه با دسته‌های گیاه خشک" }],
    },
    {
      slug: "forest-chamomile",
      name: "دمنوش بابونهٔ جنگلی",
      collectionLine: "چای‌های عصرگاهی",
      subtitle: "گل خشک · معمولی",
      description: "گل‌های ریز بابونه با اندکی بهارنارنج. مناسب شب‌های بلند زمستان.",
      catalogNo: "۰۰۵",
      origin: "چمنزار شمالی",
      property: "خواب‌آور ملایم",
      weightGram: 60,
      priceToman: 210_000,
      stock: 24,
      isFeatured: false,
      categoryId: tea.id,
      tags: [garden, cozy],
      images: [{ url: burrow, alt: "کلبهٔ گرم زیر ریشهٔ درخت" }],
    },
    {
      slug: "hearth-candle",
      name: "شمع اجاق",
      collectionLine: "نور کلبه",
      subtitle: "موم زنبور · کمیاب",
      description: "شمعی از موم زنبور با بوی چوب سوخته و پوست پرتقال. شعلهٔ کوتاه و پایدار.",
      catalogNo: "۰۰۶",
      origin: "کندوی باغ",
      property: "روشنایی گرم",
      weightGram: 320,
      priceToman: 340_000,
      stock: 16,
      isFeatured: true,
      categoryId: candles.id,
      tags: [cozy, night],
      images: [{ url: tavern, alt: "اجاق گرم مهمانخانه" }],
    },
    {
      slug: "library-incense",
      name: "بخور کتابخانه",
      collectionLine: "قفسهٔ مهتاب",
      subtitle: "صمغ و چوب · کمیاب",
      description: "چوب‌های نازک با بوی کاغذ کهنه، سرو و وانیل. برای شب مطالعه.",
      catalogNo: "۰۰۷",
      origin: "کتابخانهٔ درختی",
      property: "خوشبو",
      weightGram: 90,
      priceToman: 275_000,
      stock: 18,
      isFeatured: false,
      categoryId: candles.id,
      tags: [night, ritual],
      images: [{ url: library, alt: "کتابخانهٔ گرم زیر نور ماه" }],
    },
    {
      slug: "wildflower-honey",
      name: "عسل گل‌های وحشی",
      collectionLine: "کندوی پنهان",
      subtitle: "عسل خام · کمیاب",
      description: "عسلی تیره از گل‌های حاشیهٔ جنگل. در قاشق چوبی سرو شود.",
      catalogNo: "۰۰۸",
      origin: "کندوی پیر",
      property: "شیرین و صمغی",
      weightGram: 350,
      priceToman: 480_000,
      stock: 10,
      isFeatured: true,
      categoryId: preserves.id,
      tags: [garden, rare],
      images: [{ url: kitchen, alt: "شیشه‌های عسل و گیاه در آشپزخانه" }],
    },
    {
      slug: "rose-jam",
      name: "مربای گل محمدی",
      collectionLine: "شربت‌خانه",
      subtitle: "مربا · معمولی",
      description: "گلبرگ‌های معطر در شهد کم‌شیرین. برای نان صبح و پنیر کهنه.",
      catalogNo: "۰۰۹",
      origin: "باغ رز",
      property: "عطر گل",
      weightGram: 280,
      priceToman: 295_000,
      stock: 14,
      isFeatured: false,
      categoryId: preserves.id,
      tags: [garden, cozy],
      images: [{ url: potions, alt: "کارت‌های شیشه و معجون" }],
    },
    {
      slug: "moon-tea",
      name: "چای ماه",
      collectionLine: "نوشیدنی‌های مهتابی",
      subtitle: "چای سیاه و گل · کمیاب",
      description: "چای سیاه برگ‌درشت با گل‌گاوزبان و پوست لیمو. رنگ فنجان را کبود می‌کند.",
      catalogNo: "۰۱۰",
      origin: "قفسهٔ مهتاب",
      property: "شب‌بیدار",
      weightGram: 100,
      priceToman: 245_000,
      stock: 22,
      isFeatured: false,
      categoryId: tea.id,
      tags: [night, ritual],
      images: [{ url: library, alt: "قفسه کتاب در نور ماه" }],
    },
    {
      slug: "spice-cocoa-bark",
      name: "شکلات دارچینی",
      collectionLine: "شکلات‌خانه",
      subtitle: "تخته شکلات · معمولی",
      description: "شکلات تلخ هفتاد درصد با دارچین و نمک دریا. خرد کنید در کاکائوی داغ.",
      catalogNo: "۰۱۱",
      origin: "میز شکلات",
      property: "تلخ و گرم",
      weightGram: 120,
      priceToman: 310_000,
      stock: 15,
      isFeatured: false,
      categoryId: cocoaCat.id,
      tags: [night, cozy],
      images: [{ url: cocoa, alt: "کاکائو و شکلات نیمه‌شب" }],
    },
    {
      slug: "stoneware-bowl",
      name: "کاسهٔ سنگی اجاق",
      collectionLine: "مجموعه افسون‌زده",
      subtitle: "سفال · معمولی",
      description: "کاسه‌ای ضخیم برای سوپ عدس و فرنی. لعاب خاکستری با رگه‌های طلایی.",
      catalogNo: "۰۱۲",
      origin: "کارگاه کلبه",
      property: "گرماگیر",
      weightGram: 620,
      priceToman: 640_000,
      stock: 6,
      isFeatured: false,
      categoryId: vessels.id,
      tags: [cozy],
      images: [{ url: tavern, alt: "فضای گرم مهمانخانه" }],
    },
  ];

  for (const product of products) {
    const { tags, images, ...data } = product;
    await prisma.product.create({
      data: {
        ...data,
        tags: { connect: tags.map((tag) => ({ id: tag.id })) },
        images: {
          create: images.map((image, index) => ({
            url: image.url,
            alt: image.alt,
            sortOrder: index,
          })),
        },
      },
    });
  }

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
    data: {
      username,
      passwordHash: await argon2.hash(password),
    },
  });

  console.log("Seed complete. Admin:", username);
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
