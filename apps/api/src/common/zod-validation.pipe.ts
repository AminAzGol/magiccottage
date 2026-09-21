import { BadRequestException, PipeTransform } from "@nestjs/common";
import { formatIssueLine, formatZodIssues } from "@magic-cottage/shared";
import { ZodType } from "zod";

export class ZodValidationPipe implements PipeTransform {
  constructor(private readonly schema: ZodType) {}

  transform(value: unknown) {
    const result = this.schema.safeParse(value);
    if (!result.success) {
      const issues = formatZodIssues(result.error.issues);
      throw new BadRequestException({
        message: issues.map(formatIssueLine).join("، "),
        issues,
      });
    }
    return result.data;
  }
}
