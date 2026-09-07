export const SMS_SENDER = Symbol("SMS_SENDER");

export type SmsMessage = {
  receptor: string;
  message: string;
  sender?: string;
  localId?: string;
};

export type SmsLookupMessage = {
  receptor: string;
  template: string;
  token: string;
  token2?: string;
  token3?: string;
  token10?: string;
  token20?: string;
};

export type SmsSendResult = {
  ok: boolean;
  messageId?: string;
  providerStatus?: number;
  error?: string;
};

export type SmsTemplateSpec = {
  name: string;
  text: string;
};

export interface SmsSender {
  send(message: SmsMessage): Promise<SmsSendResult>;
  lookup(message: SmsLookupMessage): Promise<SmsSendResult>;
  ensureTemplates(templates: SmsTemplateSpec[]): Promise<void>;
}
