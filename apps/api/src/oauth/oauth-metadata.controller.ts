import { Controller, Get, Req } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import type { Request } from "express";
import { OAUTH_SCOPE_IDS } from "@magic-cottage/shared";

@Controller()
export class OauthMetadataController {
  constructor(private readonly config: ConfigService) {}

  @Get(".well-known/oauth-authorization-server")
  metadata(@Req() req: Request) {
    const issuer = this.issuer(req);
    return {
      issuer,
      authorization_endpoint: `${issuer}/oauth/authorize`,
      token_endpoint: `${issuer}/oauth/token`,
      revocation_endpoint: `${issuer}/oauth/revoke`,
      response_types_supported: ["code"],
      grant_types_supported: ["authorization_code", "refresh_token"],
      code_challenge_methods_supported: ["S256"],
      token_endpoint_auth_methods_supported: ["client_secret_basic", "client_secret_post", "none"],
      revocation_endpoint_auth_methods_supported: ["client_secret_basic", "client_secret_post", "none"],
      scopes_supported: [...OAUTH_SCOPE_IDS],
    };
  }

  private issuer(req: Request) {
    const configured = this.config.get<string>("OAUTH_ISSUER")?.trim();
    if (configured) return configured.replace(/\/$/, "");
    const host = req.get("host") || `localhost:${this.config.get("PORT") ?? 3000}`;
    const proto = req.headers["x-forwarded-proto"] === "https" || req.secure ? "https" : "http";
    return `${proto}://${host}`;
  }
}
