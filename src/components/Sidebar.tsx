"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useTheme } from "./ThemeProvider";
import {
  LayoutDashboard,
  Upload,
  ClipboardList,
  BarChart3,
  History,
  Settings,
  Sparkles,
  Sun,
  Moon,
  Menu,
  X,
  BookOpen,
} from "lucide-react";
import { useState } from "react";

const navItems = [
  { href: "/", label: "Dashboard", icon: LayoutDashboard },
  { href: "/upload/", label: "Upload Questions", icon: Upload },
  { href: "/ai-import/", label: "AI Import", icon: Sparkles },
  { href: "/tests/", label: "Available Tests", icon: ClipboardList },
  { href: "/history/", label: "Test History", icon: History },
  { href: "/analytics/", label: "Analytics", icon: BarChart3 },
  { href: "/admin/", label: "Admin Panel", icon: Settings },
];

export default function Sidebar() {
  const pathname = usePathname();
  const { theme, setTheme, resolvedTheme } = useTheme();
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <>
      {/* Mobile hamburger */}
      <button
        onClick={() => setMobileOpen(!mobileOpen)}
        className="fixed top-4 left-4 z-50 md:hidden p-2 rounded-lg bg-[var(--color-card)] border border-[var(--color-border)] shadow-lg"
        aria-label="Toggle menu"
      >
        {mobileOpen ? <X size={20} /> : <Menu size={20} />}
      </button>

      {/* Overlay for mobile */}
      {mobileOpen && (
        <div
          className="fixed inset-0 bg-black/50 z-40 md:hidden"
          onClick={() => setMobileOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside
        className={`fixed top-0 left-0 h-full z-40 w-[260px] bg-[var(--color-card)] border-r border-[var(--color-border)] flex flex-col transition-transform duration-300 ease-in-out ${
          mobileOpen ? "translate-x-0" : "-translate-x-full md:translate-x-0"
        }`}
      >
        {/* Logo */}
        <div className="p-5 border-b border-[var(--color-border)]">
          <Link href="/" className="flex items-center gap-3 group" onClick={() => setMobileOpen(false)}>
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-[#6366f1] to-[#a855f7] flex items-center justify-center shadow-lg group-hover:shadow-[#6366f1]/30 transition-shadow">
              <BookOpen size={20} className="text-white" />
            </div>
            <div>
              <h1 className="font-bold text-lg leading-tight">GATE DA</h1>
              <p className="text-xs text-[var(--color-muted-foreground)]">
                2027 Prep Platform
              </p>
            </div>
          </Link>
        </div>

        {/* Navigation */}
        <nav className="flex-1 p-3 overflow-y-auto">
          <ul className="space-y-1">
            {navItems.map((item) => {
              const isActive = pathname === item.href || pathname === item.href.slice(0, -1);
              const Icon = item.icon;
              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    onClick={() => setMobileOpen(false)}
                    className={`flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-all duration-200 ${
                      isActive
                        ? "bg-[var(--color-primary)] text-white shadow-md shadow-[var(--color-primary)]/20"
                        : "text-[var(--color-muted-foreground)] hover:text-[var(--color-foreground)] hover:bg-[var(--color-muted)]"
                    }`}
                  >
                    <Icon size={18} />
                    {item.label}
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>

        {/* Theme toggle & version */}
        <div className="p-4 border-t border-[var(--color-border)]">
          <button
            onClick={() =>
              setTheme(resolvedTheme === "dark" ? "light" : "dark")
            }
            className="w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium text-[var(--color-muted-foreground)] hover:text-[var(--color-foreground)] hover:bg-[var(--color-muted)] transition-all"
          >
            {resolvedTheme === "dark" ? <Sun size={18} /> : <Moon size={18} />}
            {resolvedTheme === "dark" ? "Light Mode" : "Dark Mode"}
          </button>
          <p className="text-xs text-center text-[var(--color-muted-foreground)] mt-3 opacity-50">
            v1.0.0 — GATE DA 2027
          </p>
        </div>
      </aside>
    </>
  );
}
