"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { api, setAdminToken } from "../../lib/api";

export function AdminLoginPage() {
  const router = useRouter();
  const [username, setUsername] = useState("admin");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    setError("");
    try {
      const result = await api<{ token: string }>("/admin/auth/login", {
        method: "POST",
        body: JSON.stringify({ username, password }),
      });
      setAdminToken(result.token);
      router.push("/admin/products");
    } catch {
      setError("ورود ناموفق بود");
    }
  }

  return (
    <section className="form-panel panel" style={{ maxWidth: 420, margin: "40px auto" }}>
      <h1>ورود نگهبان کلبه</h1>
      <form onSubmit={onSubmit}>
        <label className="form-row">
          نام کاربری
          <input value={username} onChange={(e) => setUsername(e.target.value)} />
        </label>
        <label className="form-row">
          گذرواژه
          <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} />
        </label>
        {error ? <p className="error">{error}</p> : null}
        <button className="wax-seal" type="submit">
          ورود
        </button>
      </form>
    </section>
  );
}
