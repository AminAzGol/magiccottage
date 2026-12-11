import { Injectable, Logger } from "@nestjs/common";
import { JwtService } from "@nestjs/jwt";
import { randomUUID } from "crypto";
import * as argon2 from "argon2";
import {
  isOauthRedirectUri,
  type CreateOauthClientInput,
  type OauthScope,
} from "@magic-cottage/shared";
import { PrismaService } from "../prisma/prisma.service";
import {
  ACCESS_TOKEN_PREFIX,
  ACCESS_TOKEN_TTL_SECONDS,
  AUTH_CODE_PREFIX,
  AUTH_CODE_TTL_SECONDS,
  CLIENT_ID_PREFIX,
  CLIENT_SECRET_PREFIX,
  REFRESH_TOKEN_PREFIX,
  REFRESH_TOKEN_TTL_SECONDS,
} from "./oauth.constants";
import { isPkceChallenge, pkceMatches, randomToken, sha256 } from "./oauth.crypto";
import { OauthProtocolError, RefreshReuseError } from "./oauth.errors";
import { parseScopeList } from "./oauth.scopes";
import { dynamicRegistrationResponse, parseDynamicRegistration } from "./oauth.registration";

type ClientRecord = {
  id: string;
  clientId: string;
  name: string;
  secretHash: string | null;
  redirectUris: string[];
  grantTypes: string[];
  scopes: string[];
  isConfidential: boolean;
  revokedAt: Date | null;
};

export type AuthorizeRejection = {
  ok: false;
  status: number;
  error: string;
  description: string;
  descriptionFa: string;
  redirectUri?: string;
  state?: string;
};

export type AuthorizeContext = {
  ok: true;
  client: ClientRecord;
  redirectUri: string;
  scopes: OauthScope[];
  state: string;
  codeChallenge: string;
};

export type OauthPrincipal = {
  grantId: string;
  familyId: string;
  clientRecordId: string;
  clientId: string;
  clientName: string;
  adminUserId: string;
  scopes: string[];
};

type AuditInput = {
  action: string;
  method: string;
  path: string;
  clientId?: string | null;
  adminUserId?: string | null;
  statusCode?: number | null;
  ip?: string | null;
};

type TokenResponse = {
  access_token: string;
  token_type: "Bearer";
  expires_in: number;
  refresh_token?: string;
  scope: string;
};

@Injectable()
export class OauthService {
  private readonly logger = new Logger(OauthService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly jwt: JwtService,
  ) {}

  async audit(entry: AuditInput) {
    try {
      await this.prisma.oauthAuditLog.create({
        data: {
          action: entry.action,
          method: entry.method,
          path: entry.path,
          clientId: entry.clientId ?? null,
          adminUserId: entry.adminUserId ?? null,
          statusCode: entry.statusCode ?? null,
          ip: entry.ip ?? null,
        },
      });
    } catch (error) {
      this.logger.error("oauth audit failed", error instanceof Error ? error.stack : String(error));
    }
  }

  async registerClient(input: CreateOauthClientInput, actor: { adminUserId?: string; ip?: string }) {
    const secret = input.isConfidential ? `${CLIENT_SECRET_PREFIX}${randomToken(32)}` : null;
    const secretHash = secret ? await argon2.hash(secret) : null;
    const clientId = `${CLIENT_ID_PREFIX}${randomToken(18)}`;
    const row = await this.prisma.oauthClient.create({
      data: {
        clientId,
        name: input.name,
        secretHash,
        redirectUris: input.redirectUris,
        grantTypes: input.grantTypes,
        scopes: input.scopes,
        isConfidential: input.isConfidential,
      },
    });
    await this.audit({
      action: "oauth.client.create",
      method: "POST",
      path: "/api/admin/oauth/clients",
      clientId,
      adminUserId: actor.adminUserId,
      statusCode: 201,
      ip: actor.ip,
    });
    return { ...presentClient(row), clientSecret: secret };
  }

  async registerDynamicClient(body: unknown, ip: string) {
    const parsed = parseDynamicRegistration(body);
    const secret = parsed.isConfidential ? `${CLIENT_SECRET_PREFIX}${randomToken(32)}` : null;
    const secretHash = secret ? await argon2.hash(secret) : null;
    const clientId = `${CLIENT_ID_PREFIX}${randomToken(18)}`;
    const row = await this.prisma.oauthClient.create({
      data: {
        clientId,
        name: parsed.name,
        secretHash,
        redirectUris: parsed.redirectUris,
        grantTypes: parsed.grantTypes,
        scopes: parsed.scopes,
        isConfidential: parsed.isConfidential,
      },
    });
    await this.audit({
      action: "oauth.client.register",
      method: "POST",
      path: "/oauth/register",
      clientId,
      statusCode: 201,
      ip,
    });
    return dynamicRegistrationResponse(row, secret, parsed.tokenEndpointAuthMethod);
  }

  async listClients() {
    const rows = await this.prisma.oauthClient.findMany({ orderBy: { createdAt: "desc" } });
    return rows.map(presentClient);
  }

  async revokeClient(idOrClientId: string, actor: { adminUserId?: string; ip?: string }) {
    const client = await this.prisma.oauthClient.findFirst({
      where: { OR: [{ id: idOrClientId }, { clientId: idOrClientId }] },
    });
    if (!client) return null;
    const revokedAt = client.revokedAt ?? new Date();
    await this.prisma.$transaction([
      this.prisma.oauthClient.update({ where: { id: client.id }, data: { revokedAt } }),
      this.prisma.oauthGrant.updateMany({
        where: { clientRecordId: client.id, revokedAt: null },
        data: { revokedAt: new Date() },
      }),
    ]);
    await this.audit({
      action: "oauth.client.revoke",
      method: "POST",
      path: "/api/admin/oauth/clients/revoke",
      clientId: client.clientId,
      adminUserId: actor.adminUserId,
      statusCode: 200,
      ip: actor.ip,
    });
    return presentClient({ ...client, revokedAt });
  }

  async listGrants() {
    const rows = await this.prisma.oauthGrant.findMany({
      where: {
        revokedAt: null,
        rotatedAt: null,
        reuseDetectedAt: null,
        OR: [
          { refreshExpiresAt: { gt: new Date() } },
          { accessRevokedAt: null, accessExpiresAt: { gt: new Date() } },
        ],
      },
      include: {
        client: { select: { clientId: true, name: true } },
        adminUser: { select: { username: true } },
      },
      orderBy: { createdAt: "desc" },
      take: 100,
    });
    return rows.map((row) => ({
      familyId: row.familyId,
      clientId: row.client.clientId,
      clientName: row.client.name,
      username: row.adminUser.username,
      scopes: row.scopes,
      createdAt: row.createdAt.toISOString(),
      accessExpiresAt: row.accessExpiresAt.toISOString(),
      refreshExpiresAt: row.refreshExpiresAt?.toISOString() ?? null,
    }));
  }

  async revokeFamily(familyId: string, actor: { adminUserId?: string; ip?: string }) {
    const existing = await this.prisma.oauthGrant.findFirst({
      where: { familyId },
      include: { client: { select: { clientId: true } } },
    });
    if (!existing) return null;
    await this.prisma.oauthGrant.updateMany({
      where: { familyId },
      data: { revokedAt: new Date() },
    });
    await this.audit({
      action: "oauth.grant.revoke",
      method: "POST",
      path: "/api/admin/oauth/grants/revoke",
      clientId: existing.client.clientId,
      adminUserId: actor.adminUserId,
      statusCode: 200,
      ip: actor.ip,
    });
    return { familyId, revoked: true };
  }

  async listAudits(limit = 40) {
    const take = Math.min(Math.max(limit, 1), 100);
    const rows = await this.prisma.oauthAuditLog.findMany({
      orderBy: { createdAt: "desc" },
      take,
    });
    return rows.map((row) => ({
      id: row.id,
      clientId: row.clientId,
      action: row.action,
      method: row.method,
      path: row.path,
      statusCode: row.statusCode,
      createdAt: row.createdAt.toISOString(),
    }));
  }

  async loadAuthorize(input: {
    responseType: string;
    clientId: string;
    redirectUri: string;
    scope: string;
    state: string;
    codeChallenge: string;
    codeChallengeMethod: string;
  }): Promise<AuthorizeContext | AuthorizeRejection> {
    const client = input.clientId
      ? await this.prisma.oauthClient.findUnique({ where: { clientId: input.clientId } })
      : null;
    if (!client || client.revokedAt) {
      return reject(400, "invalid_client", "Unknown client", "برنامهٔ درخواست‌کننده شناخته نشد");
    }
    const redirectUri = input.redirectUri;
    const registered =
      Boolean(redirectUri) &&
      redirectUri.length <= 500 &&
      isOauthRedirectUri(redirectUri) &&
      client.redirectUris.includes(redirectUri);
    if (!registered) {
      return reject(400, "invalid_request", "Redirect URI is not registered for this client", "نشانی بازگشت برای این برنامه ثبت نشده است");
    }
    const state = input.state.length <= 512 ? input.state : "";
    const fail = (error: string, description: string, descriptionFa: string): AuthorizeRejection => ({
      ok: false,
      status: 400,
      error,
      description,
      descriptionFa,
      redirectUri,
      state: state || undefined,
    });
    if (input.responseType !== "code") {
      return fail("unsupported_response_type", "Only response_type=code is supported", "فقط response_type=code پشتیبانی می‌شود");
    }
    if (!input.state || input.state.length > 512) {
      return fail("invalid_request", "state is required", "پارامتر state لازم است");
    }
    if (input.codeChallengeMethod !== "S256" || !isPkceChallenge(input.codeChallenge)) {
      return fail("invalid_request", "PKCE S256 code_challenge is required", "PKCE با روش S256 لازم است");
    }
    if (!client.grantTypes.includes("authorization_code")) {
      return fail("unauthorized_client", "Client cannot use the authorization code grant", "این برنامه اجازهٔ دریافت کد ندارد");
    }
    const scopes = parseScopeList(input.scope);
    if (!scopes || scopes.some((scope) => !client.scopes.includes(scope))) {
      return fail("invalid_scope", "Requested scope is not allowed for this client", "دسترسی درخواستی برای این برنامه مجاز نیست");
    }
    return {
      ok: true,
      client,
      redirectUri,
      scopes,
      state: input.state,
      codeChallenge: input.codeChallenge,
    };
  }

  async authenticateAdmin(username: string, password: string) {
    const user = await this.prisma.adminUser.findUnique({ where: { username } });
    if (!user || !(await argon2.verify(user.passwordHash, password))) return null;
    return { id: user.id, username: user.username };
  }

  async signConsent(adminUserId: string) {
    return this.jwt.signAsync({ typ: "oauth-consent", sub: adminUserId }, { expiresIn: "15m" });
  }

  async adminFromConsent(token: string) {
    try {
      const payload = await this.jwt.verifyAsync<{ typ?: string; sub?: string }>(token);
      if (payload.typ !== "oauth-consent" || !payload.sub) return null;
      return this.prisma.adminUser.findUnique({ where: { id: payload.sub }, select: { id: true, username: true } });
    } catch {
      return null;
    }
  }

  async adminFromApiToken(token: string) {
    try {
      const payload = await this.jwt.verifyAsync<{ typ?: string; sub?: string; username?: string }>(token);
      if (payload.typ !== "admin" || !payload.sub) return null;
      const user = await this.prisma.adminUser.findUnique({
        where: { id: payload.sub },
        select: { id: true, username: true },
      });
      return user;
    } catch {
      return null;
    }
  }

  async issueCode(input: { context: AuthorizeContext; adminUserId: string; ip?: string }) {
    const code = `${AUTH_CODE_PREFIX}${randomToken(32)}`;
    const { context } = input;
    await this.prisma.oauthAuthorizationCode.create({
      data: {
        codeHash: sha256(code),
        clientRecordId: context.client.id,
        adminUserId: input.adminUserId,
        redirectUri: context.redirectUri,
        scopes: context.scopes,
        codeChallenge: context.codeChallenge,
        expiresAt: new Date(Date.now() + AUTH_CODE_TTL_SECONDS * 1000),
      },
    });
    await this.audit({
      action: "oauth.authorize.approve",
      method: "POST",
      path: "/oauth/authorize",
      clientId: context.client.clientId,
      adminUserId: input.adminUserId,
      statusCode: 302,
      ip: input.ip,
    });
    return code;
  }

  async deny(input: { context: AuthorizeContext; adminUserId: string; ip?: string }) {
    await this.audit({
      action: "oauth.authorize.deny",
      method: "POST",
      path: "/oauth/authorize",
      clientId: input.context.client.clientId,
      adminUserId: input.adminUserId,
      statusCode: 302,
      ip: input.ip,
    });
  }

  async token(
    body: Record<string, string>,
    credentials: { clientId: string; clientSecret?: string },
    ip: string,
  ): Promise<TokenResponse> {
    const client = await this.authenticateClient(credentials.clientId, credentials.clientSecret);
    if (!body.grant_type) {
      throw new OauthProtocolError("invalid_request", "grant_type is required", 400);
    }
    if (body.grant_type === "authorization_code") {
      if (!body.code || !body.redirect_uri || !body.code_verifier) {
        throw new OauthProtocolError("invalid_request", "code, redirect_uri, and code_verifier are required", 400);
      }
      return this.exchangeCode(
        { code: body.code, redirectUri: body.redirect_uri, codeVerifier: body.code_verifier },
        client,
        ip,
      );
    }
    if (body.grant_type === "refresh_token") {
      if (!body.refresh_token) throw new OauthProtocolError("invalid_request", "refresh_token is required", 400);
      return this.refresh(body.refresh_token, client, ip);
    }
    throw new OauthProtocolError("unsupported_grant_type", "Only authorization_code and refresh_token are supported", 400);
  }

  async revokePresentedToken(
    token: string,
    credentials: { clientId: string; clientSecret?: string },
    hint: string | undefined,
    ip: string,
  ) {
    const client = await this.authenticateClient(credentials.clientId, credentials.clientSecret);
    const found = await this.findPresented(token, hint);
    if (!found || found.grant.clientRecordId !== client.id) return;
    if (found.asRefresh) {
      await this.prisma.oauthGrant.updateMany({
        where: { familyId: found.grant.familyId },
        data: { revokedAt: new Date() },
      });
    } else {
      await this.prisma.oauthGrant.update({
        where: { id: found.grant.id },
        data: { accessRevokedAt: new Date() },
      });
    }
    await this.audit({
      action: "oauth.revoke",
      method: "POST",
      path: "/oauth/revoke",
      clientId: client.clientId,
      adminUserId: found.grant.adminUserId,
      statusCode: 200,
      ip,
    });
  }

  async authenticateAccessToken(token: string): Promise<OauthPrincipal | null> {
    if (!token.startsWith(ACCESS_TOKEN_PREFIX)) return null;
    const grant = await this.prisma.oauthGrant.findUnique({
      where: { accessTokenHash: sha256(token) },
      include: { client: true },
    });
    if (!grant) return null;
    if (grant.revokedAt || grant.accessRevokedAt || grant.reuseDetectedAt) return null;
    if (grant.accessExpiresAt.getTime() <= Date.now()) return null;
    if (grant.client.revokedAt) return null;
    return {
      grantId: grant.id,
      familyId: grant.familyId,
      clientRecordId: grant.clientRecordId,
      clientId: grant.client.clientId,
      clientName: grant.client.name,
      adminUserId: grant.adminUserId,
      scopes: grant.scopes,
    };
  }

  issuer(origin: string) {
    return origin.replace(/\/$/, "");
  }

  private async authenticateClient(clientId: string, clientSecret: string | undefined): Promise<ClientRecord> {
    const client = clientId ? await this.prisma.oauthClient.findUnique({ where: { clientId } }) : null;
    if (!client || client.revokedAt) {
      throw new OauthProtocolError("invalid_client", "Client authentication failed", 401);
    }
    if (client.isConfidential) {
      if (!clientSecret || !client.secretHash || !(await argon2.verify(client.secretHash, clientSecret))) {
        throw new OauthProtocolError("invalid_client", "Client authentication failed", 401);
      }
    } else if (clientSecret) {
      throw new OauthProtocolError("invalid_client", "Public clients must not send a client secret", 401);
    }
    return client;
  }

  private async exchangeCode(
    input: { code: string; redirectUri: string; codeVerifier: string },
    client: ClientRecord,
    ip: string,
  ): Promise<TokenResponse> {
    if (!client.grantTypes.includes("authorization_code")) {
      throw new OauthProtocolError("unauthorized_client", "Client cannot use the authorization code grant", 400);
    }
    const row = await this.prisma.oauthAuthorizationCode.findUnique({ where: { codeHash: sha256(input.code) } });
    if (!row || row.clientRecordId !== client.id || row.consumedAt || row.expiresAt.getTime() <= Date.now()) {
      throw new OauthProtocolError("invalid_grant", "Authorization code is invalid", 400);
    }
    if (row.redirectUri !== input.redirectUri || !pkceMatches(input.codeVerifier, row.codeChallenge)) {
      await this.prisma.oauthAuthorizationCode.updateMany({
        where: { id: row.id, consumedAt: null },
        data: { consumedAt: new Date() },
      });
      throw new OauthProtocolError("invalid_grant", "PKCE verification failed", 400);
    }
    try {
      const issued = await this.prisma.$transaction(async (tx) => {
        const claimed = await tx.oauthAuthorizationCode.updateMany({
          where: { id: row.id, consumedAt: null },
          data: { consumedAt: new Date() },
        });
        if (claimed.count !== 1) throw new OauthProtocolError("invalid_grant", "Authorization code is invalid", 400);
        return insertGrant(tx, {
          familyId: randomUUID(),
          clientRecordId: client.id,
          adminUserId: row.adminUserId,
          scopes: row.scopes,
          allowRefresh: client.grantTypes.includes("refresh_token"),
        });
      });
      await this.audit({
        action: "oauth.token.issue",
        method: "POST",
        path: "/oauth/token",
        clientId: client.clientId,
        adminUserId: row.adminUserId,
        statusCode: 200,
        ip,
      });
      return issued;
    } catch (error) {
      if (error instanceof OauthProtocolError) throw error;
      throw error;
    }
  }

  private async refresh(refreshToken: string, client: ClientRecord, ip: string): Promise<TokenResponse> {
    if (!client.grantTypes.includes("refresh_token")) {
      throw new OauthProtocolError("unauthorized_client", "Client is not allowed to refresh tokens", 400);
    }
    if (!refreshToken.startsWith(REFRESH_TOKEN_PREFIX)) {
      throw new OauthProtocolError("invalid_grant", "Refresh token is invalid", 400);
    }
    const grant = await this.prisma.oauthGrant.findUnique({ where: { refreshTokenHash: sha256(refreshToken) } });
    if (!grant || grant.clientRecordId !== client.id) {
      throw new OauthProtocolError("invalid_grant", "Refresh token is invalid", 400);
    }
    if (grant.rotatedAt || grant.reuseDetectedAt) {
      await this.markReuse(grant.familyId);
      await this.audit({
        action: "oauth.token.reuse",
        method: "POST",
        path: "/oauth/token",
        clientId: client.clientId,
        adminUserId: grant.adminUserId,
        statusCode: 400,
        ip,
      });
      throw new OauthProtocolError("invalid_grant", "Refresh token reuse detected", 400);
    }
    if (grant.revokedAt) throw new OauthProtocolError("invalid_grant", "Refresh token is invalid", 400);
    if (!grant.refreshExpiresAt || grant.refreshExpiresAt.getTime() <= Date.now()) {
      throw new OauthProtocolError("invalid_grant", "Refresh token is expired", 400);
    }
    try {
      const issued = await this.prisma.$transaction(async (tx) => {
        const claimed = await tx.oauthGrant.updateMany({
          where: { id: grant.id, rotatedAt: null, revokedAt: null },
          data: { rotatedAt: new Date() },
        });
        if (claimed.count !== 1) throw new RefreshReuseError();
        return insertGrant(tx, {
          familyId: grant.familyId,
          clientRecordId: client.id,
          adminUserId: grant.adminUserId,
          scopes: grant.scopes,
          allowRefresh: true,
        });
      });
      await this.audit({
        action: "oauth.token.refresh",
        method: "POST",
        path: "/oauth/token",
        clientId: client.clientId,
        adminUserId: grant.adminUserId,
        statusCode: 200,
        ip,
      });
      return issued;
    } catch (error) {
      if (error instanceof RefreshReuseError) {
        await this.markReuse(grant.familyId);
        await this.audit({
          action: "oauth.token.reuse",
          method: "POST",
          path: "/oauth/token",
          clientId: client.clientId,
          adminUserId: grant.adminUserId,
          statusCode: 400,
          ip,
        });
        throw new OauthProtocolError("invalid_grant", "Refresh token reuse detected", 400);
      }
      throw error;
    }
  }

  private async markReuse(familyId: string) {
    await this.prisma.oauthGrant.updateMany({
      where: { familyId },
      data: { revokedAt: new Date(), reuseDetectedAt: new Date() },
    });
  }

  private async findPresented(token: string, hint: string | undefined) {
    const hash = sha256(token);
    const refresh = () => this.prisma.oauthGrant.findUnique({ where: { refreshTokenHash: hash } });
    const access = () => this.prisma.oauthGrant.findUnique({ where: { accessTokenHash: hash } });
    if (hint === "refresh_token") {
      const row = await refresh();
      if (row) return { grant: row, asRefresh: true };
      const accessRow = await access();
      if (accessRow) return { grant: accessRow, asRefresh: false };
      return null;
    }
    const accessRow = await access();
    if (accessRow) return { grant: accessRow, asRefresh: false };
    const refreshRow = await refresh();
    if (refreshRow) return { grant: refreshRow, asRefresh: true };
    return null;
  }
}

function reject(status: number, error: string, description: string, descriptionFa: string): AuthorizeRejection {
  return { ok: false, status, error, description, descriptionFa };
}

function presentClient(row: {
  id: string;
  clientId: string;
  name: string;
  redirectUris: string[];
  grantTypes: string[];
  scopes: string[];
  isConfidential: boolean;
  revokedAt: Date | null;
  createdAt: Date;
}) {
  return {
    id: row.id,
    clientId: row.clientId,
    name: row.name,
    redirectUris: row.redirectUris,
    grantTypes: row.grantTypes,
    scopes: row.scopes,
    isConfidential: row.isConfidential,
    revokedAt: row.revokedAt?.toISOString() ?? null,
    createdAt: row.createdAt.toISOString(),
  };
}

function insertGrant(
  tx: {
    oauthGrant: {
      create: (args: {
        data: {
          familyId: string;
          accessTokenHash: string;
          refreshTokenHash: string | null;
          clientRecordId: string;
          adminUserId: string;
          scopes: string[];
          accessExpiresAt: Date;
          refreshExpiresAt: Date | null;
        };
      }) => Promise<unknown>;
    };
  },
  input: {
    familyId: string;
    clientRecordId: string;
    adminUserId: string;
    scopes: string[];
    allowRefresh: boolean;
  },
): Promise<TokenResponse> {
  const accessToken = `${ACCESS_TOKEN_PREFIX}${randomToken(32)}`;
  const refreshToken = input.allowRefresh ? `${REFRESH_TOKEN_PREFIX}${randomToken(32)}` : null;
  const now = Date.now();
  return tx.oauthGrant
    .create({
      data: {
        familyId: input.familyId,
        accessTokenHash: sha256(accessToken),
        refreshTokenHash: refreshToken ? sha256(refreshToken) : null,
        clientRecordId: input.clientRecordId,
        adminUserId: input.adminUserId,
        scopes: input.scopes,
        accessExpiresAt: new Date(now + ACCESS_TOKEN_TTL_SECONDS * 1000),
        refreshExpiresAt: refreshToken ? new Date(now + REFRESH_TOKEN_TTL_SECONDS * 1000) : null,
      },
    })
    .then(() => ({
      access_token: accessToken,
      token_type: "Bearer" as const,
      expires_in: ACCESS_TOKEN_TTL_SECONDS,
      ...(refreshToken ? { refresh_token: refreshToken } : {}),
      scope: input.scopes.join(" "),
    }));
}
