import { Controller, Get, Post, Req, Res } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import type { Request, Response } from "express";
import { CONSENT_COOKIE, CONSENT_TTL_SECONDS } from "./oauth.constants";
import { oauthIssuer, readResourceValues, resourceAccepted } from "./oauth.issuer";
import { renderOauthConsentPage, renderOauthErrorPage, renderOauthLoginPage } from "./oauth-html";
import {
  bearerToken,
  clientIp,
  readClientCredentials,
  readCookie,
  readParams,
  redirectWith,
  wantsJson,
} from "./oauth.http";
import { consumeRateLimit } from "./oauth.rate-limit";
import { OauthProtocolError } from "./oauth.errors";
import { OauthService } from "./oauth.service";

@Controller("oauth")
export class OauthController {
  constructor(
    private readonly oauth: OauthService,
    private readonly config: ConfigService,
  ) {}

  @Get("authorize")
  authorizeGet(@Req() req: Request, @Res() res: Response) {
    return this.authorize(req, res, readParams(req.query));
  }

  @Post("authorize")
  authorizePost(@Req() req: Request, @Res() res: Response) {
    return this.authorize(req, res, readParams(req.body));
  }

  @Post("token")
  async token(@Req() req: Request, @Res() res: Response) {
    noStore(res);
    const body = readParams(req.body);
    const ip = clientIp(req);
    const credentials = readClientCredentials(req, body);
    const limit = consumeRateLimit(`token:${ip}:${credentials.clientId}`, 100, 60_000);
    if (!limit.ok) {
      res.setHeader("Retry-After", String(limit.retryAfter));
      return json(res, 429, { error: "temporarily_unavailable", error_description: "Too many requests" });
    }
    if (!resourceAccepted(readResourceValues(req.body), oauthIssuer(this.config, req))) {
      return json(res, 400, {
        error: "invalid_target",
        error_description: "resource does not match this authorization server",
      });
    }
    try {
      const tokens = await this.oauth.token(body, credentials, ip);
      return json(res, 200, tokens);
    } catch (error) {
      return sendProtocolError(res, error);
    }
  }

  @Post("register")
  async register(@Req() req: Request, @Res() res: Response) {
    noStore(res);
    const ip = clientIp(req);
    const limit = consumeRateLimit(`register:${ip}`, 30, 10 * 60_000);
    if (!limit.ok) {
      res.setHeader("Retry-After", String(limit.retryAfter));
      return json(res, 429, { error: "temporarily_unavailable", error_description: "Too many requests" });
    }
    const contentType = String(req.headers["content-type"] ?? "");
    if (!contentType.includes("application/json")) {
      return json(res, 400, {
        error: "invalid_client_metadata",
        error_description: "Content-Type must be application/json",
      });
    }
    try {
      const created = await this.oauth.registerDynamicClient(req.body, ip);
      return json(res, 201, created);
    } catch (error) {
      return sendProtocolError(res, error);
    }
  }

  @Post("revoke")
  async revoke(@Req() req: Request, @Res() res: Response) {
    noStore(res);
    const body = readParams(req.body);
    const ip = clientIp(req);
    const credentials = readClientCredentials(req, body);
    const limit = consumeRateLimit(`revoke:${ip}:${credentials.clientId}`, 100, 60_000);
    if (!limit.ok) {
      res.setHeader("Retry-After", String(limit.retryAfter));
      return json(res, 429, { error: "temporarily_unavailable", error_description: "Too many requests" });
    }
    if (!body.token) return json(res, 400, { error: "invalid_request", error_description: "token is required" });
    try {
      await this.oauth.revokePresentedToken(body.token, credentials, body.token_type_hint, ip);
      return res.status(200).end();
    } catch (error) {
      return sendProtocolError(res, error);
    }
  }

  private async authorize(req: Request, res: Response, params: Record<string, string>) {
    noStore(res);
    res.setHeader("Referrer-Policy", "no-referrer");
    res.setHeader("X-Robots-Tag", "noindex, nofollow");
    const ip = clientIp(req);
    const limit = consumeRateLimit(`authorize:${ip}`, 120, 60_000);
    if (!limit.ok) {
      res.setHeader("Retry-After", String(limit.retryAfter));
      if (wantsJson(req)) return json(res, 429, { error: "temporarily_unavailable", error_description: "Too many requests" });
      return res.status(429).type("html").send(renderOauthErrorPage("درخواست‌ها زیاد شده است. کمی بعد دوباره تلاش کنید."));
    }

    const raw = req.method === "GET" ? req.query : req.body;
    const resource = readResourceValues(raw);
    if (!params.resource && resource.present && !resource.invalid && resource.values.length === 1) {
      params.resource = resource.values[0];
    }
    const loaded = await this.oauth.loadAuthorize({
      responseType: params.response_type ?? "",
      clientId: params.client_id ?? "",
      redirectUri: params.redirect_uri ?? "",
      scope: params.scope ?? "",
      state: params.state ?? "",
      codeChallenge: params.code_challenge ?? "",
      codeChallengeMethod: params.code_challenge_method ?? "",
    });
    if (!loaded.ok) {
      if (loaded.redirectUri) {
        const location = redirectWith(loaded.redirectUri, {
          error: loaded.error,
          error_description: loaded.description,
          state: loaded.state,
        });
        if (wantsJson(req)) {
          return json(res, 400, { error: loaded.error, error_description: loaded.description, redirect_to: location });
        }
        return res.redirect(location);
      }
      if (wantsJson(req)) return json(res, loaded.status, { error: loaded.error, error_description: loaded.description });
      return res.status(loaded.status).type("html").send(renderOauthErrorPage(loaded.descriptionFa));
    }

    if (!resourceAccepted(resource, oauthIssuer(this.config, req))) {
      const description = "resource does not match this authorization server";
      const location = redirectWith(loaded.redirectUri, {
        error: "invalid_target",
        error_description: description,
        state: loaded.state,
      });
      if (wantsJson(req)) {
        return json(res, 400, { error: "invalid_target", error_description: description, redirect_to: location });
      }
      return res.redirect(location);
    }

    const admin = await this.resolveAdmin(req, params, ip, res);
    if (admin === "limited") return;
    const decision = params.decision ?? "";

    if (!admin) {
      if (wantsJson(req)) {
        return json(res, 401, {
          error: "access_denied",
          error_description: "Resource owner authentication failed",
        });
      }
      return res.status(200).type("html").send(
        renderOauthLoginPage({
          clientName: loaded.client.name,
          error: params.username ? "نام کاربری یا گذرواژه نادرست است" : undefined,
          params,
        }),
      );
    }

    if (decision === "login" || (req.method === "GET" && !decision)) {
      if (wantsJson(req) && decision === "login") {
        return json(res, 200, { authenticated: true, client_name: loaded.client.name, scope: loaded.scopes.join(" ") });
      }
      return res.status(200).type("html").send(renderOauthConsentPage({ clientName: loaded.client.name, scopes: loaded.scopes, params }));
    }

    if (decision === "deny") {
      await this.oauth.deny({ context: loaded, adminUserId: admin.id, ip });
      return this.finish(req, res, loaded.redirectUri, {
        error: "access_denied",
        error_description: "The resource owner denied the request",
        state: loaded.state,
      });
    }

    if (decision !== "approve") {
      if (wantsJson(req)) return json(res, 400, { error: "invalid_request", error_description: "decision must be approve or deny" });
      return res.status(200).type("html").send(renderOauthConsentPage({ clientName: loaded.client.name, scopes: loaded.scopes, params }));
    }

    const code = await this.oauth.issueCode({ context: loaded, adminUserId: admin.id, ip });
    return this.finish(req, res, loaded.redirectUri, { code, state: loaded.state });
  }

  private async resolveAdmin(req: Request, params: Record<string, string>, ip: string, res: Response) {
    const bearer = bearerToken(req.headers.authorization);
    if (bearer?.includes(".")) {
      const admin = await this.oauth.adminFromApiToken(bearer);
      if (admin) return admin;
    }
    const cookie = readCookie(req.headers.cookie, CONSENT_COOKIE);
    if (cookie) {
      const admin = await this.oauth.adminFromConsent(cookie);
      if (admin) return admin;
    }
    if (!params.username || !params.password) return null;
    const admin = await this.oauth.authenticateAdmin(params.username, params.password);
    if (!admin) {
      const failures = consumeRateLimit(`login-fail:${ip}`, 10, 15 * 60_000);
      if (!failures.ok) {
        res.setHeader("Retry-After", String(failures.retryAfter));
        if (wantsJson(req)) json(res, 429, { error: "temporarily_unavailable", error_description: "Too many requests" });
        else res.status(429).type("html").send(renderOauthErrorPage("تلاش‌های ورود زیاد شده است. کمی بعد دوباره تلاش کنید."));
        return "limited" as const;
      }
      return null;
    }
    const secure = req.secure || req.headers["x-forwarded-proto"] === "https" || this.config.get<string>("OAUTH_ISSUER")?.startsWith("https://");
    res.cookie(CONSENT_COOKIE, await this.oauth.signConsent(admin.id), {
      httpOnly: true,
      sameSite: "lax",
      path: "/oauth",
      maxAge: CONSENT_TTL_SECONDS * 1000,
      secure: Boolean(secure),
    });
    return admin;
  }

  private finish(req: Request, res: Response, redirectUri: string, params: Record<string, string | undefined>) {
    const location = redirectWith(redirectUri, params);
    if (wantsJson(req)) return json(res, 200, { redirect_to: location });
    return res.redirect(location);
  }
}

function noStore(res: Response) {
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("Pragma", "no-cache");
}

function json(res: Response, status: number, body: unknown) {
  return res.status(status).json(body);
}

function sendProtocolError(res: Response, error: unknown) {
  if (error instanceof OauthProtocolError) {
    if (error.status === 401) res.setHeader("WWW-Authenticate", 'Basic realm="magic-cottage"');
    return json(res, error.status, { error: error.error, error_description: error.description });
  }
  return json(res, 500, { error: "server_error", error_description: "Internal error" });
}
