import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { importSPKI, jwtVerify } from "jose";
import type { Request } from "express";
import { TOROB_PUBLIC_KEY_PEM } from "./torob.constants";

@Injectable()
export class TorobAuthGuard implements CanActivate {
  private keyPromise: Promise<CryptoKey> | null = null;

  constructor(private readonly config: ConfigService) {}

  private publicKey() {
    if (!this.keyPromise) {
      const pem = this.config.get<string>("TOROB_PUBLIC_KEY")?.trim() || TOROB_PUBLIC_KEY_PEM;
      this.keyPromise = importSPKI(pem, "EdDSA");
    }
    return this.keyPromise;
  }

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<Request>();
    const token = request.header("x-torob-token")?.trim();
    const version = request.header("x-torob-token-version")?.trim();

    if (!token) {
      throw new UnauthorizedException({ error: "missing X-Torob-Token" });
    }
    if (version !== "1") {
      throw new UnauthorizedException({ error: "invalid X-Torob-Token-Version" });
    }

    const hostHeader = request.header("host")?.split(",")[0]?.trim() ?? "";
    const audience = this.config.get<string>("TOROB_AUD")?.trim() || hostHeader;
    if (!audience) {
      throw new UnauthorizedException({ error: "unable to determine audience" });
    }

    try {
      const key = await this.publicKey();
      await jwtVerify(token, key, {
        algorithms: ["EdDSA"],
        audience,
        clockTolerance: 30,
      });
      return true;
    } catch {
      throw new UnauthorizedException({ error: "invalid Torob token" });
    }
  }
}
