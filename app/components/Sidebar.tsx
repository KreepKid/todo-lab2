"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  CheckSquare,
  Sun,
  Moon,
  LayoutGrid,
  Calendar,
  FolderOpen,
  Archive,
  Zap,
} from "lucide-react";
import { useTheme } from "@/app/components/ThemeProvider";
import styles from "./Sidebar.module.css";

const NAV_ITEMS = [
  { href: "/",       label: "All Tasks", icon: CheckSquare },
  { href: "/today",  label: "Today",     icon: Calendar },
  { href: "/kanban", label: "Kanban",    icon: LayoutGrid },
] as const;

const SECONDARY_ITEMS = [
  { href: "/projects", label: "Projects", icon: FolderOpen },
  { href: "/archive",  label: "Archive",  icon: Archive },
] as const;

export function Sidebar() {
  const pathname = usePathname();
  const { theme, setTheme } = useTheme();

  return (
    <aside className={styles.sidebar} aria-label="Main navigation">
      {/* ── Logo ─────────────────────────────────────────── */}
      <div className={styles.logo} aria-hidden="true">
        <div className={styles.logoIcon}>
          <Zap size={18} color="white" strokeWidth={2.5} />
        </div>
        <span className={styles.logoText}>TaskFlow</span>
      </div>

      {/* ── Navigation ───────────────────────────────────── */}
      <nav className={styles.nav}>
        <section className={styles.navSection}>
          <p className={styles.navSectionLabel}>Views</p>
          <ul role="list" style={{ listStyle: "none" }}>
            {NAV_ITEMS.map(({ href, label, icon: Icon }) => {
              const isActive =
                href === "/" ? pathname === "/" : pathname.startsWith(href);
              return (
                <li key={href}>
                  <Link
                    href={href}
                    className={`${styles.navLink} ${isActive ? styles.active : ""}`}
                    aria-current={isActive ? "page" : undefined}
                  >
                    <Icon className={styles.navIcon} aria-hidden="true" />
                    {label}
                  </Link>
                </li>
              );
            })}
          </ul>
        </section>

        <section className={styles.navSection}>
          <p className={styles.navSectionLabel}>Manage</p>
          <ul role="list" style={{ listStyle: "none" }}>
            {SECONDARY_ITEMS.map(({ href, label, icon: Icon }) => {
              const isActive = pathname.startsWith(href);
              return (
                <li key={href}>
                  <Link
                    href={href}
                    className={`${styles.navLink} ${isActive ? styles.active : ""}`}
                    aria-current={isActive ? "page" : undefined}
                  >
                    <Icon className={styles.navIcon} aria-hidden="true" />
                    {label}
                  </Link>
                </li>
              );
            })}
          </ul>
        </section>
      </nav>

      {/* ── Footer: theme toggle ──────────────────────────── */}
      <footer className={styles.sidebarFooter}>
        <button
          type="button"
          className={styles.themeToggle}
          onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
          aria-label={`Switch to ${theme === "dark" ? "light" : "dark"} mode`}
        >
          {theme === "dark" ? (
            <><Sun size={16} aria-hidden="true" /> Light</>
          ) : (
            <><Moon size={16} aria-hidden="true" /> Dark</>
          )}
        </button>
      </footer>
    </aside>
  );
}
