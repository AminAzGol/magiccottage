import { Injectable } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { TorobPayProviderError } from "./payment-errors";
import { buildTorobCartList } from "./torobpay-cart";

const DEFAULT_BASE = "https://cpg.torobpay.com";

type TorobEnvelope<T> = {
  successful: boolean;
  response?: T;
  error?: { code?: number; message?: string; user_message?: string };
};

type TokenResponse = {
  paymentToken: string;
  paymentPageUrl: string;
};

type TransactionResponse = {
  transactionId?: string;
};

@Injectable()
export class TorobPayService {
  private cachedToken: { value: string; expiresAt: number } | null = null;

  constructor(private readonly config: ConfigService) {}

  enabled() {
    if (this.config.get<string>("TOROBPAY_ENABLED")?.trim().toLowerCase() !== "true") return false;
    return Boolean(this.clientId() && this.clientSecret() && this.username() && this.password());
  }

  private baseUrl() {
    return (this.config.get<string>("TOROBPAY_BASE_URL")?.trim() || DEFAULT_BASE).replace(/\/$/, "");
  }

  private clientId() {
    return this.config.get<string>("TOROBPAY_CLIENT_ID")?.trim() || "";
  }

  private clientSecret() {
    return this.config.get<string>("TOROBPAY_CLIENT_SECRET")?.trim() || "";
  }

  private username() {
    return this.config.get<string>("TOROBPAY_USERNAME")?.trim() || "";
  }

  private password() {
    return this.config.get<string>("TOROBPAY_PASSWORD")?.trim() || "";
  }

  shopOrigin() {
    const origin = (this.config.get<string>("SHOP_ORIGIN") ?? "").trim().replace(/\/$/, "");
    if (!origin) {
      throw new TorobPayProviderError("نشانی فروشگاه (SHOP_ORIGIN) تنظیم نشده است");
    }
    return origin;
  }

  returnUrl(orderCode: string) {
    return `${this.shopOrigin()}/api/orders/${encodeURIComponent(orderCode)}/torobpay/callback`;
  }

  async checkEligibility(amountRial: number) {
    if (!this.enabled()) return { eligible: false, messageTitle: "", description: "" };
    const data = await this.authGet<{ eligible: boolean; message_title?: string; description?: string }>(
      `/api/online/offer/v1/eligible?amount=${encodeURIComponent(String(amountRial))}`,
    );
    return {
      eligible: Boolean(data.eligible),
      messageTitle: data.message_title ?? "",
      description: data.description ?? "",
    };
  }

  async requestPayment(input: {
    order: {
      code: string;
      phone: string;
      fullName: string;
      province: string;
      city: string;
      addressLine: string;
      postalCode: string;
      subtotalToman: number;
      shippingToman: number;
      totalToman: number;
      items: {
        id: string;
        productName: string;
        skuLabel: string | null;
        pieceName: string | null;
        quantity: number;
        lineTotalToman: number;
      }[];
    };
    transactionId: string;
    categoryFallback?: string;
  }) {
    const amountRial = input.order.totalToman * 10;
    const cartList = buildTorobCartList({
      orderCode: input.order.code,
      subtotalToman: input.order.subtotalToman,
      shippingToman: input.order.shippingToman,
      totalToman: input.order.totalToman,
      items: input.order.items.map((item) => ({
        ...item,
        category: input.categoryFallback ?? "عمومی",
      })),
    });

    const data = await this.authPost<TokenResponse>("/api/online/payment/v1/token", {
      amount: amountRial,
      discountAmount: 0,
      externalSourceAmount: 0,
      mobile: input.order.phone,
      paymentMethodTypeDto: "ONLINE_CREDIT",
      returnURL: this.returnUrl(input.order.code),
      transactionId: input.transactionId,
      cartList,
      address: input.order.addressLine,
      postalCode: input.order.postalCode,
      name_full_customer: input.order.fullName,
      city: input.order.city,
      province: input.order.province,
      number_phone_registration: input.order.phone,
    });

    if (!data.paymentToken || !data.paymentPageUrl) {
      throw new TorobPayProviderError("پاسخ درگاه ترب‌پی ناقص بود");
    }
    return { paymentToken: data.paymentToken, paymentPageUrl: data.paymentPageUrl };
  }

  async verify(paymentToken: string) {
    const data = await this.authPost<TransactionResponse>("/api/online/payment/v1/verify", {
      paymentToken,
    });
    return { transactionId: data.transactionId ?? null };
  }

  async settle(paymentToken: string) {
    const data = await this.authPost<TransactionResponse>("/api/online/payment/v1/settle", {
      paymentToken,
    });
    return { transactionId: data.transactionId ?? null };
  }

  async revert(paymentToken: string) {
    await this.authPost<TransactionResponse>("/api/online/payment/v1/revert", { paymentToken });
  }

  async cancel(paymentToken: string) {
    await this.authPost<TransactionResponse>("/api/online/payment/v1/cancel", { paymentToken });
  }

  private async accessToken() {
    const now = Date.now();
    if (this.cachedToken && this.cachedToken.expiresAt > now) {
      return this.cachedToken.value;
    }
    const basic = Buffer.from(`${this.clientId()}:${this.clientSecret()}`).toString("base64");
    const res = await this.fetchRaw(`${this.baseUrl()}/api/online/v1/oauth/token`, {
      method: "POST",
      headers: {
        Authorization: `Basic ${basic}`,
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify({ username: this.username(), password: this.password() }),
    });
    const body = res.json as { access_token?: string };
    if (!body.access_token) {
      throw new TorobPayProviderError("دریافت توکن ترب‌پی ناموفق بود");
    }
    this.cachedToken = { value: body.access_token, expiresAt: now + 55 * 60 * 1000 };
    return body.access_token;
  }

  private async authGet<T>(path: string) {
    const token = await this.accessToken();
    const res = await this.fetchRaw(`${this.baseUrl()}${path}`, {
      method: "GET",
      headers: { Authorization: `Bearer ${token}`, Accept: "application/json" },
    });
    return this.unwrap<T>(res.json);
  }

  private async authPost<T>(path: string, payload: Record<string, unknown>) {
    const token = await this.accessToken();
    const res = await this.fetchRaw(`${this.baseUrl()}${path}`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify(payload),
    });
    return this.unwrap<T>(res.json);
  }

  private unwrap<T>(json: unknown): T {
    const envelope = json as TorobEnvelope<T>;
    if (envelope?.successful && envelope.response != null) {
      return envelope.response;
    }
    const err = envelope?.error;
    const message = err?.user_message || err?.message || "درخواست ترب‌پی ناموفق بود";
    throw new TorobPayProviderError(message, err?.code);
  }

  private async fetchRaw(url: string, init: RequestInit) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 20_000);
    try {
      const res = await fetch(url, { ...init, signal: controller.signal });
      const text = await res.text();
      let json: unknown;
      try {
        json = text ? JSON.parse(text) : {};
      } catch {
        throw new TorobPayProviderError(`پاسخ نامعتبر ترب‌پی (${res.status})`);
      }
      if (!res.ok) {
        try {
          this.unwrap(json);
        } catch (error) {
          if (error instanceof TorobPayProviderError) throw error;
        }
        throw new TorobPayProviderError(`ارتباط با ترب‌پی برقرار نشد (${res.status})`);
      }
      return { json };
    } catch (error) {
      if (error instanceof TorobPayProviderError) throw error;
      throw new TorobPayProviderError("ارتباط با ترب‌پی برقرار نشد");
    } finally {
      clearTimeout(timer);
    }
  }
}