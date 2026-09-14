import { normalizeIranianMobile } from "@magic-cottage/shared";

const TOKEN_RE = /^phc_[A-Za-z0-9]+$/;

type PosthogPerson = { id?: string; name?: string };

let identifiedPerson: { distinctId: string; properties: Record<string, string> } | null = null;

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

export function identifyPosthogByPhone(phone?: string | null, person?: PosthogPerson) {
  if (!posthogProjectToken()) return;
  const normalized = phone ? normalizeIranianMobile(phone) : null;
  if (!normalized) return;

  const properties: Record<string, string> = { phone: normalized };
  if (person?.id) properties.customer_id = person.id;
  if (person?.name?.trim()) properties.name = person.name.trim();
  identifiedPerson = { distinctId: normalized, properties };
  void applyPosthogIdentify();
}

export function onPosthogLoaded() {
  void applyPosthogIdentify();
}

export function resetPosthogIdentity() {
  identifiedPerson = null;
  if (!posthogProjectToken()) return;
  void import("posthog-js").then(({ default: posthog }) => {
    posthog.reset();
  });
}

async function applyPosthogIdentify() {
  if (!identifiedPerson) return;
  const { default: posthog } = await import("posthog-js");
  posthog.identify(identifiedPerson.distinctId, identifiedPerson.properties);
}
