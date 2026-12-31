import { Prisma, PrismaClient } from "../generated/prisma/client.js";
import type { FieldIssue } from "./validation";

type Tx = PrismaClient | Prisma.TransactionClient;

export type ShelfKindValue = "PRODUCT_TYPE" | "SUBCATEGORY" | "LEGACY_THEME";

export async function shelfHierarchyIssues(
  tx: Tx,
  input: {
    id?: string;
    kind: ShelfKindValue;
    parentId: string | null | undefined;
  },
): Promise<FieldIssue[]> {
  const issues: FieldIssue[] = [];
  const kind = input.kind;
  const parentId = input.parentId ?? null;

  if (kind === "PRODUCT_TYPE" || kind === "LEGACY_THEME") {
    if (parentId) issues.push({ field: "parentId", message: "نوع محصول یا قفسهٔ قدیمی نمی‌تواند قفسهٔ مادر داشته باشد" });
    return issues;
  }

  if (!parentId) {
    issues.push({ field: "parentId", message: "زیردسته باید زیر یک نوع محصول باشد" });
    return issues;
  }
  if (input.id && parentId === input.id) {
    issues.push({ field: "parentId", message: "قفسه نمی‌تواند مادر خودش باشد" });
    return issues;
  }

  const parent = await tx.shelf.findUnique({
    where: { id: parentId },
    select: { id: true, kind: true, parentId: true },
  });
  if (!parent) {
    issues.push({ field: "parentId", message: "قفسهٔ مادر پیدا نشد" });
    return issues;
  }
  if (parent.kind !== "PRODUCT_TYPE") {
    issues.push({ field: "parentId", message: "زیردسته فقط زیر نوع محصول قرار می‌گیرد" });
  }
  if (parent.parentId) {
    issues.push({ field: "parentId", message: "عمق قفسه حداکثر دو سطح است" });
  }
  if (input.id) {
    const childCount = await tx.shelf.count({ where: { parentId: input.id } });
    if (childCount > 0) {
      issues.push({ field: "parentId", message: "قفسه‌ای که زیردسته دارد را نمی‌توان جابه‌جا کرد" });
    }
  }
  return issues;
}

export async function productTaxonomyIssues(
  tx: Tx,
  input: {
    primaryShelfId?: string | null;
    subcategoryId?: string | null;
    themeIds?: string[];
    isActive: boolean;
  },
): Promise<FieldIssue[]> {
  const issues: FieldIssue[] = [];
  let primaryId = input.primaryShelfId ?? null;

  if (primaryId) {
    const primary = await tx.shelf.findUnique({
      where: { id: primaryId },
      select: { id: true, kind: true, parentId: true },
    });
    if (!primary) issues.push({ field: "primaryShelfId", message: "نوع اصلی محصول پیدا نشد" });
    else if (primary.kind !== "PRODUCT_TYPE" || primary.parentId) {
      issues.push({ field: "primaryShelfId", message: "نوع اصلی باید یک نوع محصول سطح یک باشد" });
    }
  } else if (input.isActive) {
    // Keep nullable during migration; admin UI requires it for new edits.
  }

  if (input.subcategoryId) {
    const sub = await tx.shelf.findUnique({
      where: { id: input.subcategoryId },
      select: { id: true, kind: true, parentId: true },
    });
    if (!sub) issues.push({ field: "subcategoryId", message: "زیردسته پیدا نشد" });
    else if (sub.kind !== "SUBCATEGORY") {
      issues.push({ field: "subcategoryId", message: "زیردسته معتبر نیست" });
    } else if (primaryId && sub.parentId !== primaryId) {
      issues.push({ field: "subcategoryId", message: "زیردسته باید زیر نوع اصلی محصول باشد" });
    } else if (!primaryId && sub.parentId) {
      primaryId = sub.parentId;
    }
  }

  if (input.themeIds?.length) {
    const count = await tx.theme.count({ where: { id: { in: input.themeIds } } });
    if (count !== input.themeIds.length) issues.push({ field: "themeIds", message: "یکی از تم‌ها پیدا نشد" });
  }

  return issues;
}

export function inferPrimaryShelfId(
  shelves: { id: string; kind: ShelfKindValue; parentId: string | null }[],
): string | null {
  const type = shelves.find((shelf) => shelf.kind === "PRODUCT_TYPE" && !shelf.parentId);
  if (type) return type.id;
  const sub = shelves.find((shelf) => shelf.kind === "SUBCATEGORY" && shelf.parentId);
  return sub?.parentId ?? null;
}

export function craftStyleFromQuery(craft?: "sculpted" | "hand-painted") {
  if (craft === "sculpted") return "SCULPTED" as const;
  if (craft === "hand-painted") return "HAND_PAINTED" as const;
  return undefined;
}

export function inStockWhere(): Prisma.ProductWhereInput {
  return {
    OR: [
      { kind: "UNIQUE", uniqueAvailable: true },
      { kind: "VARIANT", pieces: { some: { isAvailable: true } } },
      { kind: "STANDARD", skus: { some: { isActive: true, stock: { gte: 1 } } } },
    ],
  };
}

export function normalizeSitePath(path: string) {
  const trimmed = path.trim();
  if (!trimmed.startsWith("/")) return `/${trimmed}`;
  if (trimmed.length > 1 && trimmed.endsWith("/")) return trimmed.slice(0, -1);
  return trimmed;
}
