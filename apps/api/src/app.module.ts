import { Module } from "@nestjs/common";
import { ConfigModule } from "@nestjs/config";
import { PrismaModule } from "./prisma/prisma.module";
import { CategoriesModule } from "./categories/categories.module";
import { ThemesModule } from "./themes/themes.module";
import { RedirectsModule } from "./redirects/redirects.module";
import { ProductsModule } from "./products/products.module";
import { ShippingModule } from "./shipping/shipping.module";
import { OrdersModule } from "./orders/orders.module";
import { AdminModule } from "./admin/admin.module";
import { TagsModule } from "./tags/tags.module";
import { CollectionsModule } from "./collections/collections.module";
import { ArticlesModule } from "./articles/articles.module";
import { SettingsModule } from "./settings/settings.module";
import { InventoryModule } from "./inventory/inventory.module";
import { PaymentsModule } from "./payments/payments.module";
import { SmsModule } from "./sms/sms.module";
import { CustomersModule } from "./customers/customers.module";
import { NotificationsModule } from "./notifications/notifications.module";
import { TorobModule } from "./torob/torob.module";
import { OauthModule } from "./oauth/oauth.module";
import { McpModule } from "./mcp/mcp.module";

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    PrismaModule,
    InventoryModule,
    PaymentsModule,
    SmsModule,
    NotificationsModule,
    CustomersModule,
    CategoriesModule,
    ThemesModule,
    RedirectsModule,
    CollectionsModule,
    ArticlesModule,
    ProductsModule,
    TagsModule,
    ShippingModule,
    OrdersModule,
    SettingsModule,
    AdminModule,
    TorobModule,
    OauthModule,
    McpModule,
  ],
})
export class AppModule {}
