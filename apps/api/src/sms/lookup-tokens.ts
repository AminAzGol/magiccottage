import { toLatinDigits, toPersianDigits } from "@magic-cottage/shared";

const TOKEN_MAX = 100;

export type SmsLookupTokens = {
  token: string;
  token2?: string;
  token3?: string;
  token10?: string;
  token20?: string;
};

const TOKEN_KEYS = ["token20", "token10", "token3", "token2", "token"] as const;

export function lookupToken(value: string, maxSpaces = 0) {
  let text = value.replace(/[\n\r_]/g, "-").trim();
  if (maxSpaces <= 0) {
    text = text.replace(/\s+/g, "-");
  } else {
    const parts = text.split(/\s+/).filter(Boolean);
    if (parts.length > maxSpaces + 1) {
      text = [...parts.slice(0, maxSpaces), parts.slice(maxSpaces).join("-")].join(" ");
    } else {
      text = parts.join(" ");
    }
  }
  return text.slice(0, TOKEN_MAX);
}

export function renderTemplate(text: string, tokens: SmsLookupTokens) {
  let out = text;
  for (const key of TOKEN_KEYS) {
    const value = tokens[key];
    if (value == null || value === "") continue;
    out = out.replaceAll(`%${key}`, value);
  }
  return out;
}

export function loginOtpTokens(code: string): SmsLookupTokens {
  return { token: lookupToken(toLatinDigits(code)) };
}

export function orderPlacedTokens(order: { code: string; totalToman: number }): SmsLookupTokens {
  return {
    token: lookupToken(toPersianDigits(order.code)),
    token2: lookupToken(`${toPersianDigits(order.totalToman)}تومان`),
  };
}

export function adminOrderDigestTokens(input: {
  intervalHours: number;
  placedCount: number;
  cancelledCount: number;
}): SmsLookupTokens {
  return {
    token: lookupToken(toPersianDigits(input.intervalHours)),
    token2: lookupToken(toPersianDigits(input.placedCount)),
    token3: lookupToken(toPersianDigits(input.cancelledCount)),
  };
}
