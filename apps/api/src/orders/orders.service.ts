import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { CreateOrderInput, persianYear } from "@magic-cottage/shared";
import { Prisma } from "../generated/prisma/client.js";
import { PrismaService } from "../prisma/prisma.service";

@Injectable()
export class OrdersService {
  constructor(private readonly prisma: PrismaService) {}

  async create(dto: CreateOrderInput) {
    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        return await this.placeOrder(dto);
      } catch (error) {
        const code = (error as { code?: string }).code;
        if (code === "P2002" && attempt < 2) continue;
        throw error;
      }
    }
    throw new BadRequestException("ثبت سفارش ممکن نشد، دوباره تلاش کنید");
  }

  private async placeOrder(dto: CreateOrderInput) {
    return this.prisma.$transaction(async (tx) => {
      const shipping = await tx.shippingMethod.findUnique({
        where: { id: dto.shippingMethodId },
      });
      if (!shipping || !shipping.isActive) {
        throw new BadRequestException("روش ارسال نامعتبر است");
      }

      const ids = [...new Set(dto.items.map((item) => item.productId))];
      const products = await tx.product.findMany({ where: { id: { in: ids } } });
      const byId = new Map(products.map((product) => [product.id, product]));

      const merged = new Map<string, number>();
      for (const line of dto.items) {
        merged.set(line.productId, (merged.get(line.productId) ?? 0) + line.quantity);
      }

      const orderItems: Prisma.OrderItemCreateWithoutOrderInput[] = [];
      let subtotal = 0;

      for (const [productId, quantity] of merged) {
        const product = byId.get(productId);
        if (!product || !product.isActive) {
          throw new BadRequestException("یکی از کالاها دیگر در فروشگاه نیست");
        }
        const decremented = await tx.product.updateMany({
          where: { id: productId, isActive: true, stock: { gte: quantity } },
          data: { stock: { decrement: quantity } },
        });
        if (decremented.count !== 1) {
          throw new BadRequestException(`موجودی «${product.name}» کافی نیست`);
        }
        subtotal += product.priceToman * quantity;
        orderItems.push({
          product: { connect: { id: product.id } },
          productName: product.name,
          unitPriceToman: product.priceToman,
          quantity,
        });
      }

      const year = persianYear();
      const prefix = `MC-${year}-`;
      const last = await tx.order.findFirst({
        where: { code: { startsWith: prefix } },
        orderBy: { code: "desc" },
      });
      const next = last ? Number(last.code.slice(prefix.length)) + 1 : 1;
      const code = `${prefix}${String(next).padStart(4, "0")}`;

      return tx.order.create({
        data: {
          code,
          fullName: dto.fullName,
          phone: dto.phone,
          province: dto.province,
          city: dto.city,
          addressLine: dto.addressLine,
          postalCode: dto.postalCode,
          notes: dto.notes,
          shippingMethodId: shipping.id,
          shippingName: shipping.name,
          subtotalToman: subtotal,
          shippingToman: shipping.priceToman,
          totalToman: subtotal + shipping.priceToman,
          items: { create: orderItems },
        },
        include: { items: true },
      });
    });
  }

  async lookup(code: string, phone: string) {
    const order = await this.prisma.order.findFirst({
      where: { code: code.trim(), phone },
      include: { items: true },
    });
    if (!order) throw new NotFoundException("سفارشی با این مشخصات پیدا نشد");
    return order;
  }

  async byCode(code: string) {
    const order = await this.prisma.order.findUnique({
      where: { code },
      include: { items: true },
    });
    if (!order) throw new NotFoundException("سفارش پیدا نشد");
    return order;
  }
}
