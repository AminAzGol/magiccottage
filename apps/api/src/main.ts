import { RequestMethod } from "@nestjs/common";
import { HttpAdapterHost, NestFactory } from "@nestjs/core";
import { NestExpressApplication } from "@nestjs/platform-express";
import { join } from "path";
import { AppModule } from "./app.module";
import { PrismaExceptionFilter } from "./common/prisma-exception.filter";

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule);
  app.useStaticAssets(join(process.cwd(), "uploads"), {
    prefix: "/uploads/",
    maxAge: 7 * 24 * 60 * 60 * 1000,
    etag: true,
  });
  app.setGlobalPrefix("api", {
    exclude: [{ path: "torob_api/v3/products", method: RequestMethod.POST }],
  });
  app.useGlobalFilters(new PrismaExceptionFilter(app.get(HttpAdapterHost).httpAdapter));
  app.enableCors({
    origin: ["http://localhost:5173", "http://127.0.0.1:5173"],
    credentials: true,
  });
  const port = Number(process.env.PORT ?? 3000);
  await app.listen(port);
  console.log(`کلبه جادویی API on http://localhost:${port}`);
}

bootstrap();
