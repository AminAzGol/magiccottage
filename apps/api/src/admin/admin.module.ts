import { Module } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { JwtModule } from "@nestjs/jwt";
import { AdminAuthController } from "./admin-auth.controller";
import { AdminAuthService } from "./admin-auth.service";
import { AdminProductsService } from "./admin-products.service";
import { AdminController } from "./admin.controller";
import { AdminMediaController } from "./admin-media.controller";
import { JwtAuthGuard } from "../common/jwt-auth.guard";
import { OrdersModule } from "../orders/orders.module";
import { NotificationsModule } from "../notifications/notifications.module";
import { NotificationsController } from "../notifications/notifications.controller";

@Module({
  imports: [
    OrdersModule,
    NotificationsModule,
    JwtModule.registerAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        secret: config.getOrThrow<string>("JWT_SECRET"),
        signOptions: { expiresIn: config.get("JWT_EXPIRES") ?? "7d" },
      }),
    }),
  ],
  controllers: [AdminAuthController, AdminController, AdminMediaController, NotificationsController],
  providers: [AdminAuthService, AdminProductsService, JwtAuthGuard],
})
export class AdminModule {}
