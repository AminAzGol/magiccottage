import { Link } from "react-router";

export function NotFoundPage() {
  return (
    <section className="form-panel panel" style={{ textAlign: "center" }}>
      <h1>این اتاق در کلبه نیست</h1>
      <p>صفحه پیدا نشد.</p>
      <Link to="/" className="wax-seal">
        بازگشت به خانه
      </Link>
    </section>
  );
}
