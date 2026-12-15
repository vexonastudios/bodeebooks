"use client";

import { useEffect, useState } from "react";
import type { InstallerChannel } from "../../shared/guard-installer-release-hint";
import { readInstallerRelease } from "./account/release-refresh";
import styles from "./portal.module.css";

// The time arrives after hydration so the browser supplies the parent's time zone.
export function InstallerTime({ publishedAt }: { publishedAt?: string }) {
  if (!publishedAt) return null;
  const local = new Intl.DateTimeFormat(undefined, {
    month: "short", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit", timeZoneName: "short"
  });
  return <time className={styles.installerTime} dateTime={publishedAt}>Published {local.format(new Date(publishedAt))}</time>;
}

// A redeemed code is pinned to one download. Check once without sending its
// code or signed URL, and never hold up the download or change the chosen file.
export function RedeemedInstallerTime({ channel, version }: { channel: InstallerChannel; version: string }) {
  const [publishedAt, setPublishedAt] = useState<string>();
  useEffect(() => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 10000);
    readInstallerRelease(channel, controller.signal).then(release => {
      if (!controller.signal.aborted && version === release.version) setPublishedAt(release.publishedAt);
    }).catch(() => { /* Optional metadata. */ }).finally(() => clearTimeout(timer));
    return () => { clearTimeout(timer); controller.abort(); };
  }, [channel, version]);
  return <InstallerTime publishedAt={publishedAt} />;
}
