import { createParamDecorator, ExecutionContext } from "@nestjs/common";

export type AdminToken = { typ: "admin"; sub: string; username: string };
export type CustomerToken = { typ: "customer"; sub: string; phone: string };

export const CurrentCustomer = createParamDecorator((_: unknown, ctx: ExecutionContext) => {
  const request = ctx.switchToHttp().getRequest<{ user?: CustomerToken }>();
  return request.user?.typ === "customer" ? request.user : undefined;
});
