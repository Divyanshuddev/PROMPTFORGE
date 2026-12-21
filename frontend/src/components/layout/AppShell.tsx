"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Bookmark,
  History,
  LayoutDashboard,
  Menu,
  Plus,
  ScanSearch,
  Settings,
  Sparkles,
  Wand2,
  X,
} from "lucide-react";

import { fetchHealth } from "@/lib/api";
import { cn } from "@/lib/utils";

const WORKSPACE_NAV = [
  { href: "/", label: "Dashboard", icon: LayoutDashboard, tint: "from-cyan-400/25 to-indigo-500/25 text-cyan-300" },
  { href: "/analyze", label: "Image to Prompt", icon: ScanSearch, tint: "from-sky-400/25 to-purple-500/25 text-sky-300" },
  { href: "/transform", label: "Subject Transform", icon: Wand2, tint: "from-purple-500/30 to-pink-500/25 text-purple-300" },
];

const ARCHIVE_NAV = [
  { href: "/library", label: "Prompt Library", icon: Bookmark, tint: "from-emerald-400/25 to-cyan-500/25 text-emerald-300" },
  { href: "/history", label: "History", icon: History, tint: "from-amber-400/25 to-purple-500/25 text-amber-300" },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [aiConfigured, setAiConfigured] = useState<boolean | null>(null);

  useEffect(() => {
    let active = true;
    fetchHealth()
      .then((h) => {
        if (active) setAiConfigured(h.ai_configured);
      })
      .catch(() => {
        if (active) setAiConfigured(false);
      });
    return () => {
      active = false;
    };
  }, [pathname]);

  const renderNavLink = (item: (typeof WORKSPACE_NAV)[number]) => {
    const Icon = item.icon;
    const isActive =
      item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);

    return (
      <Link
        key={item.href}
        href={item.href}
        onClick={() => setMobileOpen(false)}
        className={cn(
          "flex items-center gap-3 rounded-xl px-2.5 py-2 text-[13px] font-medium transition-all duration-150",
          isActive
            ? "bg-white/[0.11] text-white shadow-sm border border-white/[0.1]"
            : "text-slate-300/80 hover:bg-white/[0.06] hover:text-white border border-transparent"
        )}
      >
        <span
          className={cn(
            "flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br border border-white/10",
            item.tint
          )}
        >
          <Icon className="h-3.5 w-3.5" />
        </span>
        <span className="truncate">{item.label}</span>
      </Link>
    );
  };

  const SidebarContent = (
    <div className="flex h-full flex-col justify-between bg-[#0B0E16]/85 backdrop-blur-2xl border-r border-white/[0.08] px-3.5 py-5">
      <div className="space-y-6">
        {/* Top Open-Source Profile Header (matching reference top-left user pill) */}
        <Link
          href="/"
          onClick={() => setMobileOpen(false)}
          className="flex items-center gap-3 rounded-xl px-2 py-1.5 hover:bg-white/[0.05] transition-colors"
        >
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-purple-500 to-cyan-400 shadow-lg shadow-purple-950/50">
            <Sparkles className="h-4 w-4 text-white" />
          </div>
          <div className="min-w-0">
            <span className="block truncate text-sm font-semibold text-white">
              PromptForge
            </span>
            <span className="block truncate text-[11px] text-slate-400">
              Open Source • No Login
            </span>
          </div>
        </Link>

        {/* Studio Section */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between px-2.5">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400/80">
              Studio
            </span>
            <Link
              href="/analyze"
              onClick={() => setMobileOpen(false)}
              title="New Image Analysis"
              className="flex h-5 w-5 items-center justify-center rounded-full bg-white/[0.08] text-slate-300 hover:bg-white/[0.16] hover:text-white transition-colors"
            >
              <Plus className="h-3 w-3" />
            </Link>
          </div>
          <nav className="space-y-1" aria-label="Studio navigation">
            {WORKSPACE_NAV.map(renderNavLink)}
          </nav>
        </div>

        {/* Archive Section */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between px-2.5">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400/80">
              Archive
            </span>
            <Link
              href="/library"
              onClick={() => setMobileOpen(false)}
              title="Browse Library"
              className="flex h-5 w-5 items-center justify-center rounded-full bg-white/[0.08] text-slate-300 hover:bg-white/[0.16] hover:text-white transition-colors"
            >
              <Plus className="h-3 w-3" />
            </Link>
          </div>
          <nav className="space-y-1" aria-label="Archive navigation">
            {ARCHIVE_NAV.map(renderNavLink)}
          </nav>
        </div>
      </div>

      {/* Bottom Engine Status + Settings (matching reference footer) */}
      <div className="space-y-2.5">
        <div className="rounded-2xl border border-white/[0.08] bg-white/[0.04] p-3">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-medium text-slate-300">Vision Engine</span>
            <span className="flex items-center gap-1.5 text-[11px] font-medium">
              <span
                className={cn(
                  "h-2 w-2 rounded-full",
                  aiConfigured === true
                    ? "bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.7)]"
                    : aiConfigured === false
                    ? "bg-amber-400"
                    : "bg-slate-500"
                )}
              />
              <span className="text-slate-200">
                {aiConfigured === true
                  ? "Connected"
                  : aiConfigured === false
                  ? "Key Needed"
                  : "Checking"}
              </span>
            </span>
          </div>
          <p className="mt-1 text-[11px] text-slate-400 leading-snug">
            {aiConfigured === false
              ? "Add GEMINI_API_KEY in Railway / .env"
              : "Google Gemini • MIT Open Source"}
          </p>
        </div>

        <Link
          href="/settings"
          onClick={() => setMobileOpen(false)}
          className={cn(
            "flex items-center gap-2.5 rounded-xl px-3 py-2 text-[13px] font-medium transition-colors",
            pathname.startsWith("/settings")
              ? "bg-white/[0.11] text-white"
              : "text-slate-400 hover:bg-white/[0.06] hover:text-white"
          )}
        >
          <Settings className="h-4 w-4" />
          <span>Settings</span>
        </Link>
      </div>
    </div>
  );

  return (
    <div className="studio-backdrop min-h-screen text-slate-100 lg:p-4 xl:p-6">
      {/* Mobile Header */}
      <div className="fixed inset-x-0 top-0 z-30 flex h-14 items-center justify-between border-b border-white/[0.08] bg-[#0B0E16]/90 px-4 backdrop-blur-xl lg:hidden">
        <Link href="/" className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-full bg-gradient-to-br from-purple-500 to-cyan-400">
            <Sparkles className="h-4 w-4 text-white" />
          </div>
          <span className="text-sm font-semibold text-white">PromptForge</span>
        </Link>
        <button
          type="button"
          onClick={() => setMobileOpen(true)}
          aria-label="Open menu"
          className="rounded-xl border border-white/[0.1] bg-white/[0.06] p-2 text-slate-200 hover:bg-white/[0.12]"
        >
          <Menu className="h-4 w-4" />
        </button>
      </div>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div
            className="fixed inset-0 bg-black/70 backdrop-blur-sm"
            onClick={() => setMobileOpen(false)}
          />
          <div className="fixed inset-y-0 left-0 w-72 z-50">
            <button
              type="button"
              onClick={() => setMobileOpen(false)}
              aria-label="Close menu"
              className="absolute right-3 top-4 z-10 rounded-lg p-1.5 text-slate-400 hover:bg-white/10 hover:text-white"
            >
              <X className="h-5 w-5" />
            </button>
            {SidebarContent}
          </div>
        </div>
      )}

      {/* Floating Frosted Glass Workspace Frame (inspired by reference window) */}
      <div className="mx-auto max-w-[1440px] lg:rounded-[30px] lg:border lg:border-white/[0.12] glass-panel lg:shadow-[0_24px_80px_rgba(0,0,0,0.65)] lg:overflow-hidden min-h-screen lg:min-h-[calc(100vh-3rem)] flex">
        {/* Desktop Left Rail */}
        <aside className="hidden lg:block lg:w-60 xl:w-64 shrink-0">
          {SidebarContent}
        </aside>

        {/* Main Content Canvas */}
        <main className="flex-1 min-w-0 pt-14 lg:pt-0">
          <div className="px-4 py-6 sm:px-6 lg:px-8 lg:py-7">{children}</div>
        </main>
      </div>
    </div>
  );
}
