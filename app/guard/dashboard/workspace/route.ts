import { auth, currentUser } from "@clerk/nextjs/server";
import { cloudApi, CloudApiError } from "../cloud-api";
import assets from "./styles.json";
import workspace from "../generated/workspace.json";
import mediaPanels from "../generated/media.json";
import { dashboardNotice } from "../dashboardNotice";
import { dashboardLoading } from "../dashboardLoading";
import { BOOKS_ORIGIN } from "@/shared/guard-domain";

// Keep the development links and the production bundle in the same cascade order.
const bundledStyles = new Set(assets.styles.map(file => file.split("?")[0]));
function dashboardStyles() {
  const bundle = process.env.GUARD_DASHBOARD_CSS;
  if (bundle) return `<link data-dashboard-bundle id="cloud-subject-editor-style" rel="stylesheet" href="/guard-admin/${bundle}">`;
  return assets.styles.map(file => {
    const media = file === "parent-mobile.css" ? ` media="${assets.mobile}"` : "";
    const id = file.startsWith("cloud-school-editor.css") ? ' id="cloud-subject-editor-style"' : "";
    return `<link${id} rel="stylesheet" href="/guard-admin/${file}"${media}>`;
  }).join("");
}

const headers = {
  "Content-Type": "text/html; charset=utf-8",
  "Cache-Control": "private, no-store",
  "X-Content-Type-Options": "nosniff",
  "X-Frame-Options": "SAMEORIGIN",
  "Referrer-Policy": "strict-origin-when-cross-origin",
  "Permissions-Policy": "microphone=(self)",
  "Content-Security-Policy": "default-src 'none'; script-src 'self' https://www.youtube.com https://s.ytimg.com; connect-src 'self' wss://bodeeguard-cloud-assets.james-7f8.workers.dev https://bodeeguard-cloud-assets.james-7f8.workers.dev https://www.youtube.com https://noembed.com; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' blob: https://fonts.gstatic.com; worker-src 'self'; img-src 'self' data: blob: https://i.ytimg.com https://img.youtube.com https://yt3.ggpht.com https://bodeeguard-cloud-assets.james-7f8.workers.dev; media-src blob: https://bodeeguard-cloud-assets.james-7f8.workers.dev; frame-src 'self' https://www.youtube.com https://www.youtube-nocookie.com; frame-ancestors 'self'; base-uri 'none'; form-action 'self'",
};
function escapeHtml(value: string) {
  return value.replace(/[&<>"']/g, char => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char]!);
}
function notice(message: string, status: number) {
  return new Response(dashboardNotice(message, status), { status, headers });
}
export async function GET(request: Request) {
  if (!(await auth()).isAuthenticated) return notice("Please sign in to your parent account again.", 401);
  if (request.headers.get("sec-fetch-dest") === "document") {
    // The outer page maintains Clerk session renewal for long school days.
    return Response.redirect(new URL("/guard/dashboard/", request.url), 307);
  }
  try {
    // The session endpoint checks household access without building the whole
    // overview. Only the authenticated bridge needs the family snapshot.
    const [session, user] = await Promise.all([cloudApi<{ ready: boolean }>("/session"), currentUser()]);
    if (session?.ready !== true) return notice("BodeeGuard is temporarily unavailable.", 503);
    const name = user?.firstName?.trim() || user?.fullName?.trim() || "Parent account";
    const browserGames = process.env.BODEE_GAMES_CHILD_PROFILES_ENABLED === "true" ?
      `<template id="family-browser-games">
        <section class="family-browser-games" aria-label="Featured family games">
          <h3><i data-lucide="monitor-play" aria-hidden="true"></i> Family favorites</h3>
          <p class="cloud-note">Choose a child’s profile on their device. Family Games time and access rules apply.</p>
          <div class="family-browser-list">
            ${[
              ["bodee-bikes", "family-bikes/", "bodee-bikes.jpg?v=market", "Bodee Bikes", "BMX racing · 2–12 players"],
              ["family-paintball-showdown", "family-paintball/?profiles=1", "paintball.webp", "Family Paintball", "Team paintball"],
              ["tank-battle", "tank-battle/?profiles=1", "tank-battle.webp", "Tank Battle", "Armored team action"],
            ].map(([key, path, image, name, detail]) => `
              <article data-game-key="${key}"><a href="${BOOKS_ORIGIN}/play/${path}" target="_top" rel="noreferrer">
                <img src="/guard-admin/family-games/v1/${image}" alt="" loading="lazy" width="320" height="144">
                <span><strong>${name}</strong><small>${detail}</small></span>
                <i data-lucide="chevron-right" aria-hidden="true"></i>
              </a></article>`).join("")}
          </div>
        </section>
      </template>` : "";
    const html = Object.entries(mediaPanels).reduce((html,[id,panel]) => html.replace(new RegExp(`<section class="tab-content" id="tab-${id}"[\\s\\S]*?<\\/section>`), () => panel),workspace.html)
      .replace('<nav class="sidebar-nav">', '<div id="parent-controls-lock"></div><nav class="sidebar-nav">')
      .replace('<main class="main-content">', `<main class="main-content cloud-startup-loading" aria-busy="true">${dashboardLoading}`)
      .replace('</head>', `<script src="/guard-admin/parent-diagnostics.js?v=20260927" data-version="${/^[a-f0-9]{7,40}$/.test((process.env.BODEEGUARD_MONITOR_RELEASE||process.env.VERCEL_GIT_COMMIT_SHA)||'')?(process.env.BODEEGUARD_MONITOR_RELEASE||process.env.VERCEL_GIT_COMMIT_SHA):'unknown'}"></script></head>`)
      .replace(/<section class="tab-content" id="tab-family-games"[\s\S]*?<\/section>/, `<section class="tab-content" id="tab-family-games" aria-label="Family Games">${browserGames}<div id="cloud-family-games"></div></section>`)
      .replace(/<button\b(?=[^>]*data-tab="science-spelling")[\s\S]*?<\/button>/, '')
      .replace(/<section class="tab-content" id="tab-science-spelling"[\s\S]*?<\/section>/, '')
      .replace(/(<div id="admin-badge-name"[^>]*>)[\s\S]*?(<\/div>)/, (_match, start, end) => `${start}${escapeHtml(name)}${end}`)
      .replace(/<section class="tab-content" id="tab-coloring-studio"[\s\S]*?<\/section>/, '<section class="tab-content" id="tab-coloring-studio" aria-label="Coloring Studio"><div id="cloud-coloring-studio"></div></section>')
      .replace(/<section class="tab-content" id="tab-math-coach"[\s\S]*?<\/section>/, '<section class="tab-content" id="tab-math-coach" aria-label="Math Coach"><div id="cloud-math-coach"></div></section>')
      .replace(/<section class="tab-content" id="tab-documents"[\s\S]*?<\/section>/, '<section class="tab-content" id="tab-documents" aria-label="Documents"></section>')
      .replace(/<link [^>]*href="\/guard-admin\/([^"?]+\.css)[^"]*"[^>]*>/g,
        (tag, name) => bundledStyles.has(name) ? "" : tag)
      .replace("</head>", () => dashboardStyles() + '<script src="/guard-admin/parent-unlock.js?v=1"></script><script src="/guard-admin/media-defaults.js"></script></head>')
      .replace(/<script type="module" src="\/guard-admin\/cloud-workspace\.js(?:\?[^"]*)?"><\/script>/,
        () => `<script type="module" src="/guard-admin/${process.env.GUARD_DASHBOARD_JS || "cloud-workspace.js?v=20261229-start"}"></script>`)
      .replace('src="/guard-admin/cloud-school-schedule.js"', 'src="/guard-admin/cloud-school-schedule.js?v=20261125-term"')
      .replace('width=device-width, initial-scale=1.0', 'width=device-width, initial-scale=1.0, viewport-fit=cover');
    return new Response(deferPanels(html), { headers });
  } catch (error) {
    return notice(error instanceof CloudApiError ? error.message : "BodeeGuard is temporarily unavailable.", error instanceof CloudApiError ? error.status : 503);
  }
}

// Only the reviewed, static forms are inert. Keep the section itself in the
// document so sidebar, mobile navigation, Back and deep links can all find it.
function deferPanels(html: string) {
  const lazy = new Set([...Object.keys(mediaPanels), "spelling", "vocabulary", "poems",
    "quizzes", "worksheets", "typing", "economy"]);
  let depth = 0;
  return html.replace(/<section\b[^>]*>|<\/section>/g, tag => {
    if (tag === "</section>") return depth && --depth === 0 ? "</template>" + tag : tag;
    if (depth) { depth++; return tag; }
    const name = tag.match(/\bid="tab-([a-z-]+)"/)?.[1];
    if (!name || !lazy.has(name)) return tag;
    depth = 1;
    return tag + '<template data-dashboard-panel>';
  });
}
