import { Module } from "@nestjs/common";
import { OrdersModule } from "../orders/orders.module";
import { OauthModule } from "../oauth/oauth.module";
import { TorobModule } from "../torob/torob.module";
import { McpController } from "./mcp.controller";
import { McpToolsService } from "./mcp-tools.service";

@Module({
  imports: [OauthModule, OrdersModule, TorobModule],
  controllers: [McpController],
  providers: [McpToolsService],
})
export class McpModule {}
