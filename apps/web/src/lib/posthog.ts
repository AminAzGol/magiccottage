const TOKEN_RE = /^phc_[A-Za-z0-9]+$/;

export function posthogProjectToken(): string | undefined {
  const token = process.env.NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN?.trim();
  if (!token || !TOKEN_RE.test(token)) return undefined;
  return token;
}

export function posthogApiHost(): string {
  const raw = process.env.NEXT_PUBLIC_POSTHOG_HOST?.trim() || "https://us.i.posthog.com";
  try {
    const url = new URL(raw);
    if (url.protocol !== "https:" && url.protocol !== "http:") return "https://us.i.posthog.com";
    return url.origin;
  } catch {
    return "https://us.i.posthog.com";
  }
}

export function posthogUiHost(apiHost: string): string {
  if (apiHost.includes("eu.i.posthog.com") || apiHost.includes("eu.posthog.com")) {
    return "https://eu.posthog.com";
  }
  if (apiHost.includes("us.i.posthog.com") || apiHost.includes("us.posthog.com")) {
    return "https://us.posthog.com";
  }
  return apiHost;
}
