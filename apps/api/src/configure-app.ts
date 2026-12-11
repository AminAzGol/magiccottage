import { INestApplication, RequestMethod } from "@nestjs/common";
import { HttpAdapterHost } from "@nestjs/core";
import { NestExpressApplication } from "@nestjs/platform-express";
import type { NextFunction, Request, Response } from "express";
import { join } from "path";
import { PrismaExceptionFilter } from "./common/prisma-exception.filter";

const SHOP_ORIGINS = ["http://localhost:5173", "http://127.0.0.1:5173"];

type CorsHandler = (req: Request, res: Response, next: NextFunction) => void;

const shopCors = (require("cors") as (options: { origin: string[]; credentials: boolean }) => CorsHandler)({
  origin: SHOP_ORIGINS,
  credentials: true,
});

export function configureApp(app: INestApplication) {
  const expressApp = app as NestExpressApplication;
  expressApp.useStaticAssets(join(process.cwd(), "uploads"), {
    prefix: "/uploads/",
    maxAge: 7 * 24 * 60 * 60 * 1000,
    etag: true,
  });
  expressApp.use((req: Request, res: Response, next: NextFunction) => {
    if (!isDiscoveryPath(req.path)) return shopCors(req, res, next);
    res.setHeader("Access-Control-Allow-Origin", "*");
    res.setHeader("Access-Control-Allow-Methods", "GET, POST, DELETE, OPTIONS");
    res.setHeader(
      "Access-Control-Allow-Headers",
      "Authorization, Content-Type, Accept, MCP-Protocol-Version, Mcp-Session-Id, Last-Event-ID",
    );
    res.setHeader(
      "Access-Control-Expose-Headers",
      "WWW-Authenticate, MCP-Protocol-Version, Mcp-Session-Id, Retry-After",
    );
    res.setHeader("Access-Control-Max-Age", "86400");
    if (req.method === "OPTIONS") {
      res.status(204).end();
      return;
    }
    return next();
  });
  expressApp.setGlobalPrefix("api", {
    exclude: [
      { path: "torob_api/v3/products", method: RequestMethod.POST },
      { path: "oauth/authorize", method: RequestMethod.ALL },
      { path: "oauth/token", method: RequestMethod.ALL },
      { path: "oauth/revoke", method: RequestMethod.ALL },
      { path: "oauth/register", method: RequestMethod.ALL },
      { path: ".well-known/oauth-authorization-server", method: RequestMethod.GET },
      { path: ".well-known/oauth-protected-resource", method: RequestMethod.GET },
      { path: ".well-known/oauth-protected-resource/mcp", method: RequestMethod.GET },
      { path: "mcp", method: RequestMethod.ALL },
    ],
  });
  app.useGlobalFilters(new PrismaExceptionFilter(app.get(HttpAdapterHost).httpAdapter));
}

function isDiscoveryPath(path: string) {
  return path === "/mcp" || path.startsWith("/.well-known/");
}
