import { ArgumentsHost, Catch, HttpException, HttpStatus } from "@nestjs/common";
import { BaseExceptionFilter } from "@nestjs/core";
import { fieldLabelFa, formatIssueLine } from "@magic-cottage/shared";

const UNIQUE_FIELDS: Record<string, { field: string; message: string }> = {
  slug: { field: "slug", message: "این slug قبلاً استفاده شده" },
  name: { field: "name", message: "این نام قبلاً استفاده شده" },
  phone: { field: "phone", message: "این شماره قبلاً ثبت شده" },
  username: { field: "username", message: "این نام کاربری قبلاً ثبت شده" },
  url: { field: "url", message: "این پرونده قبلاً بارگذاری شده" },
};

function issueBody(field: string, message: string) {
  const issue = { field, path: field, label: fieldLabelFa(field), message };
  return { message: formatIssueLine(issue), issues: [issue] };
}

function targetFields(target: unknown) {
  if (Array.isArray(target)) return target.map(String);
  if (typeof target === "string") return [target];
  return [];
}

export function mapPrismaException(error: unknown): HttpException | null {
  if (!error || typeof error !== "object") return null;
  const code = (error as { code?: unknown }).code;
  if (code === "P2002") {
    const meta = (error as { meta?: { target?: unknown } }).meta;
    const known = targetFields(meta?.target)
      .map((field) => UNIQUE_FIELDS[field])
      .find(Boolean);
    if (known) return new HttpException(issueBody(known.field, known.message), HttpStatus.BAD_REQUEST);
    return new HttpException({ message: "این مقدار قبلاً استفاده شده" }, HttpStatus.BAD_REQUEST);
  }
  if (code === "P2003") {
    return new HttpException({ message: "این کار به‌خاطر وابستگی به دادهٔ دیگر ممکن نیست" }, HttpStatus.BAD_REQUEST);
  }
  if (code === "P2025") {
    return new HttpException({ message: "مورد درخواستی پیدا نشد" }, HttpStatus.NOT_FOUND);
  }
  const name = (error as { name?: unknown }).name;
  const message = error instanceof Error ? error.message : "";
  if (name === "PrismaClientValidationError" && /uuid/i.test(message)) {
    return new HttpException({ message: "شناسه نامعتبر است" }, HttpStatus.BAD_REQUEST);
  }
  return null;
}

@Catch()
export class PrismaExceptionFilter extends BaseExceptionFilter {
  catch(exception: unknown, host: ArgumentsHost) {
    super.catch(mapPrismaException(exception) ?? exception, host);
  }
}
