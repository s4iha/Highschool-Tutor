import * as React from "react";
import type { Metadata } from "next";
import { AdminSidebarLayout } from "@/features/admin/components/AdminSidebarLayout";
import { requireAdminPage } from "@/features/auth/lib/rbac-server";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Admin Portal • HighSchool Tutor",
  description: "Administrative control plane for HighSchool Tutor subscriptions, student tracking, and SaaS pricing.",
};

export default async function AdminRootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  await requireAdminPage();
  return <AdminSidebarLayout>{children}</AdminSidebarLayout>;
}
