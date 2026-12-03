import type { Metadata } from "next";
import { requireSuperAdminPage } from "@/features/auth/lib/rbac-server";
import { AdminTeamPage } from "@/features/admin/components/team/AdminTeamPage";

export const metadata: Metadata = {
  title: "Team & Role Management • Admin Portal",
  description: "Manage Super Admin and Admin role assignments and audit security logs.",
};

export default async function AdminTeamRoutePage() {
  await requireSuperAdminPage();
  return <AdminTeamPage />;
}
