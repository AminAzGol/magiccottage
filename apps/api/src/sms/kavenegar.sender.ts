import { Injectable } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { KavenegarApi, type KavenegarEntry } from "kavenegar";
import type {
  SmsLookupMessage,
  SmsSendResult,
  SmsSender,
  SmsMessage,
  SmsTemplateSpec,
} from "./sms-sender";

type KavenegarEnvelope = {
  return?: { status?: number; message?: string };
  entries?: unknown;
};

@Injectable()
export class KavenegarSmsSender implements SmsSender {
  private readonly api: ReturnType<typeof KavenegarApi> | null;
  private readonly apikey?: string;
  private readonly defaultSender?: string;
  private readonly sourceUrl?: string;
  private readonly sourceName: string;

  constructor(config: ConfigService) {
    const apikey = config.get<string>("KAVENEGAR_API_KEY")?.trim();
    const sender = config.get<string>("KAVENEGAR_SENDER")?.trim();
    this.apikey = apikey || undefined;
    this.api = apikey ? KavenegarApi({ apikey }) : null;
    this.defaultSender = sender || undefined;
    const sourceUrl = config.get<string>("KAVENEGAR_SOURCE_URL")?.trim() || config.get<string>("SHOP_ORIGIN")?.trim();
    this.sourceUrl = sourceUrl?.startsWith("https://") ? sourceUrl.replace(/\/$/, "") : undefined;
    this.sourceName = config.get<string>("KAVENEGAR_SOURCE_NAME")?.trim() || "کلبه همه‌چی فروشی";
  }

  async send(message: SmsMessage): Promise<SmsSendResult> {
    const api = this.api;
    if (!api) {
      return { ok: false, error: "Kavenegar is not configured (missing KAVENEGAR_API_KEY)" };
    }

    const sender = message.sender?.trim() || this.defaultSender;
    try {
      return await new Promise((resolve) => {
        api.Send(
          {
            receptor: message.receptor,
            message: message.message,
            ...(sender ? { sender } : {}),
            ...(message.localId ? { localid: message.localId } : {}),
          },
          (entries, status, statusMessage) => {
            resolve(this.toResult(entries, status, statusMessage));
          },
        );
      });
    } catch (error) {
      return { ok: false, error: this.errorMessage(error) };
    }
  }

  async lookup(message: SmsLookupMessage): Promise<SmsSendResult> {
    if (!this.apikey) {
      return { ok: false, error: "Kavenegar is not configured (missing KAVENEGAR_API_KEY)" };
    }
    try {
      const body = await this.request("verify/lookup.json", {
        receptor: message.receptor,
        template: message.template,
        token: message.token,
        ...(message.token2 ? { token2: message.token2 } : {}),
        ...(message.token3 ? { token3: message.token3 } : {}),
        ...(message.token10 ? { token10: message.token10 } : {}),
        ...(message.token20 ? { token20: message.token20 } : {}),
      });
      return this.envelopeToResult(body);
    } catch (error) {
      return { ok: false, error: this.errorMessage(error) };
    }
  }

  async ensureTemplates(templates: SmsTemplateSpec[]): Promise<void> {
    if (!this.apikey) return;
    const existing = await this.listTemplates();
    for (const template of templates) {
      const remote = existing.find((row) => row.name.toLowerCase() === template.name.toLowerCase());
      if (!remote) {
        await this.addTemplate(template);
        continue;
      }
      if (normalizeTemplateText(remote.text) !== normalizeTemplateText(template.text)) {
        await this.updateTemplate(remote.id, template);
      }
    }
  }

  private async listTemplates() {
    const body = await this.request("verify/templatelist.json");
    const entries = Array.isArray(body.entries) ? body.entries : [];
    return entries.flatMap((row) => {
      if (!row || typeof row !== "object") return [];
      const rec = row as Record<string, unknown>;
      const name = String(rec.name ?? "");
      const id = String(rec.id ?? rec.templateid ?? "");
      const text = String(rec.smsMessage ?? rec.smsmessage ?? rec.textmessage ?? "");
      return name && id ? [{ id, name, text }] : [];
    });
  }

  private templateFields(template: SmsTemplateSpec) {
    return {
      name: template.name,
      sourceType: "0",
      sendMethod: "1",
      fallBackMethod: "2",
      switchTTL: "2",
      sourceName: this.sourceName,
      ...(this.sourceUrl ? { sourceUrl: this.sourceUrl } : {}),
      textMessage: template.text,
      voiceMessage: template.text,
    };
  }

  private async addTemplate(template: SmsTemplateSpec) {
    await this.request("verify/addtemplate.json", this.templateFields(template));
  }

  private async updateTemplate(id: string, template: SmsTemplateSpec) {
    await this.request("verify/updatetemplate.json", {
      templateId: id,
      ...this.templateFields(template),
    });
  }

  private async request(path: string, params?: Record<string, string>) {
    const url = new URL(`https://api.kavenegar.com/v1/${this.apikey}/${path}`);
    if (params) {
      for (const [key, value] of Object.entries(params)) url.searchParams.set(key, value);
    }
    const res = await fetch(url);
    const body = (await res.json()) as KavenegarEnvelope;
    const status = body.return?.status;
    if (status !== 200) {
      throw new Error(body.return?.message?.trim() || `Kavenegar error ${status ?? res.status}`);
    }
    return body;
  }

  private envelopeToResult(body: KavenegarEnvelope): SmsSendResult {
    const entries = Array.isArray(body.entries) ? body.entries : body.entries ? [body.entries] : null;
    return this.toResult(entries as KavenegarEntry[] | string | null, body.return?.status, body.return?.message);
  }

  private toResult(
    entries: KavenegarEntry[] | string | null,
    status?: number,
    statusMessage?: string,
  ): SmsSendResult {
    const error = this.formatError(entries, status, statusMessage);
    if (status === 200 && Array.isArray(entries) && entries[0]) {
      return {
        ok: true,
        messageId: String(entries[0].messageid),
        providerStatus: status,
      };
    }
    return {
      ok: false,
      providerStatus: typeof status === "number" ? status : undefined,
      error,
    };
  }

  private formatError(
    entries: KavenegarEntry[] | string | null,
    status?: number,
    statusMessage?: string,
  ): string {
    if (typeof statusMessage === "string" && statusMessage.trim()) return statusMessage.trim();
    if (typeof entries === "string" && entries.trim()) return entries.trim();
    if (typeof status === "number" && status !== 200) return `Kavenegar error ${status}`;
    return "Unknown Kavenegar error";
  }

  private errorMessage(error: unknown) {
    if (error instanceof Error && error.message) return error.message;
    return "Unknown Kavenegar error";
  }
}

function normalizeTemplateText(value: string) {
  return value.replace(/\r\n/g, "\n").trim();
}
