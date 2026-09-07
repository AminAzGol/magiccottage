import { Inject, Injectable } from "@nestjs/common";
import { PrismaService } from "../prisma/prisma.service";
import { type SmsLookupTokens } from "./lookup-tokens";
import { SMS_MAX_RETRIES, SMS_RETRY_BATCH_SIZE, type SmsTemplateKey } from "./sms.constants";
import { SMS_SENDER, type SmsSendResult, type SmsSender } from "./sms-sender";
import { SmsTemplatesService } from "./sms-templates";

export type SendSmsInput = {
  idempotencyKey: string;
  receptor: string;
  message: string;
  sender?: string;
};

export type SendSmsTemplateInput = {
  idempotencyKey: string;
  receptor: string;
  template: SmsTemplateKey;
  tokens: SmsLookupTokens;
  sender?: string;
};

@Injectable()
export class SmsService {
  private readonly lookups = new Map<string, { template: string; tokens: SmsLookupTokens }>();

  constructor(
    private readonly prisma: PrismaService,
    private readonly templates: SmsTemplatesService,
    @Inject(SMS_SENDER) private readonly sender: SmsSender,
  ) {}

  async send(input: SendSmsInput) {
    const claimed = await this.claim(input);
    if (!claimed.send) return claimed.audit;
    return this.dispatch(claimed.audit, { retry: false });
  }

  async sendTemplate(input: SendSmsTemplateInput) {
    const spec = this.templates.require(input.template);
    const claimed = await this.claim({
      idempotencyKey: input.idempotencyKey,
      receptor: input.receptor,
      message: this.templates.render(input.template, input.tokens),
      sender: input.sender,
    });
    if (!claimed.send) return claimed.audit;
    this.lookups.set(claimed.audit.id, { template: spec.name, tokens: input.tokens });
    return this.dispatch(claimed.audit, { retry: false });
  }

  async retryFailedBatch() {
    const candidates = await this.prisma.smsAudit.findMany({
      where: { status: "FAILED", retryCount: { lt: SMS_MAX_RETRIES } },
      orderBy: { updatedAt: "asc" },
      take: SMS_RETRY_BATCH_SIZE,
    });

    const claimed: typeof candidates = [];
    for (const row of candidates) {
      const locked = await this.prisma.smsAudit.updateMany({
        where: { id: row.id, status: "FAILED", retryCount: { lt: SMS_MAX_RETRIES } },
        data: { status: "PENDING" },
      });
      if (locked.count === 1) claimed.push(row);
    }

    return Promise.all(claimed.map((row) => this.dispatch(row, { retry: true })));
  }

  private async dispatch(audit: { id: string; receptor: string; message: string; sender: string | null }, options: { retry: boolean }) {
    const result = await this.deliver(audit);
    return this.prisma.smsAudit.update({
      where: { id: audit.id },
      data: result.ok
        ? {
            status: "SENT",
            providerMessageId: result.messageId ?? null,
            providerStatus: result.providerStatus ?? null,
            error: null,
            ...(options.retry ? { retryCount: { increment: 1 } } : {}),
          }
        : {
            status: "FAILED",
            providerMessageId: result.messageId ?? null,
            providerStatus: result.providerStatus ?? null,
            error: result.error ?? "Unknown Kavenegar error",
            ...(options.retry ? { retryCount: { increment: 1 } } : {}),
          },
    });
  }

  private async deliver(audit: { id: string; receptor: string; message: string; sender: string | null }): Promise<SmsSendResult> {
    const lookup = this.lookups.get(audit.id);
    this.lookups.delete(audit.id);
    try {
      if (lookup) {
        const result = await this.sender.lookup({
          receptor: audit.receptor,
          template: lookup.template,
          token: lookup.tokens.token,
          token2: lookup.tokens.token2,
          token3: lookup.tokens.token3,
          token10: lookup.tokens.token10,
          token20: lookup.tokens.token20,
        });
        if (result.ok) return result;
      }
      return await this.sender.send({
        receptor: audit.receptor,
        message: audit.message,
        sender: audit.sender ?? undefined,
        localId: audit.id,
      });
    } catch (error) {
      return {
        ok: false,
        error: error instanceof Error && error.message ? error.message : "Unknown Kavenegar error",
      };
    }
  }

  private async claim(input: SendSmsInput) {
    try {
      const audit = await this.prisma.smsAudit.create({
        data: {
          idempotencyKey: input.idempotencyKey,
          receptor: input.receptor,
          message: input.message,
          sender: input.sender ?? null,
          status: "PENDING",
        },
      });
      return { audit, send: true };
    } catch (error) {
      if ((error as { code?: string }).code !== "P2002") throw error;
    }

    const existing = await this.prisma.smsAudit.findUniqueOrThrow({
      where: { idempotencyKey: input.idempotencyKey },
    });
    return { audit: existing, send: false };
  }
}
