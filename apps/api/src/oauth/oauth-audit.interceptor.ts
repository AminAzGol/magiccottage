import { CallHandler, ExecutionContext, HttpException, Injectable, NestInterceptor } from "@nestjs/common";
import { catchError, from, of, switchMap, throwError } from "rxjs";
import { clientIp } from "./oauth.http";
import { OauthService, type OauthPrincipal } from "./oauth.service";

const WRITE = new Set(["POST", "PUT", "PATCH", "DELETE"]);

@Injectable()
export class OauthAuditInterceptor implements NestInterceptor {
  constructor(private readonly oauth: OauthService) {}

  intercept(context: ExecutionContext, next: CallHandler) {
    const request = context.switchToHttp().getRequest<{
      method: string;
      originalUrl?: string;
      path?: string;
      headers: Record<string, string | string[] | undefined>;
      ip?: string;
      socket?: { remoteAddress?: string };
      oauth?: OauthPrincipal;
    }>();
    if (!request.oauth || !WRITE.has(request.method.toUpperCase())) return next.handle();
    const path = (request.originalUrl || request.path || "").split("?")[0];
    const record = (statusCode: number) =>
      this.oauth.audit({
        action: actionFor(request.method, path),
        method: request.method.toUpperCase(),
        path,
        clientId: request.oauth?.clientId,
        adminUserId: request.oauth?.adminUserId,
        statusCode,
        ip: clientIp(request),
      });
    return next.handle().pipe(
      switchMap((body) => from(record(200)).pipe(switchMap(() => of(body)))),
      catchError((error: unknown) =>
        from(record(error instanceof HttpException ? error.getStatus() : 500)).pipe(switchMap(() => throwError(() => error))),
      ),
    );
  }
}

function actionFor(method: string, path: string) {
  const resource = path.replace(/^\/api/, "").replace(/^\/admin\/?/, "").split("/").filter(Boolean)[0] || "admin";
  const verb = method.toUpperCase() === "POST" ? "create" : method.toUpperCase() === "DELETE" ? "delete" : "update";
  return `${resource}.${verb}`;
}
