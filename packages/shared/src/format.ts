const tomanFormatter = new Intl.NumberFormat("fa-IR");

export function toPersianDigits(value: string | number): string {
  return String(value).replace(/\d/g, (d) => "۰۱۲۳۴۵۶۷۸۹"[Number(d)]);
}

/** Persian/Arabic-Indic digits back to ASCII so typed input passes numeric validation. */
export function toLatinDigits(value: string): string {
  return value.replace(/[۰-۹٠-٩]/g, (d) => {
    const code = d.charCodeAt(0);
    return String(code >= 0x06f0 ? code - 0x06f0 : code - 0x0660);
  });
}

export function digitsOnly(value: string, maxLength?: number): string {
  const stripped = toLatinDigits(value).replace(/\D/g, "");
  return maxLength ? stripped.slice(0, maxLength) : stripped;
}

const IRAN_MOBILE_NATIONAL = /^09\d{9}$/;

/** Keeps a leading + and digits so people can type 09… or +98… */
export function sanitizePhoneInput(value: string, maxLength = 16): string {
  const latin = toLatinDigits(value);
  const plus = /^\s*[+＋]/.test(latin);
  const digits = latin.replace(/\D/g, "");
  const next = plus ? `+${digits}` : digits;
  return next.slice(0, maxLength);
}

/**
 * Accepts 09xxxxxxxxx, +989xxxxxxxxx, 00989xxxxxxxxx, or 989xxxxxxxxx
 * and returns the national 09xxxxxxxxx form.
 */
export function normalizeIranianMobile(value: string): string | null {
  const digits = toLatinDigits(value).replace(/\D/g, "");
  let national: string | null = null;
  if (IRAN_MOBILE_NATIONAL.test(digits)) national = digits;
  else if (/^9\d{9}$/.test(digits)) national = `0${digits}`;
  else if (/^989\d{9}$/.test(digits)) national = `0${digits.slice(2)}`;
  else if (/^00989\d{9}$/.test(digits)) national = `0${digits.slice(4)}`;
  else if (/^9809\d{9}$/.test(digits)) national = digits.slice(2);
  return national && IRAN_MOBILE_NATIONAL.test(national) ? national : null;
}

export function formatIranianMobile(value: string): string {
  const digits = normalizeIranianMobile(value) ?? digitsOnly(value);
  if (digits.length === 11) {
    return toPersianDigits(`${digits.slice(0, 4)} ${digits.slice(4, 7)} ${digits.slice(7)}`);
  }
  return toPersianDigits(value);
}

export function formatToman(amount: number): string {
  return `${tomanFormatter.format(amount)} تومان`;
}

export function formatNumberFa(value: number): string {
  return tomanFormatter.format(value);
}

export function persianYear(date: Date = new Date()): string {
  const formatted = new Intl.DateTimeFormat("en-US-u-ca-persian", {
    year: "numeric",
  }).format(date);
  return formatted.replace(/\D/g, "");
}

export function formatJalali(date: Date | string): string {
  const d = typeof date === "string" ? new Date(date) : date;
  return new Intl.DateTimeFormat("fa-IR-u-ca-persian", {
    year: "numeric",
    month: "long",
    day: "numeric",
  }).format(d);
}
