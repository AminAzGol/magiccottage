import { All, Controller, HttpException, Logger, Req, Res } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import type { Request, Response } from "express";
import { mapPrismaException } from "../common/prisma-exception.filter";
import { bearerChallenge, insufficientScopeChallenge, oauthIssuer } from "../oauth/oauth.issuer";
import { bearerToken, clientIp } from "../oauth/oauth.http";
import { consumeRateLimit } from "../oauth/oauth.rate-limit";
import { OauthService } from "../oauth/oauth.service";
import { McpToolsService } from "./mcp-tools.service";
import {
  negotiateProtocol,
  parseMcpMessage,
  protocolHeaderAccepted,
  rpcError,
  rpcResult,
  toolTextResult,
  type JsonRpcId,
} from "./mcp.protocol";
import { mcpToolByName, mcpToolCatalog } from "./mcp.tools";

@Controller()
export class McpController {
  private readonly logger = new Logger(McpController.name);

  constructor(
    private readonly config: ConfigService,
    private readonly oauth: OauthService,
    private readonly tools: McpToolsService,
  ) {}

  @All("mcp")
  async handle(@Req() req: Request, @Res() res: Response) {
    res.setHeader("Cache-Control", "no-store");
    const issuer = oauthIssuer(this.config, req);
    const ip = clientIp(req);
    const token = bearerToken(req.headers.authorization);
    if (!token) {
      const missing = consumeRateLimit(`mcp-missing:${ip}`, 60, 60_000);
      if (!missing.ok) {
        res.setHeader("Retry-After", String(missing.retryAfter));
        return res.status(429).json({ error: "temporarily_unavailable", error_description: "Too many requests" });
      }
      res.setHeader("WWW-Authenticate", bearerChallenge(issuer));
      return res.status(401).json({
        error: "invalid_token",
        error_description: "Access token is required",
      });
    }
    const principal = await this.oauth.authenticateAccessToken(token);
    if (!principal) {
      const bad = consumeRateLimit(`mcp-bad:${ip}`, 60, 60_000);
      if (!bad.ok) {
        res.setHeader("Retry-After", String(bad.retryAfter));
        return res.status(429).json({ error: "temporarily_unavailable", error_description: "Too many requests" });
      }
      res.setHeader("WWW-Authenticate", bearerChallenge(issuer));
      return res.status(401).json({
        error: "invalid_token",
        error_description: "Access token is invalid",
      });
    }

    const limited = consumeRateLimit(`mcp:${principal.clientId}`, 300, 60_000);
    if (!limited.ok) {
      res.setHeader("Retry-After", String(limited.retryAfter));
      return res.status(429).json({ error: "temporarily_unavailable", error_description: "Too many requests" });
    }

    if (req.method === "GET" || req.method === "DELETE") {
      res.setHeader("Allow", "POST");
      return res.status(405).json(rpcError(null, -32000, "Method not allowed"));
    }

    const headerVersion = req.header("mcp-protocol-version");
    if (!protocolHeaderAccepted(headerVersion)) {
      return res.status(400).json(rpcError(null, -32600, "Unsupported MCP-Protocol-Version"));
    }
    const accept = req.header("accept");
    if (accept && !acceptAcceptsJson(accept) && !accept.includes("text/event-stream")) {
      return res.status(406).json(rpcError(null, -32600, "Accept must include application/json or text/event-stream"));
    }
    const asSse = Boolean(accept && accept.includes("text/event-stream") && !acceptAcceptsJson(accept));

    const parsed = parseMcpMessage(req.body);
    if (!parsed.ok) return this.send(res, parsed.status, parsed.body, asSse, headerVersion);

    const message = parsed.message;
    if (!message.hasId) return res.status(202).end();

    const id = message.id ?? null;
    if (message.method === "initialize") {
      const params = asRecord(message.params);
      const protocolVersion = negotiateProtocol(params?.protocolVersion);
      res.setHeader("MCP-Protocol-Version", protocolVersion);
      return this.send(
        res,
        200,
        rpcResult(id, {
          protocolVersion,
          capabilities: { tools: { listChanged: false } },
          serverInfo: { name: "magic-cottage", version: "1.0.0", title: "Magic Cottage" },
          instructions:
            "Tools manage the Magic Cottage shop. Each tool requires the OAuth scope named in its description. A write scope does not include read.",
        }),
        asSse,
        protocolVersion,
      );
    }

    if (message.method === "ping") {
      return this.send(res, 200, rpcResult(id, {}), asSse, headerVersion);
    }

    if (message.method === "tools/list") {
      const params = asRecord(message.params);
      const cursor = params && typeof params.cursor === "string" ? params.cursor : "";
      const result = cursor ? { tools: [] } : { tools: mcpToolCatalog() };
      return this.send(res, 200, rpcResult(id, result), asSse, headerVersion);
    }

    if (message.method === "tools/call") {
      return this.callTool(res, id, message.params, principal, issuer, asSse, headerVersion, ip);
    }

    return this.send(res, 200, rpcError(id, -32601, `Method not found: ${message.method}`), asSse, headerVersion);
  }

  private async callTool(
    res: Response,
    id: JsonRpcId,
    params: unknown,
    principal: { clientId: string; adminUserId: string; scopes: string[] },
    issuer: string,
    asSse: boolean,
    headerVersion: string | undefined,
    ip: string,
  ) {
    const record = asRecord(params);
    const name = record && typeof record.name === "string" ? record.name : "";
    if (!name) return this.send(res, 400, rpcError(id, -32602, "tools/call requires a tool name"), asSse, headerVersion);
    const tool = mcpToolByName(name);
    if (!tool) return this.send(res, 200, rpcError(id, -32602, `Unknown tool: ${name}`), asSse, headerVersion);
    if (!principal.scopes.includes(tool.scope)) {
      res.setHeader("WWW-Authenticate", insufficientScopeChallenge(issuer, tool.scope));
      return this.send(
        res,
        403,
        rpcError(id, -32001, "insufficient_scope", { scope: tool.scope }),
        false,
        headerVersion,
      );
    }
    const args = record && "arguments" in record ? record.arguments : {};
    if (args != null && typeof args !== "object") {
      return this.send(res, 400, rpcError(id, -32602, "tools/call arguments must be an object"), asSse, headerVersion);
    }
    try {
      const value = await this.tools.invoke(name, args ?? {});
      if (!tool.annotations.readOnlyHint) {
        await this.oauth.audit({
          action: `mcp.${name}`,
          method: "POST",
          path: "/mcp",
          clientId: principal.clientId,
          adminUserId: principal.adminUserId,
          statusCode: 200,
          ip,
        });
      }
      return this.send(res, 200, rpcResult(id, toolTextResult(value)), asSse, headerVersion);
    } catch (error) {
      const mapped = mapPrismaException(error) ?? error;
      if (mapped instanceof HttpException) {
        return this.send(res, 200, rpcResult(id, toolTextResult(httpMessage(mapped), true)), asSse, headerVersion);
      }
      this.logger.error(`mcp tool ${name} failed`, error instanceof Error ? error.stack : String(error));
      return this.send(res, 500, rpcError(id, -32603, "Internal error"), asSse, headerVersion);
    }
  }

  private send(res: Response, status: number, body: unknown, asSse: boolean, protocolVersion?: string) {
    if (protocolVersion) res.setHeader("MCP-Protocol-Version", protocolVersion);
    if (asSse && status === 200) {
      res.status(200);
      res.setHeader("Content-Type", "text/event-stream");
      res.write(`event: message\ndata: ${JSON.stringify(body)}\n\n`);
      return res.end();
    }
    return res.status(status).json(body);
  }
}

function asRecord(value: unknown): Record<string, unknown> | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  return value as Record<string, unknown>;
}

function acceptAcceptsJson(accept: string) {
  return accept.includes("application/json") || accept.includes("*/*");
}

function httpMessage(error: HttpException) {
  const body = error.getResponse();
  if (typeof body === "string" && body.trim()) return body;
  if (body && typeof body === "object" && "message" in body) {
    const message = (body as { message?: unknown }).message;
    if (typeof message === "string" && message.trim()) return message;
    if (Array.isArray(message)) return message.filter((item) => typeof item === "string").join("، ");
  }
  return error.message || "درخواست انجام نشد";
}
