import { HttpException, HttpStatus } from "@nestjs/common";
import { SHOPPER_PAYMENT_RETRY } from "@magic-cottage/shared";

export { SHOPPER_PAYMENT_RETRY };

export class ZibalProviderError extends Error {
  constructor(
    message: string,
    readonly result?: number,
    readonly providerStatus?: number,
  ) {
    super(message);
    this.name = "ZibalProviderError";
  }
}

export class TorobPayProviderError extends Error {
  constructor(
    message: string,
    readonly code?: number,
  ) {
    super(message);
    this.name = "TorobPayProviderError";
  }
}

export function throwShopperPaymentRetry(): never {
  throw new HttpException(SHOPPER_PAYMENT_RETRY, HttpStatus.BAD_GATEWAY);
}
