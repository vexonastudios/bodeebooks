"use client";
import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import type { InstallerChannel } from "../../../shared/guard-installer-release-hint";
import { watchInstallerRelease } from "./release-refresh";
import { InstallerTime } from "../InstallerTime";

const Publication = createContext<string | undefined>(undefined);

export function AccountInstallerTime() {
  return <InstallerTime publishedAt={useContext(Publication)} />;
}

export default function InstallerReleaseRefresh({ channel, version, children }: {
  channel: InstallerChannel; version: string | null; children: ReactNode;
}) {
  const router = useRouter();
  const [release, setRelease] = useState<{channel: InstallerChannel; version: string | null; publishedAt?: string}>();
  useEffect(() => watchInstallerRelease({
    channel, version, onChange: () => router.refresh(), window, document,
    onPublished: publishedAt => setRelease({ channel, version, publishedAt })
  }), [channel, version, router]);
  const publishedAt = release?.channel === channel && release.version === version ? release.publishedAt : undefined;
  return <Publication.Provider value={publishedAt}>{children}</Publication.Provider>;
}
