import { createHash, randomBytes, timingSafeEqual } from "crypto";

export function randomToken(bytes = 32): string {
  return randomBytes(bytes).toString("base64url");
}

export function sha256(value: string): string {
  return createHash("sha256").update(value).digest("hex");
}

export function pkceS256(verifier: string): string {
  return createHash("sha256").update(verifier).digest("base64url");
}

export function safeEqual(left: string, right: string): boolean {
  const a = Buffer.from(left);
  const b = Buffer.from(right);
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}

const VERIFIER = /^[A-Za-z0-9._~-]{43,128}$/;
const CHALLENGE = /^[A-Za-z0-9_-]{43,128}$/;

export function isPkceVerifier(value: string): boolean {
  return VERIFIER.test(value);
}

export function isPkceChallenge(value: string): boolean {
  return CHALLENGE.test(value);
}

export function pkceMatches(verifier: string, challenge: string): boolean {
  if (!isPkceVerifier(verifier) || !isPkceChallenge(challenge)) return false;
  return safeEqual(pkceS256(verifier), challenge);
}
