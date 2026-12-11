import { Controller, Get, Req } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import type { Request } from "express";
import { OAUTH_SCOPE_IDS } from "@magic-cottage/shared";
import { oauthIssuer } from "./oauth.issuer";

@Controller()
export class OauthMetadataController {
  constructor(private readonly config: ConfigService) {}

  @Get(".well-known/oauth-authorization-server")
  metadata(@Req() req: Request) {
    const issuer = oauthIssuer(this.config, req);
    return {
      issuer,
      authorization_endpoint: `${issuer}/oauth/authorize`,
      token_endpoint: `${issuer}/oauth/token`,
      revocation_endpoint: `${issuer}/oauth/revoke`,
      registration_endpoint: `${issuer}/oauth/register`,
      response_types_supported: ["code"],
      grant_types_supported: ["authorization_code", "refresh_token"],
      code_challenge_methods_supported: ["S256"],
      token_endpoint_auth_methods_supported: ["client_secret_basic", "client_secret_post", "none"],
      revocation_endpoint_auth_methods_supported: ["client_secret_basic", "client_secret_post", "none"],
      scopes_supported: [...OAUTH_SCOPE_IDS],
    };
  }

  @Get([".well-known/oauth-protected-resource", ".well-known/oauth-protected-resource/mcp"])
  protectedResource(@Req() req: Request) {
    const issuer = oauthIssuer(this.config, req);
    return {
      resource: `${issuer}/mcp`,
      authorization_servers: [issuer],
      scopes_supported: [...OAUTH_SCOPE_IDS],
      bearer_methods_supported: ["header"],
    };
  }
}
