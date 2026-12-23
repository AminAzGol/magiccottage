import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { canonicalHostRedirectUrl, requestHostname, requestProtocol } from "@/lib/site-redirect";

export function proxy(request: NextRequest) {
  const host = requestHostname(request.headers, request.nextUrl.host);
  const protocol = requestProtocol(request.headers, request.nextUrl.protocol);
  const destination = canonicalHostRedirectUrl({
    host,
    protocol,
    pathname: request.nextUrl.pathname,
    search: request.nextUrl.search,
  });
  if (!destination) return NextResponse.next();

  const current = `${protocol}://${host}${request.nextUrl.pathname}${request.nextUrl.search}`;
  if (destination === current) return NextResponse.next();

  return NextResponse.redirect(destination, 301);
}

export const config = {
  matcher: ["/((?!_next/static|_next/image).*)"],
};
