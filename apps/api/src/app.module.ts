import { Module } from "@nestjs/common";
import { ConfigModule } from "@nestjs/config";
import { PrismaModule } from "./prisma/prisma.module";
import { CategoriesModule } from "./categories/categories.module";
import { ProductsModule } from "./products/products.module";
import { ShippingModule } from "./shipping/shipping.module";
import { OrdersModule } from "./orders/orders.module";
import { AdminModule } from "./admin/admin.module";
import { TagsModule } from "./tags/tags.module";
import { CollectionsModule } from "./collections/collections.module";
import { ArticlesModule } from "./articles/articles.module";
import { SettingsModule } from "./settings/settings.module";
import { InventoryModule } from "./inventory/inventory.module";

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    PrismaModule,
    InventoryModule,
    CategoriesModule,
    CollectionsModule,
    ArticlesModule,
    ProductsModule,
    TagsModule,
    ShippingModule,
    OrdersModule,
    SettingsModule,
    AdminModule,
  ],
})
export class AppModule {}
