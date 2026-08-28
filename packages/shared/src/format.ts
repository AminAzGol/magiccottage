const tomanFormatter = new Intl.NumberFormat("fa-IR");

export function toPersianDigits(value: string | number): string {
  return String(value).replace(/\d/g, (d) => "۰۱۲۳۴۵۶۷۸۹"[Number(d)]);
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
