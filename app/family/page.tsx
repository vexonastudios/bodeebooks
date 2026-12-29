import { notFound } from "next/navigation";
import FamilyAccount from "./FamilyAccount";

export const dynamic = "force-dynamic";
export const metadata = {
  title: "Family account",
  robots: { index: false, follow: false },
  referrer: "same-origin" as const,
};

export default async function FamilyPage({ searchParams }: { searchParams: Promise<{ from?: string; review?: string; switch?: string; tutor?: string; practice?: string }> }) {
  if (process.env.BODEE_FAMILY_ACCOUNTS_ENABLED !== "true") notFound();
  const params = await searchParams;
  const pairing = process.env.BODEE_FAMILY_PROGRESS_ENABLED === "true" && (process.env.BODEE_FAMILY_LINK_SECRET?.length ?? 0) >= 32;
  return <FamilyAccount review={params.review === "1"} gameExtras={process.env.BODEE_GAME_EXTRAS_ENABLED === "true" && process.env.BODEE_FAMILY_PROGRESS_ENABLED === "true"} pairing={pairing} from={params.from} practice={params.practice === "1"} changePlayer={params.switch === "1"} tutor={params.tutor === "1"} />;
}
