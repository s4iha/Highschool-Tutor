"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Menu, Sun, Moon, ShieldAlert } from "lucide-react";
import { useTheme } from "next-themes";
import { useDashboardStore } from "../hooks/useDashboardStore";
import { useUser } from "@/features/auth/hooks/useUser";
import { isAdminRole } from "@/features/auth/lib/rbac";
import { NotificationBell } from "@/shared/components/NotificationBell";

const emptySubscribe = () => () => {};

export default function DashboardHeader() {
  const pathname = usePathname();
  const { user } = useUser();
  const { setTheme, resolvedTheme } = useTheme();
  const mounted = React.useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  );
  const {
    sidebarCollapsed,
    toggleSidebar,
    setMobileSidebarOpen,
    activeTab,
  } = useDashboardStore();

  const toggleTheme = () => {
    setTheme(resolvedTheme === "dark" ? "light" : "dark");
  };

  const handleSidebarToggle = () => {
    if (typeof window !== "undefined" && window.innerWidth < 1024) {
      setMobileSidebarOpen(true);
    } else {
      toggleSidebar();
    }
  };

  // Compute dynamic page title for breadcrumb
  const getBreadcrumbTitle = () => {
    if (pathname.startsWith("/curriculum/")) {
      return "Study Studio (Lessons, Practice Tests & AI Tutor)";
    }
    if (pathname.startsWith("/admin")) {
      return "DepEd Administrative & Metrics Portal";
    }
    switch (activeTab) {
      case "overview":
        return "Dashboard";
      case "subjects":
        return "Enrolled High School Subjects";
      case "scorecards":
        return "Quarterly Grades & Scorecards";
      case "ai-tutor":
        return "AI Study Prompts & Guide";
      case "settings":
        return "Student Preferences & Settings";
      default:
        return "Dashboard";
    }
  };

  return (
    <header className="sticky top-0 z-40 bg-card/90 backdrop-blur-md border-b border-border px-3 sm:px-6 lg:px-8 py-2.5 sm:py-3.5 flex items-center justify-between gap-2 sm:gap-4 transition-colors shadow-xs min-w-0">
      {/* Left: Universal menu toggle & breadcrumbs */}
      <div className="flex items-center gap-2 sm:gap-3 min-w-0 flex-1">
        <button
          type="button"
          onClick={handleSidebarToggle}
          className="min-h-11 min-w-11 sm:min-h-0 sm:min-w-0 p-2 text-muted-foreground hover:bg-muted hover:text-foreground rounded-xl transition-colors shrink-0 flex items-center justify-center cursor-pointer"
          aria-label="Toggle navigation sidebar"
          title={sidebarCollapsed ? "Expand sidebar" : "Collapse sidebar"}
        >
          <Menu className="w-5 h-5" />
        </button>

        <div className="flex flex-col min-w-0">
          <div className="flex items-center gap-1.5 sm:gap-2 text-[10px] sm:text-lg font-bold text-muted-foreground min-w-0">
            <span className="text-foreground font-semibold truncate">{getBreadcrumbTitle()}</span>
          </div>
        </div>
      </div>

      {/* Right: Theme Toggle, Notifications, User Avatar */}
      <div className="flex items-center gap-2 sm:gap-3 shrink-0">
        {/* Theme Toggle */}
        <button
          type="button"
          onClick={toggleTheme}
          aria-label="Toggle theme"
          className="w-10 h-10 sm:w-9 sm:h-9 rounded-lg sm:rounded-xl bg-card text-foreground hover:text-primary flex items-center justify-center border border-border shadow-2xs transition-colors cursor-pointer"
        >
          {mounted && resolvedTheme === "dark" ? (
            <Sun className="w-4 h-4 text-amber-400" />
          ) : (
            <Moon className="w-4 h-4 text-foreground" />
          )}
        </button>

        {/* Modern Notification Bell */}
        <NotificationBell variant="student" />

        {/* Admin Switcher for ADMIN / SUPER_ADMIN roles */}
        {isAdminRole(user?.role) && (
          <Link
            href="/admin"
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-primary text-primary-foreground font-bold text-xs shadow-xs hover:bg-primary/90 transition-colors"
          >
            <ShieldAlert className="size-3.5" />
            <span className="hidden sm:inline">Admin Console</span>
          </Link>
        )}
      </div>
    </header>
  );
}
