import type { Metadata } from "next";
import { AdminStudentsPage } from "@/features/admin";
import { requireSuperAdminPage } from "@/features/auth/lib/rbac-server";

export const metadata: Metadata = {
  title: "Students & Subscriptions • Admin Portal",
  description: "Directory of registered and subscribed high school students with tier controls.",
};

export default async function StudentsRoutePage() {
  await requireSuperAdminPage();
  return <AdminStudentsPage />;
}
