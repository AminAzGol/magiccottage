import { Inject, Injectable } from "@nestjs/common";
import { Prisma } from "../generated/prisma/client.js";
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
  requireLookup?: boolean;
};

type LookupSend = {
  template: string;
  tokens: SmsLookupTokens;
  requireLookup: boolean;
};

@Injectable()
export class SmsService {
  private readonly lookups = new Map<string, LookupSend>();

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
    const requireLookup = input.requireLookup ?? false;
    const claimed = await this.claim({
      idempotencyKey: input.idempotencyKey,
      receptor: input.receptor,
      message: this.templates.render(input.template, input.tokens),
      sender: input.sender,
      lookupTemplate: spec.name,
      lookupTokens: input.tokens,
      requireLookup,
    });
    if (!claimed.send) return claimed.audit;
    this.lookups.set(claimed.audit.id, { template: spec.name, tokens: input.tokens, requireLookup });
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

  private async dispatch(
    audit: {
      id: string;
      receptor: string;
      message: string;
      sender: string | null;
      lookupTemplate?: string | null;
      lookupTokens?: Prisma.JsonValue | null;
      requireLookup?: boolean;
    },
    options: { retry: boolean },
  ) {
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

  private async deliver(audit: {
    id: string;
    receptor: string;
    message: string;
    sender: string | null;
    lookupTemplate?: string | null;
    lookupTokens?: Prisma.JsonValue | null;
    requireLookup?: boolean;
  }): Promise<SmsSendResult> {
    const lookup = this.lookups.get(audit.id) ?? lookupFromAudit(audit);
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
        if (result.ok || lookup.requireLookup) return result;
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

  private async claim(
    input: SendSmsInput & {
      lookupTemplate?: string;
      lookupTokens?: SmsLookupTokens;
      requireLookup?: boolean;
    },
  ) {
    try {
      const audit = await this.prisma.smsAudit.create({
        data: {
          idempotencyKey: input.idempotencyKey,
          receptor: input.receptor,
          message: input.message,
          sender: input.sender ?? null,
          lookupTemplate: input.lookupTemplate ?? null,
          lookupTokens: input.lookupTokens ?? undefined,
          requireLookup: input.requireLookup ?? false,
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

function lookupFromAudit(audit: {
  lookupTemplate?: string | null;
  lookupTokens?: Prisma.JsonValue | null;
  requireLookup?: boolean;
}): LookupSend | null {
  if (!audit.lookupTemplate) return null;
  const tokens = parseLookupTokens(audit.lookupTokens);
  if (!tokens) return null;
  return { template: audit.lookupTemplate, tokens, requireLookup: audit.requireLookup ?? false };
}

function parseLookupTokens(value: Prisma.JsonValue | null | undefined): SmsLookupTokens | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const row = value as Record<string, unknown>;
  if (typeof row.token !== "string" || !row.token) return null;
  const tokens: SmsLookupTokens = { token: row.token };
  for (const key of ["token2", "token3", "token10", "token20"] as const) {
    const part = row[key];
    if (typeof part === "string" && part) tokens[key] = part;
  }
  return tokens;
}
