import { Body, Controller, Post } from "@nestjs/common";
import { adminLoginSchema } from "@magic-cottage/shared";
import { ZodValidationPipe } from "../common/zod-validation.pipe";
import { AdminAuthService } from "./admin-auth.service";

@Controller("admin/auth")
export class AdminAuthController {
  constructor(private readonly auth: AdminAuthService) {}

  @Post("login")
  login(@Body(new ZodValidationPipe(adminLoginSchema)) dto: ReturnType<typeof adminLoginSchema.parse>) {
    return this.auth.login(dto);
  }
}
