import { INestApplication, RequestMethod } from "@nestjs/common";
import { HttpAdapterHost } from "@nestjs/core";
import { NestExpressApplication } from "@nestjs/platform-express";
import { join } from "path";
import { PrismaExceptionFilter } from "./common/prisma-exception.filter";

export function configureApp(app: INestApplication) {
  const expressApp = app as NestExpressApplication;
  expressApp.useStaticAssets(join(process.cwd(), "uploads"), {
    prefix: "/uploads/",
    maxAge: 7 * 24 * 60 * 60 * 1000,
    etag: true,
  });
  expressApp.setGlobalPrefix("api", {
    exclude: [
      { path: "torob_api/v3/products", method: RequestMethod.POST },
      { path: "oauth/authorize", method: RequestMethod.ALL },
      { path: "oauth/token", method: RequestMethod.ALL },
      { path: "oauth/revoke", method: RequestMethod.ALL },
      { path: ".well-known/oauth-authorization-server", method: RequestMethod.GET },
    ],
  });
  app.useGlobalFilters(new PrismaExceptionFilter(app.get(HttpAdapterHost).httpAdapter));
  app.enableCors({
    origin: ["http://localhost:5173", "http://127.0.0.1:5173"],
    credentials: true,
  });
}
