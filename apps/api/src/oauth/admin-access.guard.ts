import { CanActivate, ExecutionContext, ForbiddenException, HttpException, Injectable, UnauthorizedException } from "@nestjs/common";
import { JwtService } from "@nestjs/jwt";
import { bearerToken } from "./oauth.http";
import { consumeRateLimit } from "./oauth.rate-limit";
import { OauthService } from "./oauth.service";
import { requiredScopeHeader, routePattern, scopeAllows, scopesFor } from "./oauth.scopes";

@Injectable()
export class AdminAccessGuard implements CanActivate {
  constructor(
    private readonly jwt: JwtService,
    private readonly oauth: OauthService,
  ) {}

  async canActivate(context: ExecutionContext) {
    const request = context.switchToHttp().getRequest<{
      headers: { authorization?: string };
      method: string;
      path?: string;
      baseUrl?: string;
      route?: { path?: string };
      user?: unknown;
      oauth?: unknown;
    }>();
    const token = bearerToken(request.headers.authorization);
    if (!token) throw new UnauthorizedException("ورود لازم است");

    if (token.includes(".")) {
      try {
        const payload = await this.jwt.verifyAsync<{ typ?: string; sub?: string }>(token);
        if (payload.typ !== "admin" || !payload.sub) throw new UnauthorizedException("ورود لازم است");
        request.user = payload;
        return true;
      } catch (error) {
        if (error instanceof UnauthorizedException) throw error;
        throw new UnauthorizedException("نشست منقضی شده است");
      }
    }

    const access = await this.oauth.authenticateAccessToken(token);
    if (!access) throw new UnauthorizedException("نشست منقضی شده است");
    const limit = consumeRateLimit(`api:${access.clientId}`, 300, 60_000);
    if (!limit.ok) {
      const response = context.switchToHttp().getResponse<{ setHeader: (name: string, value: string) => void }>();
      response.setHeader("Retry-After", String(limit.retryAfter));
      throw new HttpException("درخواست‌ها زیاد شده است", 429);
    }
    const requirement = scopesFor(request.method, routePattern(request));
    if (!scopeAllows(access.scopes, requirement)) {
      const response = context.switchToHttp().getResponse<{ setHeader: (name: string, value: string) => void }>();
      response.setHeader(
        "WWW-Authenticate",
        `Bearer error="insufficient_scope", scope="${requiredScopeHeader(requirement)}"`,
      );
      throw new ForbiddenException("این دسترسی برای برنامهٔ متصل مجاز نیست");
    }
    request.oauth = access;
    request.user = { typ: "oauth", sub: access.adminUserId, clientId: access.clientId, scopes: access.scopes };
    return true;
  }
}
