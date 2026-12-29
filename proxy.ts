import { clerkMiddleware } from "@clerk/nextjs/server";
import { NextResponse } from "next/server";
import { guardRoute, GUARD_ORIGIN, BOOKS_ORIGIN, isBikesEntry } from "./shared/guard-domain";

export default clerkMiddleware((_auth, request) => {
  if (process.env.BODEE_FAMILY_ACCOUNTS_ENABLED === "true" &&
      (request.method === "GET" || request.method === "HEAD") && isBikesEntry(request.nextUrl.pathname)) {
    const url = new URL(request.url);
    // Only the framed family launcher and its nested crew view may use
    // the original HTML. Both wait for the managed parent frame to start.
    const frame = request.headers.get("sec-fetch-dest") === "iframe";
    const timed = frame && url.pathname.endsWith("/race.html") && url.searchParams.get("guard") === "1";
    const crew = frame && request.headers.get("sec-fetch-site") === "same-origin" && url.pathname.endsWith("/index.html") && url.searchParams.get("crew") === "1";
    if (!(timed || crew) || url.origin !== BOOKS_ORIGIN) {
      const redirect = NextResponse.redirect(BOOKS_ORIGIN + "/play/family-bikes/", 307);
      redirect.headers.set("Cache-Control", "private, no-store");
      return redirect;
    }
  }
  const route = guardRoute(request.url, request.method, process.env.BODEEGUARD_APP_REDIRECTS_ENABLED === "true");
  if (!route) return NextResponse.next();
  const response = route.kind === "rewrite" ? NextResponse.rewrite(route.url) : NextResponse.redirect(route.url, 307);
  response.headers.set("Cache-Control", "private, no-store");
  return response;
}, request => new URL(request.url).origin === GUARD_ORIGIN ? {
  signInUrl: GUARD_ORIGIN + "/sign-in/",
  signUpUrl: GUARD_ORIGIN + "/sign-up/",
} : {});

export const config = {
  matcher: [
    "/play/bodee-bikes/:entry(index.html|race.html|couch.html)",
    "/((?!_next|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest)).*)",
    "/(api|trpc)(.*)",
    "/__clerk/:path*",
  ],
};
