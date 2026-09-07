import { randomInt } from "node:crypto";
import {
  BadGatewayException,
  HttpException,
  HttpStatus,
  Injectable,
  UnauthorizedException,
} from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { JwtService } from "@nestjs/jwt";
import * as argon2 from "argon2";
import type { CreateOrderInput, RequestOtpInput, VerifyOtpInput } from "@magic-cottage/shared";
import { PrismaService } from "../prisma/prisma.service";
import { loginOtpTokens } from "../sms/lookup-tokens";
import { SMS_TEMPLATES } from "../sms/sms.constants";
import { SmsService } from "../sms/sms.service";

const OTP_TTL_MS = 5 * 60 * 1000;
const OTP_RESEND_MS = 90 * 1000;
const OTP_MAX_ATTEMPTS = 5;

const profileSelect = {
  id: true,
  phone: true,
  fullName: true,
  province: true,
  city: true,
  addressLine: true,
  postalCode: true,
} as const;

@Injectable()
export class CustomersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwt: JwtService,
    private readonly sms: SmsService,
    private readonly config: ConfigService,
  ) {}

  async requestOtp(dto: RequestOtpInput) {
    const customer = await this.prisma.customer.upsert({
      where: { phone: dto.phone },
      create: { phone: dto.phone },
      update: {},
    });

    const latest = await this.prisma.customerOtp.findFirst({
      where: { customerId: customer.id },
      orderBy: { createdAt: "desc" },
    });
    const now = Date.now();
    if (
      latest &&
      !latest.consumedAt &&
      latest.expiresAt.getTime() > now &&
      now - latest.createdAt.getTime() < OTP_RESEND_MS
    ) {
      throw new HttpException("کد قبلی هنوز معتبر است؛ کمی بعد دوباره درخواست کنید", HttpStatus.TOO_MANY_REQUESTS);
    }

    if (latest && !latest.consumedAt) {
      await this.prisma.customerOtp.updateMany({
        where: { customerId: customer.id, consumedAt: null },
        data: { consumedAt: new Date() },
      });
    }

    const code = String(randomInt(0, 100_000)).padStart(5, "0");
    const otp = await this.prisma.customerOtp.create({
      data: {
        customerId: customer.id,
        codeHash: await argon2.hash(code),
        expiresAt: new Date(now + OTP_TTL_MS),
      },
    });

    const audit = await this.sms.sendTemplate({
      idempotencyKey: `customer-otp:${otp.id}`,
      receptor: dto.phone,
      template: SMS_TEMPLATES.loginOtp,
      tokens: loginOtpTokens(code),
    });
    if (audit.status !== "SENT") {
      await this.prisma.customerOtp.delete({ where: { id: otp.id } });
      throw new BadGatewayException("ارسال پیامک ممکن نشد، دوباره تلاش کنید");
    }

    return { expiresInSeconds: OTP_TTL_MS / 1000, resendAfterSeconds: OTP_RESEND_MS / 1000 };
  }

  async verifyOtp(dto: VerifyOtpInput) {
    const customer = await this.prisma.customer.findUnique({ where: { phone: dto.phone } });
    if (!customer) throw new UnauthorizedException("کد ورود نادرست است");

    const otp = await this.prisma.customerOtp.findFirst({
      where: { customerId: customer.id, consumedAt: null },
      orderBy: { createdAt: "desc" },
    });
    if (!otp || otp.expiresAt.getTime() <= Date.now()) {
      throw new UnauthorizedException("کد منقضی شده است؛ دوباره درخواست کنید");
    }
    if (otp.attempts >= OTP_MAX_ATTEMPTS) {
      await this.prisma.customerOtp.update({ where: { id: otp.id }, data: { consumedAt: new Date() } });
      throw new UnauthorizedException("تعداد تلاش بیش از حد است؛ دوباره درخواست کنید");
    }

    const matches = await argon2.verify(otp.codeHash, dto.code);
    if (!matches) {
      await this.prisma.customerOtp.update({ where: { id: otp.id }, data: { attempts: { increment: 1 } } });
      throw new UnauthorizedException("کد ورود نادرست است");
    }

    await this.prisma.customerOtp.update({ where: { id: otp.id }, data: { consumedAt: new Date() } });
    const profile = await this.hydrateFromOrders(customer.id, customer.phone);
    const token = await this.jwt.signAsync(
      { typ: "customer", sub: profile.id, phone: profile.phone },
      { expiresIn: this.config.get("JWT_CUSTOMER_EXPIRES") ?? "30d" },
    );
    return { token, profile };
  }

  async me(id: string) {
    return this.prisma.customer.findUniqueOrThrow({ where: { id }, select: profileSelect });
  }

  async saveContact(id: string, fields: Pick<CreateOrderInput, "fullName" | "province" | "city" | "addressLine" | "postalCode">) {
    return this.prisma.customer.update({
      where: { id },
      data: {
        fullName: fields.fullName,
        province: fields.province,
        city: fields.city,
        addressLine: fields.addressLine,
        postalCode: fields.postalCode,
      },
      select: profileSelect,
    });
  }

  private async hydrateFromOrders(id: string, phone: string) {
    const current = await this.prisma.customer.findUniqueOrThrow({ where: { id }, select: profileSelect });
    if (current.fullName) return current;
    const latest = await this.prisma.order.findFirst({
      where: { phone },
      orderBy: { createdAt: "desc" },
      select: {
        fullName: true,
        province: true,
        city: true,
        addressLine: true,
        postalCode: true,
      },
    });
    if (!latest) return current;
    return this.prisma.customer.update({
      where: { id },
      data: latest,
      select: profileSelect,
    });
  }
}
