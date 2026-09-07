import { Injectable, UnauthorizedException } from "@nestjs/common";
import { JwtService } from "@nestjs/jwt";
import * as argon2 from "argon2";
import { AdminLoginInput } from "@magic-cottage/shared";
import { PrismaService } from "../prisma/prisma.service";

@Injectable()
export class AdminAuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwt: JwtService,
  ) {}

  async login(dto: AdminLoginInput) {
    const user = await this.prisma.adminUser.findUnique({
      where: { username: dto.username },
    });
    if (!user || !(await argon2.verify(user.passwordHash, dto.password))) {
      throw new UnauthorizedException("نام کاربری یا گذرواژه نادرست است");
    }
    const token = await this.jwt.signAsync({
      typ: "admin",
      sub: user.id,
      username: user.username,
    });
    return { token, username: user.username };
  }
}
