import { clerkMiddleware } from "@clerk/nextjs/server";
import { NextResponse } from "next/server";
import { guardRoute, GUARD_ORIGIN, BOOKS_ORIGIN, isBikesEntry } from "./shared/guard-domain";

export default clerkMiddleware((_auth, request) => {
  if (process.env.BODEE_FAMILY_ACCOUNTS_ENABLED === "true" &&
      (request.method === "GET" || request.method === "HEAD") && isBikesEntry(request.nextUrl.pathname)) {
    const url = new URL(request.url);
    // The timed race is a child frame. Keep local, unpaired play available.
    const timed = url.pathname.endsWith("/race.html") && url.searchParams.get("guard") === "1" &&
      request.headers.get("sec-fetch-dest") === "iframe";
    const canonical = url.origin === "https://bodeebooks.com" || url.origin === GUARD_ORIGIN;
    const connected = request.cookies.has("__Host-bodee-game-profile") || request.cookies.has("__Host-bodee-private");
    if (canonical || (url.origin === BOOKS_ORIGIN && connected && !timed)) {
      const destination = canonical ? url.pathname + url.search : "/play/family-bikes/";
      const redirect = NextResponse.redirect(BOOKS_ORIGIN + destination, 307);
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
