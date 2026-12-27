"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { BookOpen, Menu, X, Gamepad2, Activity, ShieldCheck, UsersRound } from "lucide-react";
import { useState } from "react";
import { familyAccountUrl } from "../app/family/activities";
import styles from "./Navbar.module.css";

const links = [
  { href: "/books", label: "Books", icon: BookOpen },
  { href: "/guard", label: "BodeeGuard", icon: ShieldCheck },
  { href: "https://fit.bodeebooks.com/", label: "Fitness", icon: Activity },
  { href: "https://games.bodeebooks.com/", label: "Family games", icon: Gamepad2 },
];

export default function Navbar({ familyEnabled }: { familyEnabled: boolean }) {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);
  const isActive = (href: string) => href === "/books"
    ? ["/books", "/listen/", "/series/"].some((path) => pathname.startsWith(path))
    : pathname.startsWith(href);

  return (
    <nav className={styles.nav} data-public-site-header aria-label="Main navigation">
      <div className={`container ${styles.inner}`}>
        <Link href="/" className={styles.logo}>
          <BookOpen size={22} strokeWidth={2} className={styles.logoIcon} />
          <span className={styles.logoText}>
            Bodee<span className={styles.logoAccent}>Books</span>
            <span className={styles.logoTagline}>For your homeschool family</span>
          </span>
        </Link>

        <ul className={styles.links}>
          {links.map(({ href, label, icon: Icon }) => (
            <li key={href}>
              <Link href={href} className={`${styles.link} ${isActive(href) ? styles.active : ""}`} aria-current={isActive(href) ? "page" : undefined}>
                <Icon size={15} strokeWidth={2} />{label}
              </Link>
            </li>
          ))}
        </ul>

        {familyEnabled && !isActive("/family") && (
          <a className={styles.account} href={familyAccountUrl(pathname)} aria-label="Family account">
            <UsersRound size={17} aria-hidden /><span><span className={styles.family}>Family </span>account</span>
          </a>
        )}

        <button className={styles.mobileToggle} onClick={() => setMobileOpen((open) => !open)} aria-label={mobileOpen ? "Close menu" : "Open menu"} aria-expanded={mobileOpen} aria-controls="mobile-navigation">
          {mobileOpen ? <X size={20} /> : <Menu size={20} />}
        </button>
      </div>

      {mobileOpen && (
        <div id="mobile-navigation" className={styles.mobileMenu}>
          {links.map(({ href, label, icon: Icon }) => (
            <Link key={href} href={href} className={`${styles.mobileLink} ${isActive(href) ? styles.mobileActive : ""}`} aria-current={isActive(href) ? "page" : undefined} onClick={() => setMobileOpen(false)}>
              <Icon size={16} />{label}
            </Link>
          ))}
        </div>
      )}
    </nav>
  );
}
