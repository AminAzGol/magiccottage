import Link from "next/link";

export function NotFoundPage() {
  return (
    <div className="empty-state">
      <p className="empty-state-mark" aria-hidden="true">
        ✦
      </p>
      <h1 className="empty-state-title">این اتاق در کلبه نیست</h1>
      <p>صفحه‌ای که دنبالش بودید پیدا نشد.</p>
      <div className="form-actions">
        <Link href="/" className="wax-seal wax-seal--ghost">
          بازگشت به خانه
        </Link>
        <Link href="/shop" className="wax-seal">
          گشتی در فروشگاه
        </Link>
      </div>
    </div>
  );
}
