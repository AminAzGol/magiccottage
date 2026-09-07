import { Module } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { JwtModule } from "@nestjs/jwt";
import { CustomersController } from "./customers.controller";
import { CustomerAuthGuard, OptionalCustomerAuthGuard } from "./customer-auth.guard";
import { CustomersService } from "./customers.service";

@Module({
  imports: [
    JwtModule.registerAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        secret: config.getOrThrow<string>("JWT_SECRET"),
        signOptions: { expiresIn: config.get("JWT_CUSTOMER_EXPIRES") ?? "30d" },
      }),
    }),
  ],
  controllers: [CustomersController],
  providers: [CustomersService, CustomerAuthGuard, OptionalCustomerAuthGuard],
  exports: [CustomersService, CustomerAuthGuard, OptionalCustomerAuthGuard, JwtModule],
})
export class CustomersModule {}
