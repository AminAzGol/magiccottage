export const SITE_NAME = "کلبه همه‌چی فروشی";

export function ShopWordmark({ className }: { className?: string }) {
  return (
    <img
      src="/typography-light.svg"
      alt={SITE_NAME}
      className={className}
      width={2450}
      height={320}
      draggable={false}
    />
  );
}
