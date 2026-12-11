import { Module } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { APP_INTERCEPTOR } from "@nestjs/core";
import { JwtModule } from "@nestjs/jwt";
import { JwtAuthGuard } from "../common/jwt-auth.guard";
import { AdminAccessGuard } from "./admin-access.guard";
import { OauthAdminController } from "./oauth-admin.controller";
import { OauthAuditInterceptor } from "./oauth-audit.interceptor";
import { OauthController } from "./oauth.controller";
import { OauthMetadataController } from "./oauth-metadata.controller";
import { OauthService } from "./oauth.service";

@Module({
  imports: [
    JwtModule.registerAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        secret: config.getOrThrow<string>("JWT_SECRET"),
        signOptions: { expiresIn: "15m" },
      }),
    }),
  ],
  controllers: [OauthController, OauthMetadataController, OauthAdminController],
  providers: [
    OauthService,
    AdminAccessGuard,
    JwtAuthGuard,
    { provide: APP_INTERCEPTOR, useClass: OauthAuditInterceptor },
  ],
  exports: [OauthService, AdminAccessGuard],
})
export class OauthModule {}
