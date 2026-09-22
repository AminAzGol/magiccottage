import { BadRequestException } from "@nestjs/common";
import { fieldLabelFa, formatIssueLine } from "@magic-cottage/shared";

export type FieldIssue = { field: string; message: string; path?: string };

export function validationError(issues: FieldIssue[]): never {
  const formatted = issues.map((issue) => {
    const path = issue.path ?? issue.field;
    return {
      field: issue.field,
      path,
      label: fieldLabelFa(path),
      message: issue.message,
    };
  });
  throw new BadRequestException({
    message: formatted.map(formatIssueLine).join("، "),
    issues: formatted,
  });
}

export function assertIssues(issues: FieldIssue[]) {
  if (issues.length) validationError(issues);
}

export function dedupe(ids: string[] | undefined) {
  return [...new Set(ids ?? [])];
}

export async function duplicateSlugIssue(
  find: (slug: string) => Promise<{ id: string } | null>,
  slug: string,
  exceptId?: string,
): Promise<FieldIssue | null> {
  const existing = await find(slug);
  if (!existing || existing.id === exceptId) return null;
  return { field: "slug", message: "این slug قبلاً استفاده شده" };
}

export async function duplicateNameIssue(
  find: (name: string) => Promise<{ id: string } | null>,
  name: string,
  exceptId?: string,
): Promise<FieldIssue | null> {
  const existing = await find(name);
  if (!existing || existing.id === exceptId) return null;
  return { field: "name", message: "این نام قبلاً استفاده شده" };
}

export async function missingIdsIssue(
  count: (ids: string[]) => Promise<number>,
  ids: string[] | undefined,
  field: string,
  message: string,
): Promise<FieldIssue | null> {
  const unique = dedupe(ids);
  if (!unique.length) return null;
  const found = await count(unique);
  if (found === unique.length) return null;
  return { field, message };
}
