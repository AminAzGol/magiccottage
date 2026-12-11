import { oauthScopeDetails } from "@magic-cottage/shared";

export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

const CSS = `
:root { color-scheme: light; }
* { box-sizing: border-box; }
body {
  margin: 0;
  min-height: 100vh;
  display: grid;
  place-items: center;
  padding: 24px 16px;
  background: #1a243b;
  color: #2b1b16;
  font-family: Tahoma, "Noto Naskh Arabic", "Noto Sans Arabic", sans-serif;
}
main {
  width: min(440px, 100%);
  padding: 28px 22px 22px;
  border: 2px solid #8a6127;
  border-radius: 18px;
  background: #f6ecd8;
  box-shadow: 0 18px 50px rgb(0 0 0 / 28%);
}
.brand { margin: 0 0 8px; color: #6f4413; font-size: 0.95rem; }
h1 { margin: 0 0 10px; font-size: 1.55rem; font-weight: 700; }
p { margin: 0 0 14px; line-height: 1.7; }
ul { margin: 0 0 16px; padding: 0; list-style: none; display: grid; gap: 8px; }
li {
  padding: 10px 12px;
  border-radius: 12px;
  background: #fffaf0;
  border: 1px solid #e0bd75;
}
li strong { display: block; }
li span { color: #6b4930; font-size: 0.92rem; }
form { display: grid; gap: 12px; }
label { display: grid; gap: 6px; font-weight: 700; }
input {
  width: 100%;
  min-height: 44px;
  padding: 8px 12px;
  border: 1.5px solid #8a6127;
  border-radius: 10px;
  background: #fff;
  color: inherit;
  font: inherit;
}
.actions { display: flex; flex-wrap: wrap; gap: 8px; }
button {
  min-height: 44px;
  padding: 8px 16px;
  border: 0;
  border-radius: 999px;
  background: #8a4030;
  color: #fffaf0;
  font: inherit;
  font-weight: 700;
  cursor: pointer;
}
button.ghost { background: transparent; color: #6f4413; border: 1.5px solid #8a6127; }
.error { color: #8f2f22; font-weight: 700; }
`;

function document(title: string, body: string) {
  return `<!DOCTYPE html>
<html lang="fa" dir="rtl">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<meta name="robots" content="noindex, nofollow" />
<title>${escapeHtml(title)}</title>
<style>${CSS}</style>
</head>
<body>
<main>
<p class="brand">کلبه جادویی</p>
${body}
</main>
</body>
</html>`;
}

export function oauthHiddenFields(params: Record<string, string>) {
  const keys = [
    "response_type",
    "client_id",
    "redirect_uri",
    "scope",
    "state",
    "code_challenge",
    "code_challenge_method",
    "resource",
  ];
  return keys
    .filter((key) => params[key])
    .map((key) => `<input type="hidden" name="${escapeHtml(key)}" value="${escapeHtml(params[key])}" />`)
    .join("");
}

export function renderOauthErrorPage(message: string) {
  return document("درخواست نامعتبر است", `<h1>درخواست نامعتبر است</h1><p>${escapeHtml(message)}</p>`);
}

export function renderOauthLoginPage(input: { clientName: string; error?: string; params: Record<string, string> }) {
  const error = input.error ? `<p class="error">${escapeHtml(input.error)}</p>` : "";
  return document(
    "ورود مدیر",
    `<h1>ورود مدیر</h1>
<p>برنامهٔ «${escapeHtml(input.clientName)}» می‌خواهد به فروشگاه وصل شود. برای ادامه وارد دفتر کلبه شوید.</p>
${error}
<form method="post" action="/oauth/authorize">
${oauthHiddenFields(input.params)}
<input type="hidden" name="decision" value="login" />
<label>نام کاربری<input name="username" autocomplete="username" required /></label>
<label>گذرواژه<input name="password" type="password" autocomplete="current-password" required /></label>
<button type="submit">ورود</button>
</form>`,
  );
}

export function renderOauthConsentPage(input: { clientName: string; scopes: string[]; params: Record<string, string> }) {
  const items = input.scopes
    .map((id) => {
      const details = oauthScopeDetails(id);
      const title = details?.title ?? id;
      const description = details?.description ?? "";
      return `<li><strong>${escapeHtml(title)}</strong><span>${escapeHtml(description)}</span></li>`;
    })
    .join("");
  return document(
    "اجازهٔ دسترسی",
    `<h1>اجازهٔ دسترسی</h1>
<p>برنامهٔ «${escapeHtml(input.clientName)}» این دسترسی‌ها را می‌خواهد. فقط اگر این برنامه را می‌شناسید اجازه بدهید.</p>
<ul>${items}</ul>
<form method="post" action="/oauth/authorize">
${oauthHiddenFields(input.params)}
<div class="actions">
<button type="submit" name="decision" value="approve">اجازه می‌دهم</button>
<button type="submit" name="decision" value="deny" class="ghost">رد می‌کنم</button>
</div>
</form>`,
  );
}
