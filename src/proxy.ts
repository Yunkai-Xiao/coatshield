import { NextResponse, type NextRequest } from "next/server";
import { LOGIN_PATH, SESSION_COOKIE } from "@/shared/auth/constants";

// Optimistic check only: is there a session cookie at all? No database, no validation. The real
// check is GET /api/v1/me (and, from Phase 4a-2, every /api/v1/desk/* handler). A missing cookie
// goes to /login, which comes back here after sign-in.
export function proxy(request: NextRequest) {
  if (request.cookies.has(SESSION_COOKIE)) return NextResponse.next();
  const url = request.nextUrl.clone();
  const next = request.nextUrl.pathname + request.nextUrl.search;
  url.pathname = LOGIN_PATH;
  url.search = `?next=${encodeURIComponent(next)}`;
  return NextResponse.redirect(url, 307);
}

// "/dashboard/:path*" also matches "/dashboard" itself.
export const config = { matcher: ["/dashboard/:path*"] };
