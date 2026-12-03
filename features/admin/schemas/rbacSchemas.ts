import { z } from "zod";

export const RoleUpdateSchema = z.object({
  targetUserId: z.string().trim().min(1, "Target user ID is required."),
  targetRole: z.enum(["STUDENT", "ADMIN", "SUPER_ADMIN"]),
  reason: z
    .string()
    .trim()
    .max(300, "Reason cannot exceed 300 characters.")
    .optional(),
});

export const AuditLogQuerySchema = z.object({
  action: z
    .enum([
      "ALL",
      "PROMOTE_TO_ADMIN",
      "PROMOTE_TO_SUPER_ADMIN",
      "DEMOTE_TO_ADMIN",
      "REVOKE_ADMIN",
    ])
    .optional()
    .default("ALL"),
  search: z.string().trim().optional().default(""),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(20),
});

export type RoleUpdateInput = z.infer<typeof RoleUpdateSchema>;
export type AuditLogQueryInput = z.infer<typeof AuditLogQuerySchema>;
