import { NextResponse, type NextRequest } from "next/server";
import { getSessionCookie } from "better-auth/cookies";

// Fast redirect for signed-out visitors. Pages still verify the session server-side.
export function proxy(request: NextRequest) {
  if (!getSessionCookie(request)) {
    return NextResponse.redirect(new URL("/sign-in", request.url));
  }
  return NextResponse.next();
}

export const config = {
  // /api/ingest signs itself in with a key (the iPhone's Shortcut has no session), so it skips the cookie check.
  // The manifest, icons and service worker stay public: the phone fetches them when installing, before any sign-in.
  matcher: ["/((?!sign-in|api/auth|api/ingest$|_next/static|_next/image|favicon.ico|backdrops/|manifest.webmanifest$|icon$|apple-icon$|sw\.js$|offline\.html$).*)"],
};
