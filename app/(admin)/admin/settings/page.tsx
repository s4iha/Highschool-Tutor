import type { Metadata } from "next";
import { AdminSettingsPage } from "@/features/admin";
import { requireSuperAdminPage } from "@/features/auth/lib/rbac-server";

export const metadata: Metadata = {
  title: "Pricing & Guardrails • Admin Portal",
  description: "SaaS subscription pricing, GCash/Maya merchant accounts, and free tier guardrails.",
};

export default async function SettingsRoutePage() {
  await requireSuperAdminPage();
  return <AdminSettingsPage />;
}
