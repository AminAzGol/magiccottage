export const SMS_MAX_RETRIES = 3;
export const SMS_RETRY_BATCH_SIZE = 10;
export const SMS_RETRY_INTERVAL_MS = 20_000;

export const SMS_TEMPLATES = {
  loginOtp: "login-otp",
  orderPlaced: "order-placed",
  adminOrderDigest: "admin-order-digest",
} as const;

export type SmsTemplateKey = (typeof SMS_TEMPLATES)[keyof typeof SMS_TEMPLATES];
