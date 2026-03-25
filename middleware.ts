import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

/** Avoid dynamic [slug] handling static asset paths (and noisy dev errors). */
export function middleware(request: NextRequest) {
  const p = request.nextUrl.pathname;
  if (p === "/favicon.ico" || p === "/robots.txt") {
    return new NextResponse(null, { status: 204 });
  }
  return NextResponse.next();
}

export const config = {
  matcher: ["/favicon.ico", "/robots.txt"],
};
