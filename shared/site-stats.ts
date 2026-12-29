export const sites = {
  home: "BodeeBooks", books: "Books & listening", games: "Family Games", fit: "BodeeFit",
  guard: "BodeeGuard", family: "Family account", math: "Math Coach",
  letters: "Handwriting", grammar: "Grammar", numerals: "Roman numerals",
} as const;
export type Site = keyof typeof sites;
export const siteKeys = Object.keys(sites) as Site[];
export const windows = [7, 30, 90] as const;
export type Days = typeof windows[number];

export function webSection(host: string, path: string): Site | undefined {
  if (host === "guard.bodeebooks.com") {
    if (/^\/(?:guard\/)?(?:dashboard|account)\/?$/.test(path)) return "guard";
    return;
  }
  if (!["www.bodeebooks.com", "bodeebooks.com"].includes(host)) return;
  if (/^\/guard(?:\/(?:account|dashboard))?\/?$/.test(path)) return "guard";
  if (/^\/family\/?$/.test(path)) return "family";
  if (/^\/(?:books|listen|series)(?:\/|$)/.test(path)) return "books";
  if (/^\/(?:free-games-for-kids|play)(?:\/|$)/.test(path)) return "games";
  if (path === "/" || /^\/(?:privacy|tools|feedback)(?:\/|$)/.test(path)) return "home";
}

export type Count = {site: Site; views: number; seconds: number; first: number; returning: number; workouts: number};
const allowed: Record<string, readonly Site[]> = {
  "https://www.bodeebooks.com": ["home","books","family","guard","games"],
  "https://bodeebooks.com": ["home","books","family","guard","games"],
  "https://guard.bodeebooks.com": ["guard"],
  "https://games.bodeebooks.com": ["games"],
  "https://fit.bodeebooks.com": ["fit"],
  "https://math.bodeebooks.com": ["math"],
  "https://letters.bodeebooks.com": ["letters"],
  "https://grammar.bodeebooks.com": ["grammar"],
  "https://numerals.bodeebooks.com": ["numerals"],
};
export function knownOrigin(origin: string) {
  return Object.hasOwn(allowed, origin);
}
export function parseCount(origin: string, body: unknown): Count | undefined {
  if (!knownOrigin(origin) || !body || typeof body !== "object" || Array.isArray(body)) return;
  const {site, kind, seconds, visit} = body as Record<string, unknown>;
  if (typeof site !== "string" || !allowed[origin].includes(site as Site)) return;
  const result = {site: site as Site, views: 0, seconds: 0, first: 0, returning: 0, workouts: 0};
  const only = (...names: string[]) => Object.keys(body).every(k => ["kind","site",...names].includes(k));
  if (kind === "view" && only("visit")) {
    if (visit !== undefined && (site === "family" || site === "guard" || (visit !== "return" && visit !== "first"))) return;
    result.views = 1;
    result.first = Number(visit === "first");
    result.returning = Number(visit === "return");
  } else if (kind === "time" && only("seconds") && typeof seconds === "number" && Number.isInteger(seconds) && seconds > 0 && seconds <= 120) {
    result.seconds = seconds;
  } else if (kind === "workout" && site === "fit" && only()) {
    result.workouts = 1;
  } else return;
  return result;
}

export const sources = {
  youtube:"YouTube", spotify:"Spotify", google:"Google", search:"Other search",
  x:"X (Twitter)", social:"Other social media", other:"Other referrals", direct:"Direct or unknown",
};
export type Source = keyof typeof sources;
export function validSource(value:unknown): value is Source {
  return typeof value === "string" && Object.hasOwn(sources,value);
}
export function parseArrival(origin:string, body:unknown) {
  if (!body || typeof body !== "object" || Array.isArray(body) || Object.keys(body).length !== 3) return;
  const {site,source,kind} = body as Record<string,unknown>;
  if (kind !== "arrival" || !validSource(source)) return;
  const section = parseCount(origin,{site,kind:"view"});
  if (section) return {site:section.site,source};
}

export const gamesForStats: readonly string[] = ["family-bikes","family-paintball","tank-battle"];
const gameSteps = ["landing","offered","busy","paused","unavailable","used","launch","account","email_choice"] as const;
export type GameStep = typeof gameSteps[number];
export function parseJourney(origin:string,body:unknown){
  if(origin!=="https://www.bodeebooks.com" || !body || typeof body!=="object" || Array.isArray(body) || Object.keys(body).length!==3) return;
  const {kind,game,step}=body as Record<string,unknown>;
  if(kind==="x-game" && typeof game==="string" && gamesForStats.includes(game) &&
      typeof step==="string" && gameSteps.some(s=>s===step)) return {game,step};
}
