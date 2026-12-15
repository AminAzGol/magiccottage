import { Injectable } from "@nestjs/common";
import { Prisma, type PaymentAuditStatus } from "../generated/prisma/client.js";
import { PrismaService } from "../prisma/prisma.service";

type OrderRef = { id: string; code: string; phone: string; totalToman: number };

@Injectable()
export class PaymentAuditService {
  constructor(private readonly prisma: PrismaService) {}

  async start(order: OrderRef, provider = "zibal") {
    await this.prisma.paymentAudit.updateMany({
      where: { orderId: order.id, status: { in: ["PENDING", "REQUESTED"] } },
      data: { status: "CANCELLED", error: "درخواست پرداخت جدید جایگزین شد" },
    });
    return this.prisma.paymentAudit.create({
      data: {
        orderId: order.id,
        orderCode: order.code,
        phone: order.phone,
        amountToman: order.totalToman,
        status: "PENDING",
        provider,
      },
    });
  }

  findById(id: string) {
    return this.prisma.paymentAudit.findUnique({ where: { id } });
  }

  markRequested(id: string, trackId: string, providerResult?: number) {
    return this.patch(id, { status: "REQUESTED", trackId, providerResult, error: null });
  }

  markPaid(id: string, input: { trackId?: string; refNumber?: string | null; providerResult?: number; providerStatus?: number }) {
    return this.patch(id, {
      status: "PAID",
      trackId: input.trackId,
      refNumber: input.refNumber,
      providerResult: input.providerResult,
      providerStatus: input.providerStatus,
      error: null,
    });
  }

  markFailed(
    id: string,
    input: { error: string; trackId?: string; providerResult?: number; providerStatus?: number },
  ) {
    return this.patch(id, {
      status: "FAILED",
      error: input.error.slice(0, 2000),
      trackId: input.trackId,
      providerResult: input.providerResult,
      providerStatus: input.providerStatus,
    });
  }

  markCancelled(
    id: string,
    input: { error?: string; trackId?: string; providerResult?: number; providerStatus?: number } = {},
  ) {
    return this.patch(id, {
      status: "CANCELLED",
      error: input.error?.slice(0, 2000) ?? "پرداخت توسط کاربر لغو شد یا ناتمام ماند",
      trackId: input.trackId,
      providerResult: input.providerResult,
      providerStatus: input.providerStatus,
    });
  }

  findByTrackId(trackId: string) {
    return this.prisma.paymentAudit.findFirst({
      where: { trackId },
      orderBy: { createdAt: "desc" },
    });
  }

  findOpenForOrder(orderId: string) {
    return this.prisma.paymentAudit.findFirst({
      where: { orderId, status: { in: ["PENDING", "REQUESTED"] } },
      orderBy: { createdAt: "desc" },
    });
  }

  private patch(
    id: string,
    data: {
      status: PaymentAuditStatus;
      trackId?: string;
      refNumber?: string | null;
      providerResult?: number;
      providerStatus?: number;
      error?: string | null;
    },
  ) {
    const next: Prisma.PaymentAuditUpdateInput = { status: data.status };
    if (data.trackId !== undefined) next.trackId = data.trackId;
    if (data.refNumber !== undefined) next.refNumber = data.refNumber;
    if (data.providerResult !== undefined) next.providerResult = data.providerResult;
    if (data.providerStatus !== undefined) next.providerStatus = data.providerStatus;
    if (data.error !== undefined) next.error = data.error;
    return this.prisma.paymentAudit.update({ where: { id }, data: next });
  }
}
