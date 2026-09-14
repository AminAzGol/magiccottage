import { Injectable } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { ZibalProviderError } from "./payment-errors";

const GATEWAY = "https://gateway.zibal.ir";

const REQUEST_ERRORS: Record<number, string> = {
  102: "درگاه پرداخت پیدا نشد",
  103: "درگاه پرداخت غیرفعال است",
  104: "شناسه درگاه نامعتبر است",
  105: "مبلغ پرداخت کمتر از حد مجاز است",
  106: "نشانی بازگشت پرداخت نامعتبر است",
  113: "مبلغ از سقف تراکنش بیشتر است",
  115: "آی‌پی سرور در پنل درگاه ثبت نشده است",
  201: "قبلا تایید شده",
  202: "سفارش پرداخت نشده یا ناموفق بوده است",
  203: "شناسه پیگیری پرداخت نامعتبر است",
};

type ZibalRequestResponse = {
  result: number;
  trackId?: number | string;
  message?: string;
};

type ZibalVerifyResponse = {
  result: number;
  refNumber?: number | string;
  status?: number;
  message?: string;
};

@Injectable()
export class ZibalService {
  constructor(private readonly config: ConfigService) {}

  merchant() {
    return (this.config.get<string>("ZIBAL_MERCHANT") ?? "zibal").trim() || "zibal";
  }

  shopOrigin() {
    const origin = (this.config.get<string>("SHOP_ORIGIN") ?? "").trim().replace(/\/$/, "");
    if (!origin) {
      throw new ZibalProviderError("نشانی فروشگاه (SHOP_ORIGIN) تنظیم نشده است");
    }
    try {
      const url = new URL(origin);
      if (url.protocol !== "http:" && url.protocol !== "https:") throw new Error("bad protocol");
      return url.origin;
    } catch (error) {
      if (error instanceof ZibalProviderError) throw error;
      throw new ZibalProviderError("نشانی فروشگاه (SHOP_ORIGIN) نامعتبر است");
    }
  }

  startUrl(trackId: string) {
    return `${GATEWAY}/start/${encodeURIComponent(trackId)}`;
  }

  callbackUrl(orderCode: string) {
    return `${this.shopOrigin()}/order/${encodeURIComponent(orderCode)}/callback`;
  }

  async requestPayment(input: {
    amountRial: number;
    callbackUrl: string;
    orderId: string;
    mobile: string;
    description: string;
  }) {
    const body = await this.post<ZibalRequestResponse>("/v1/request", {
      merchant: this.merchant(),
      amount: input.amountRial,
      callbackUrl: input.callbackUrl,
      orderId: input.orderId,
      mobile: input.mobile,
      description: input.description,
    });
    if (body.result !== 100 || body.trackId == null || body.trackId === "") {
      throw new ZibalProviderError(
        this.describe(body.result, body.message, "درگاه پرداخت پاسخ نداد"),
        body.result,
      );
    }
    return { trackId: String(body.trackId), result: body.result };
  }

  async verify(trackId: string) {
    const body = await this.post<ZibalVerifyResponse>("/v1/verify", {
      merchant: this.merchant(),
      trackId: Number(trackId) || trackId,
    });
    if (body.result === 100 || body.result === 201) {
      return {
        ok: true as const,
        alreadyVerified: body.result === 201,
        refNumber: body.refNumber != null ? String(body.refNumber) : null,
        result: body.result,
        providerStatus: body.status,
      };
    }
    return {
      ok: false as const,
      result: body.result,
      providerStatus: body.status,
      message: this.describe(body.result, body.message, "پرداخت تایید نشد"),
    };
  }

  private describe(result: number | undefined, message: string | undefined, fallback: string) {
    if (result != null && REQUEST_ERRORS[result]) {
      return message ? `${REQUEST_ERRORS[result]} (${message})` : REQUEST_ERRORS[result];
    }
    return message || fallback;
  }

  private async post<T>(path: string, payload: Record<string, unknown>): Promise<T> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 15_000);
    try {
      const res = await fetch(`${GATEWAY}${path}`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify(payload),
        signal: controller.signal,
      });
      const text = await res.text();
      let data: T;
      try {
        data = text ? (JSON.parse(text) as T) : ({} as T);
      } catch {
        throw new ZibalProviderError(`پاسخ نامعتبر درگاه (${res.status})`);
      }
      if (!res.ok) {
        throw new ZibalProviderError(`ارتباط با درگاه پرداخت برقرار نشد (${res.status})`);
      }
      return data;
    } catch (error) {
      if (error instanceof ZibalProviderError) throw error;
      throw new ZibalProviderError("ارتباط با درگاه پرداخت برقرار نشد");
    } finally {
      clearTimeout(timer);
    }
  }
}
