/**
 * Idempotent staging catalog taxonomy migration.
 *
 *   npx tsx scripts/migrate-taxonomy.ts --dry-run
 *   npx tsx scripts/migrate-taxonomy.ts --csv-out /tmp/taxonomy.csv
 *   npx tsx scripts/migrate-taxonomy.ts --apply --csv-in /tmp/taxonomy.csv
 *   npx tsx scripts/migrate-taxonomy.ts --apply --activate-legacy-redirects
 *
 * Never run against production. Defaults to dry-run unless --apply is set.
 */
import "dotenv/config";
import { readFileSync, writeFileSync } from "fs";
import { PrismaClient } from "../src/generated/prisma/client.js";
import { PrismaPg } from "@prisma/adapter-pg";

const PRODUCT_TYPES = [
  { slug: "mugs", name: "ماگ فانتزی", sortOrder: 1, isIndexable: true },
  { slug: "cups-and-shots", name: "فنجان و شات", sortOrder: 2, isIndexable: true },
  { slug: "teapots-and-sets", name: "قوری و ست", sortOrder: 3, isIndexable: true },
  { slug: "incense-and-candle-holders", name: "عودسوز و جاشمعی", sortOrder: 4, isIndexable: true },
  { slug: "figurines", name: "مجسمه", sortOrder: 5, isIndexable: false },
  { slug: "planters", name: "گلدان", sortOrder: 6, isIndexable: false },
  { slug: "jewelry", name: "زیورآلات", sortOrder: 7, isIndexable: false },
  { slug: "accessories", name: "اکسسوری", sortOrder: 8, isIndexable: false },
] as const;

const MUG_THEME_SLUGS = [
  "harry-potter",
  "halloween-gothic",
  "anime-ghibli",
  "cottagecore-nature",
  "movies-games",
  "christmas",
] as const;

const THEMES = [
  { slug: "harry-potter", name: "هری پاتر", kind: "FANDOM" as const, sortOrder: 1 },
  { slug: "halloween-gothic", name: "هالووین و گوتیک", kind: "OCCASION" as const, sortOrder: 2 },
  { slug: "anime-ghibli", name: "انیمه و جیبلی", kind: "FANDOM" as const, sortOrder: 3 },
  { slug: "cottagecore-nature", name: "کلبه و طبیعت", kind: "STYLE" as const, sortOrder: 4 },
  { slug: "movies-games", name: "فیلم و بازی", kind: "FANDOM" as const, sortOrder: 5 },
  { slug: "christmas", name: "کریسمس", kind: "OCCASION" as const, sortOrder: 6 },
  { slug: "gift-ideas", name: "ایده هدیه", kind: "PURPOSE" as const, sortOrder: 7 },
  { slug: "unique-collectibles", name: "کلکسیونی خاص", kind: "PURPOSE" as const, sortOrder: 8 },
] as const;

const LEGACY_RENAMES: Record<string, string> = {
  "harry-potter": "legacy-harry-potter",
  anime: "legacy-anime",
  halloween: "legacy-halloween",
  christmas: "legacy-christmas",
};

const LEGACY_RETIRE = ["movie-game", "lord-of-the-r"] as const;

const LEGACY_REDIRECTS: Record<string, string> = {
  "/shop/harry-potter": "/theme/harry-potter",
  "/shop/anime": "/theme/anime-ghibli",
  "/shop/halloween": "/theme/halloween-gothic",
  "/shop/christmas": "/theme/christmas",
  "/shop/movie-game": "/theme/movies-games",
  "/shop/lord-of-the-r": "/theme/movies-games",
  "/shop/mugs/halloween": "/shop/mugs/halloween-gothic",
  "/shop/mugs/anime": "/shop/mugs/anime-ghibli",
  "/shop/mugs/fantasy-nature": "/shop/mugs/cottagecore-nature",
};

const THEME_FROM_LEGACY: Record<string, string> = {
  "harry-potter": "harry-potter",
  "legacy-harry-potter": "harry-potter",
  halloween: "halloween-gothic",
  "legacy-halloween": "halloween-gothic",
  anime: "anime-ghibli",
  "legacy-anime": "anime-ghibli",
  christmas: "christmas",
  "legacy-christmas": "christmas",
  "movie-game": "movies-games",
  "lord-of-the-r": "movies-games",
};

type MappingRow = {
  slug: string;
  primary: string;
  subcategory: string;
  themes: string;
};

function arg(name: string) {
  const index = process.argv.indexOf(name);
  if (index < 0) return undefined;
  return process.argv[index + 1] && !process.argv[index + 1].startsWith("--") ? process.argv[index + 1] : "";
}

function hasFlag(name: string) {
  return process.argv.includes(name);
}

function guessPrimary(name: string, slug: string) {
  const text = `${name} ${slug}`.toLowerCase();
  if (/قوری|teapot|ست فنجان/.test(text)) return "teapots-and-sets";
  if (/شات|فنجان|cup|shot/.test(text)) return "cups-and-shots";
  if (/عود|شمع|candle|incense/.test(text)) return "incense-and-candle-holders";
  if (/گلدان|planter/.test(text)) return "planters";
  if (/مجسمه|فیگور|figurine/.test(text)) return "figurines";
  if (/گردنبند|گوشواره|انگشتر|دستبند|جواهر/.test(text)) return "jewelry";
  if (/جاسوئیچی|اکسسوری|accessory/.test(text)) return "accessories";
  return "mugs";
}

function parseCsv(text: string): MappingRow[] {
  const lines = text.split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
  const rows: MappingRow[] = [];
  for (const [index, line] of lines.entries()) {
    if (index === 0 && /slug/i.test(line)) continue;
    const [slug, primary, subcategory = "", themes = ""] = line.split(",").map((part) => part.trim());
    if (!slug || !primary) continue;
    rows.push({ slug, primary, subcategory, themes });
  }
  return rows;
}

function toCsv(rows: MappingRow[]) {
  return ["slug,primary,subcategory,themes", ...rows.map((row) => `${row.slug},${row.primary},${row.subcategory},${row.themes}`)].join("\n") + "\n";
}

async function main() {
  const apply = hasFlag("--apply");
  const dryRun = !apply || hasFlag("--dry-run");
  const activateRedirects = hasFlag("--activate-legacy-redirects");
  const csvOut = arg("--csv-out");
  const csvIn = arg("--csv-in");
  const databaseUrl = process.env.DATABASE_URL ?? "";
  if (!databaseUrl) throw new Error("DATABASE_URL is required");
  if (/magiccotage\.ir|api\.magiccottage\.ir/.test(databaseUrl) && !/staging/.test(databaseUrl)) {
    throw new Error("Refusing to run against a production-looking DATABASE_URL");
  }

  const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: databaseUrl }) });
  const log = (message: string) => console.log(`${dryRun ? "[dry-run] " : ""}${message}`);

  try {
    const existing = await prisma.shelf.findMany({ select: { id: true, slug: true, name: true, kind: true } });
    const bySlug = new Map(existing.map((row) => [row.slug, row]));

    for (const type of PRODUCT_TYPES) {
      if (bySlug.has(type.slug)) {
        log(`keep product type ${type.slug}`);
        continue;
      }
      log(`create product type ${type.slug}`);
      if (!dryRun) {
        await prisma.shelf.create({
          data: {
            slug: type.slug,
            name: type.name,
            sortOrder: type.sortOrder,
            kind: "PRODUCT_TYPE",
            isIndexable: type.isIndexable,
            showInNav: true,
            isActive: true,
          },
        });
      }
    }

    for (const [from, to] of Object.entries(LEGACY_RENAMES)) {
      const current = bySlug.get(from);
      const already = bySlug.get(to);
      if (already) {
        log(`legacy slug ${to} already present`);
        if (!dryRun) {
          await prisma.shelf.update({
            where: { id: already.id },
            data: { kind: "LEGACY_THEME", isIndexable: false, showInNav: false },
          });
        }
        continue;
      }
      if (!current) {
        log(`legacy shelf ${from} not found`);
        continue;
      }
      if (current.kind === "SUBCATEGORY" || PRODUCT_TYPES.some((type) => type.slug === current.slug)) {
        log(`skip rename ${from}: already used by the new taxonomy`);
        continue;
      }
      log(`rename ${from} -> ${to} and mark LEGACY_THEME`);
      if (!dryRun) {
        await prisma.shelf.update({
          where: { id: current.id },
          data: { slug: to, kind: "LEGACY_THEME", isIndexable: false, showInNav: false },
        });
      }
    }

    for (const slug of LEGACY_RETIRE) {
      const current = bySlug.get(slug);
      if (!current) continue;
      if (current.kind === "SUBCATEGORY" || PRODUCT_TYPES.some((type) => type.slug === current.slug)) {
        log(`skip legacy retire ${slug}: already used by the new taxonomy`);
        continue;
      }
      log(`retire ${slug} as LEGACY_THEME; old /shop/${slug} will 301 to a theme`);
      if (!dryRun) {
        await prisma.shelf.update({
          where: { id: current.id },
          data: { kind: "LEGACY_THEME", isIndexable: false, showInNav: false },
        });
      }
    }

    const leftoverSubs = await prisma.shelf.findMany({
      where: { kind: "SUBCATEGORY" },
      select: { id: true, slug: true },
    });
    for (const sub of leftoverSubs) {
      log(`retire leftover mug subcategory shelf ${sub.slug}; mug pages now use the theme slug`);
      if (!dryRun) {
        await prisma.shelf.update({
          where: { id: sub.id },
          data: { isActive: false, isIndexable: false, showInNav: false },
        });
      }
    }
    if (!leftoverSubs.length) {
      log("mug listings will be derived from mugs ∩ theme; no subcategory shelves to create");
    }

    for (const theme of THEMES) {
      const current = await prisma.theme.findUnique({ where: { slug: theme.slug } });
      if (current) {
        log(`keep theme ${theme.slug}`);
        continue;
      }
      log(`create theme ${theme.slug}`);
      if (!dryRun) {
        await prisma.theme.create({
          data: {
            slug: theme.slug,
            name: theme.name,
            kind: theme.kind,
            sortOrder: theme.sortOrder,
            isActive: true,
            isIndexable: false,
            showInNav: true,
          },
        });
      }
    }

    const products = await prisma.product.findMany({
      where: { isActive: true },
      select: {
        id: true,
        slug: true,
        name: true,
        primaryShelfId: true,
        subcategoryId: true,
        shelves: { select: { slug: true } },
        themes: { select: { slug: true } },
      },
    });

    const csvRows: MappingRow[] = products.map((product) => {
      const legacy = product.shelves.map((shelf) => shelf.slug);
      const primary = guessPrimary(product.name, product.slug);
      const themes = [...new Set(legacy.map((slug) => THEME_FROM_LEGACY[slug]).filter(Boolean))];
      if (legacy.length === 0 && primary === "mugs") themes.push("cottagecore-nature");
      return { slug: product.slug, primary, subcategory: "", themes: themes.join("|") };
    });

    if (csvOut) {
      writeFileSync(csvOut, toCsv(csvRows));
      log(`wrote CSV mapping to ${csvOut}`);
    } else {
      log(`CSV mapping preview (${csvRows.length} products)`);
      console.log(toCsv(csvRows));
    }

    const mapping = csvIn ? parseCsv(readFileSync(csvIn, "utf8")) : csvRows;
    const mappingBySlug = new Map(mapping.map((row) => [row.slug, row]));

    if (!dryRun) {
      const types = await prisma.shelf.findMany({ where: { kind: "PRODUCT_TYPE" } });
      const themes = await prisma.theme.findMany();
      const typeBySlug = new Map(types.map((row) => [row.slug, row]));
      const themeBySlug = new Map(themes.map((row) => [row.slug, row]));

      for (const product of products) {
        const row = mappingBySlug.get(product.slug);
        if (!row) continue;
        const primary = typeBySlug.get(row.primary);
        if (!primary) {
          log(`skip ${product.slug}: unknown primary ${row.primary}`);
          continue;
        }
        const themeIds = row.themes
          .split("|")
          .map((slug) => slug.trim())
          .filter(Boolean)
          .map((slug) => themeBySlug.get(slug)?.id)
          .filter((id): id is string => Boolean(id));
        await prisma.product.update({
          where: { id: product.id },
          data: {
            primaryShelfId: primary.id,
            subcategoryId: null,
            themes: { set: themeIds.map((id) => ({ id })) },
            shelves: { connect: [{ id: primary.id }] },
          },
        });
      }
    } else {
      log(`would assign primary type and themes for ${mapping.length} products`);
      for (const themeSlug of MUG_THEME_SLUGS) {
        const count = mapping.filter(
          (row) => row.primary === "mugs" && row.themes.split("|").map((slug) => slug.trim()).includes(themeSlug),
        ).length;
        log(`would list ${count} mugs at /shop/mugs/${themeSlug}`);
      }
    }

    for (const [sourcePath, targetPath] of Object.entries(LEGACY_REDIRECTS)) {
      const existingRedirect = await prisma.urlRedirect.findUnique({ where: { sourcePath } });
      log(
        `${existingRedirect ? "update" : "create"} redirect ${sourcePath} -> ${targetPath} active=${activateRedirects}`,
      );
      if (!dryRun) {
        await prisma.urlRedirect.upsert({
          where: { sourcePath },
          create: {
            sourcePath,
            targetPath,
            statusCode: 301,
            isActive: activateRedirects,
            note: "Legacy shelf URL; 301 to the matching theme hub. Do not keep the old /shop/{slug} page live.",
          },
          update: {
            targetPath,
            statusCode: 301,
            ...(activateRedirects ? { isActive: true } : {}),
          },
        });
      }
    }

    if (!dryRun) {
      const missing = await prisma.product.count({ where: { isActive: true, primaryShelfId: null } });
      const leftoverAssigned = await prisma.product.count({ where: { isActive: true, subcategoryId: { not: null } } });
      log(`verify: active products without primaryShelfId = ${missing}`);
      log(`verify: active products still assigned a subcategory = ${leftoverAssigned}`);
      for (const themeSlug of MUG_THEME_SLUGS) {
        const count = await prisma.product.count({
          where: { isActive: true, primaryShelf: { slug: "mugs" }, themes: { some: { slug: themeSlug } } },
        });
        log(`verify: /shop/mugs/${themeSlug} mugs = ${count}`);
      }
      if (missing || leftoverAssigned) process.exitCode = 1;
    }
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
