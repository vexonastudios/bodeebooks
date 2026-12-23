import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  trailingSlash: true,
  // Public build identity, frozen into both the loaded client and release route.
  env: { NEXT_PUBLIC_GUARD_RELEASE: process.env.VERCEL_DEPLOYMENT_ID || process.env.VERCEL_URL || "local" },
  async redirects() {
    return [{ source: "/bmx/", destination: "/play/bell-street-bmx/race.html?family=1", permanent: false }];
  },
  async rewrites() {
    return [{ source: "/play/bell-street-bmx/", destination: "/play/bell-street-bmx/index.html" }];
  },
  async headers() {
    return [{ source: "/play/bell-street-bmx/:path*", headers: [
      { key: "X-Robots-Tag", value: "noindex, nofollow" },
      { key: "X-Content-Type-Options", value: "nosniff" }
    ] }, { source: "/guard-parent-sw.js", headers: [
      { key: "Cache-Control", value: "no-cache, no-store, must-revalidate" },
      { key: "Service-Worker-Allowed", value: "/" }
    ] }, { source: "/guard-parent.webmanifest", headers: [
      { key: "Cache-Control", value: "public, max-age=0, must-revalidate" }
    ] }, { source: "/test-3-review/:path*", headers: [
      { key: "X-Robots-Tag", value: "noindex, nofollow" }
    ] }, { source: "/test-3-review/offline.js", headers: [
      { key: "Service-Worker-Allowed", value: "/test-3-review" }
    ] }, { source: "/guard-admin/:path*", headers: [
      { key: "Cache-Control", value: "public, max-age=0, must-revalidate" }
    ] }, { source: "/guard-admin/family-games/v1/:file*", headers: [
      { key: "Cache-Control", value: "public, max-age=31536000, immutable" }
    ] }];
  },
  images: {
    unoptimized: true,
  },
};

export default nextConfig;
