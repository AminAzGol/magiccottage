import { CanActivate, ExecutionContext, Injectable, UnauthorizedException } from "@nestjs/common";
import { JwtService } from "@nestjs/jwt";

@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(private readonly jwt: JwtService) {}

  async canActivate(context: ExecutionContext) {
    const request = context.switchToHttp().getRequest<{ headers: { authorization?: string } }>();
    const header = request.headers.authorization ?? "";
    const [type, token] = header.split(" ");
    if (type !== "Bearer" || !token) {
      throw new UnauthorizedException("ورود لازم است");
    }
    try {
      const payload = await this.jwt.verifyAsync(token);
      (request as { user?: unknown }).user = payload;
      return true;
    } catch {
      throw new UnauthorizedException("نشست منقضی شده است");
    }
  }
}
