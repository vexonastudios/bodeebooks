import { notFound } from "next/navigation";
import FamilyAccount from "./FamilyAccount";

export const dynamic = "force-dynamic";
export const metadata = {
  title: "Family account",
  robots: { index: false, follow: false },
  referrer: "same-origin" as const,
};

export default async function FamilyPage({ searchParams }: { searchParams: Promise<{ from?: string; switch?: string; tutor?: string; practice?: string }> }) {
  if (process.env.BODEE_FAMILY_ACCOUNTS_ENABLED !== "true") notFound();
  const params = await searchParams;
  return <FamilyAccount math={params.from === "math"} practice={params.practice === "1"} fit={params.from === "fit"} changePlayer={params.switch === "1"} tutor={params.tutor === "1"} />;
}
