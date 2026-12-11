import { Body, Controller, Get, HttpCode, NotFoundException, Param, Post, Query, Req, UseGuards } from "@nestjs/common";
import { createOauthClientSchema, type CreateOauthClientInput } from "@magic-cottage/shared";
import type { Request } from "express";
import { JwtAuthGuard } from "../common/jwt-auth.guard";
import { ZodValidationPipe } from "../common/zod-validation.pipe";
import { clientIp } from "./oauth.http";
import { OauthService } from "./oauth.service";

@Controller("admin/oauth")
@UseGuards(JwtAuthGuard)
export class OauthAdminController {
  constructor(private readonly oauth: OauthService) {}

  @Get("clients")
  clients() {
    return this.oauth.listClients();
  }

  @Post("clients")
  create(@Body(new ZodValidationPipe(createOauthClientSchema)) dto: CreateOauthClientInput, @Req() req: Request) {
    return this.oauth.registerClient(dto, this.actor(req));
  }

  @Post("clients/:id/revoke")
  @HttpCode(200)
  async revokeClient(@Param("id") id: string, @Req() req: Request) {
    const client = await this.oauth.revokeClient(id, this.actor(req));
    if (!client) throw new NotFoundException("برنامه پیدا نشد");
    return client;
  }

  @Get("grants")
  grants() {
    return this.oauth.listGrants();
  }

  @Post("grants/:familyId/revoke")
  @HttpCode(200)
  async revokeGrant(@Param("familyId") familyId: string, @Req() req: Request) {
    const grant = await this.oauth.revokeFamily(familyId, this.actor(req));
    if (!grant) throw new NotFoundException("دسترسی پیدا نشد");
    return grant;
  }

  @Get("audits")
  audits(@Query("limit") limit?: string) {
    const parsed = limit ? Number(limit) : 40;
    return this.oauth.listAudits(Number.isFinite(parsed) ? parsed : 40);
  }

  private actor(req: Request) {
    const user = (req as Request & { user?: { sub?: string } }).user;
    return { adminUserId: user?.sub, ip: clientIp(req) };
  }
}
