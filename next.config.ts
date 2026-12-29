import type { NextConfig } from "next";
import { PHASE_PRODUCTION_BUILD } from "next/constants";
import { buildDashboardAssets } from "./scripts/build-guard-dashboard.cjs";

const nextConfig: NextConfig = {
  trailingSlash: true,
  outputFileTracingIncludes: {
    "/play/bikes-demo": ["./public/play/bodee-bikes/index.html","./public/play/bodee-bikes/race.html"],
  },
  // Public build identity, frozen into both the loaded client and release route.
  env: { NEXT_PUBLIC_GUARD_RELEASE: process.env.VERCEL_DEPLOYMENT_ID || process.env.VERCEL_URL || "local" },
  async redirects() {
    return [
      { source: "/stats/", destination: "/admin/", permanent: false },
      { source: "/bmx/", destination: "/play/bodee-bikes/race.html?family=1", permanent: false },
      { source: "/play/bell-street-bmx/", destination: "/play/bodee-bikes/", permanent: false },
      { source: "/play/bell-street-bmx/bell-street.svg", destination: "/play/bodee-bikes/bodee-bikes.svg", permanent: false },
      { source: "/play/bell-street-bmx/bell-icon.svg", destination: "/play/bodee-bikes/bodee-icon.svg", permanent: false },
      { source: "/play/bell-street-bmx/:file+", destination: "/play/bodee-bikes/:file+", permanent: false },
    ];
  },
  async rewrites() {
    return [{ source: "/play/bodee-bikes/", destination: "/play/bodee-bikes/index.html" }];
  },
  async headers() {
    return [{ source: "/admin/:path*", headers: [
      { key: "X-Robots-Tag", value: "noindex, nofollow" },
      { key: "X-Frame-Options", value: "DENY" },
      { key: "Referrer-Policy", value: "no-referrer" },
    ] }, { source: "/play/bodee-bikes/:path*", headers: [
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
    ] }, { source: "/math-review/:path*", headers: [
      { key: "X-Robots-Tag", value: "noindex, nofollow" }
    ] }, { source: "/math-review/offline.js", headers: [
      { key: "Service-Worker-Allowed", value: "/math-review" }
    ] }, { source: "/guard-admin/:path*", headers: [
      { key: "Cache-Control", value: "public, max-age=0, must-revalidate" }
    ] }, { source: "/guard-admin/packed-:name([a-zA-Z0-9-]+).:ext(js|css)", headers: [
      { key: "Cache-Control", value: "public, max-age=31536000, immutable" }
    ] }, { source: "/guard-admin/family-games/v1/:file*", headers: [
      { key: "Cache-Control", value: "public, max-age=31536000, immutable" }
    ] }];
  },
  images: {
    unoptimized: true,
  },
};

export default async function config(phase: string): Promise<NextConfig> {
  if (phase !== PHASE_PRODUCTION_BUILD) return nextConfig;
  return { ...nextConfig, env: { ...nextConfig.env, ...await buildDashboardAssets() } };
}
