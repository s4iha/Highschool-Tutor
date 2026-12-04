import crypto from "crypto";
import prisma from "@/lib/prisma";

export type TokenPurpose = "verify-email" | "password-reset";

export const EMAIL_VERIFICATION_TTL_MS = 24 * 60 * 60 * 1000; // 24 hours
export const PASSWORD_RESET_TTL_MS = 60 * 60 * 1000; // 1 hour

export function hashToken(rawToken: string): string {
  return crypto.createHash("sha256").update(rawToken).digest("hex");
}

export function buildTokenIdentifier(purpose: TokenPurpose, email: string): string {
  return `${purpose}:${email.trim().toLowerCase()}`;
}

export function extractEmailFromIdentifier(purpose: TokenPurpose, identifier: string): string {
  const prefix = `${purpose}:`;
  return identifier.startsWith(prefix) ? identifier.slice(prefix.length) : identifier;
}

/**
 * Generates a cryptographically random 32-byte hex token, replaces any prior
 * unconsumed tokens for the same purpose + email, and persists the SHA-256 hash.
 */
export async function createVerificationToken(
  purpose: TokenPurpose,
  email: string,
  ttlMs: number
): Promise<string> {
  const normalizedEmail = email.trim().toLowerCase();
  const identifier = buildTokenIdentifier(purpose, normalizedEmail);
  const rawToken = crypto.randomBytes(32).toString("hex");
  const hashedValue = hashToken(rawToken);
  const expiresAt = new Date(Date.now() + ttlMs);

  await prisma.$transaction([
    prisma.verification.deleteMany({ where: { identifier } }),
    prisma.verification.create({
      data: {
        identifier,
        value: hashedValue,
        expiresAt,
      },
    }),
  ]);

  return rawToken;
}

export interface ValidVerificationRecord {
  id: string;
  email: string;
  expiresAt: Date;
}

export async function findValidVerificationToken(
  purpose: TokenPurpose,
  rawToken: string,
  now: Date = new Date()
): Promise<ValidVerificationRecord | null> {
  const trimmed = rawToken.trim();
  if (!trimmed) return null;

  const hashedValue = hashToken(trimmed);
  const prefix = `${purpose}:`;

  const record = await prisma.verification.findFirst({
    where: {
      value: hashedValue,
      identifier: { startsWith: prefix },
      expiresAt: { gt: now },
    },
  });

  if (!record) return null;

  return {
    id: record.id,
    email: extractEmailFromIdentifier(purpose, record.identifier),
    expiresAt: record.expiresAt,
  };
}

export async function consumeVerificationToken(id: string): Promise<void> {
  await prisma.verification.deleteMany({ where: { id } });
}
