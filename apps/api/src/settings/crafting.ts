import { CRAFTING_DAYS_SETTING, DEFAULT_CRAFTING_DAYS, MAX_CRAFTING_DAYS } from "@magic-cottage/shared";
import type { PrismaClient, Prisma } from "../generated/prisma/client.js";

export function parseCraftingDays(value: string | null | undefined) {
  const days = Number(value);
  return Number.isInteger(days) && days >= 1 && days <= MAX_CRAFTING_DAYS ? days : null;
}

export async function readCraftingDays(db: PrismaClient | Prisma.TransactionClient) {
  const setting = await db.siteSetting.findUnique({ where: { key: CRAFTING_DAYS_SETTING } });
  return parseCraftingDays(setting?.value) ?? DEFAULT_CRAFTING_DAYS;
}
