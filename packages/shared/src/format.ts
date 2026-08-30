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
