import { CanActivate, ExecutionContext, Injectable, UnauthorizedException } from "@nestjs/common";
import { JwtService } from "@nestjs/jwt";
import type { CustomerToken } from "../common/current-user";

@Injectable()
export class CustomerAuthGuard implements CanActivate {
  constructor(private readonly jwt: JwtService) {}

  async canActivate(context: ExecutionContext) {
    const customer = await readCustomerToken(this.jwt, context);
    if (!customer) throw new UnauthorizedException("ورود لازم است");
    return true;
  }
}

@Injectable()
export class OptionalCustomerAuthGuard implements CanActivate {
  constructor(private readonly jwt: JwtService) {}

  async canActivate(context: ExecutionContext) {
    await readCustomerToken(this.jwt, context);
    return true;
  }
}

async function readCustomerToken(jwt: JwtService, context: ExecutionContext) {
  const request = context.switchToHttp().getRequest<{ headers: { authorization?: string }; user?: CustomerToken }>();
  const header = request.headers.authorization ?? "";
  const [type, token] = header.split(" ");
  if (type !== "Bearer" || !token) return null;
  try {
    const payload = await jwt.verifyAsync<CustomerToken>(token);
    if (payload.typ !== "customer" || !payload.sub || !payload.phone) return null;
    request.user = payload;
    return payload;
  } catch {
    return null;
  }
}
