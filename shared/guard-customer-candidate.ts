import { createHmac } from "node:crypto";

// Temporary owner-only delivery for the exact Stable acceptance candidate.
// This is not the public update catalog or the private Family Beta installer.
export const candidatePath = "/v1/installers/candidates/f7fad65465130af86e25e735d18196aa/BodeeGuard-Cloud-Child-Setup-1.2.339.exe";
const release342Path = "/v1/installers/candidates/30e46acfc133853d52dfeabd4bc4e07d/BodeeGuard-Cloud-Child-Setup-1.2.342.exe";
const release343Path = "/v1/installers/candidates/ee996b495394d8c95dda11fcf1223d87/BodeeGuard-Cloud-Child-Setup-1.2.343.exe";
const release346Path = "/v1/installers/candidates/15708d54979ac5a30f0be9e598b45dfc/BodeeGuard-Cloud-Child-Setup-1.2.346.exe";
const release350Path = "/v1/installers/candidates/3321426d850aac76c9128191a706d042/BodeeGuard-Cloud-Child-Setup-1.2.350.exe";
const release369Path = "/v1/installers/candidates/834c0512ab5b45de3a54c12df0a37d06/BodeeGuard-Cloud-Child-Setup-1.2.369.exe";
const release370Path = "/v1/installers/candidates/0a70221a7058acad2ac256b43d685f33/BodeeGuard-Cloud-Child-Setup-1.2.370.exe";
const release372Path = "/v1/installers/candidates/fde381f2021c2bbf7b47c27ec9890c00/BodeeGuard-Cloud-Child-Setup-1.2.372.exe";
const release348Path = "/v1/installers/candidates/20e7f93dddf9c51b28ee6f78adf3b402/BodeeGuard-Cloud-Child-Setup-1.2.348.exe";
const release345Path = "/v1/installers/candidates/7cd7022bc96f0a616a05af80c8e7cd68/BodeeGuard-Cloud-Child-Setup-1.2.345.exe";
const release344Path = "/v1/installers/candidates/f9d13fc1cbc1e3455e7988152bed7007/BodeeGuard-Cloud-Child-Setup-1.2.344.exe";
type CandidateUser = { primaryEmailAddress?: { emailAddress?: string; verification?: { status?: string } | null } | null } | null;
export function canDownloadCandidate(user: CandidateUser) {
  const allowed = process.env.BODEEGUARD_CUSTOMER_CANDIDATE_EMAIL?.trim().toLowerCase();
  const email = user?.primaryEmailAddress;
  return Boolean(allowed && email?.verification?.status === "verified" && email.emailAddress?.trim().toLowerCase() === allowed);
}
function signedCustomerUrl(path: string) {
  const secret = process.env.BODEEGUARD_INTERNAL_PILOT_DOWNLOAD_SECRET || "";
  let url: URL;
  try { url = new URL(process.env.BODEEGUARD_INTERNAL_PILOT_ASSET_ORIGIN || ""); } catch { return null; }
  if (url.protocol !== "https:" || url.username || url.password || url.pathname !== "/" || url.search || url.hash || !secret) return null;
  url.pathname = path;
  const expires = String(Math.floor(Date.now() / 1000) + 300);
  const message = ["bodeeguard-installer-download-v1", "GET", url.pathname, expires].join("\n");
  url.searchParams.set("expires", expires);
  url.searchParams.set("signature", createHmac("sha256", secret).update(message).digest("hex"));
  return url.toString();
}
export function candidateDownloadUrl() { return signedCustomerUrl(candidatePath); }

// Only this exact verified Stable release is mirrored in the candidate R2 key.
// Later versions use the signed catalog URL until their own mirror is configured.
export function releasedCustomerR2Url(channel: string, version: string) {
  if (channel !== "stable") return null;
  if (version === "1.2.339") return candidateDownloadUrl();
  if (version === "1.2.342") return signedCustomerUrl(release342Path);
  if (version === "1.2.343") return signedCustomerUrl(release343Path);
  if (version === "1.2.344") return signedCustomerUrl(release344Path);
  if (version === "1.2.346") return signedCustomerUrl(release346Path);
  if (version === "1.2.350") return signedCustomerUrl(release350Path);
  if (version === "1.2.369") return signedCustomerUrl(release369Path);
  if (version === "1.2.370") return signedCustomerUrl(release370Path);
  if (version === "1.2.372") return signedCustomerUrl(release372Path);
  if (version === "1.2.348") return signedCustomerUrl(release348Path);
  return version === "1.2.345" ? signedCustomerUrl(release345Path) : null;
}
