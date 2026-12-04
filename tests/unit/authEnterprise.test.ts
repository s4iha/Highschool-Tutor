import {
  registerSchema,
  loginSchema,
  evaluatePasswordStrength,
} from "@/features/auth/schemas/auth.schema";
import {
  hashToken,
  createVerificationToken,
  findValidVerificationToken,
} from "@/features/auth/lib/tokens";
import {
  checkRateLimitStatus,
  consumeRateLimit,
  RATE_LIMIT_POLICIES,
} from "@/features/auth/lib/rate-limit";

const mockDeleteMany = jest.fn();
const mockCreate = jest.fn();
const mockFindFirst = jest.fn();
const mockTransaction = jest.fn(async (ops: unknown[]) => ops);

const mockRateFindUnique = jest.fn();
const mockRateUpsert = jest.fn();
const mockRateUpdate = jest.fn();

jest.mock("@/lib/prisma", () => ({
  __esModule: true,
  default: {
    verification: {
      deleteMany: (...args: unknown[]) => mockDeleteMany(...args),
      create: (...args: unknown[]) => mockCreate(...args),
      findFirst: (...args: unknown[]) => mockFindFirst(...args),
    },
    authRateLimit: {
      findUnique: (...args: unknown[]) => mockRateFindUnique(...args),
      upsert: (...args: unknown[]) => mockRateUpsert(...args),
      update: (...args: unknown[]) => mockRateUpdate(...args),
      deleteMany: jest.fn(),
    },
    $transaction: (ops: unknown[]) => mockTransaction(ops),
  },
}));

describe("Enterprise Auth Validation, Tokens & Rate Limiting", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe("Validation Schemas & Password Strength", () => {
    it("normalizes email and validates strong registration payloads", () => {
      const result = registerSchema.safeParse({
        fullName: "  Juan Dela Cruz  ",
        email: "  Juan.DelaCruz@School.EDU.PH ",
        password: "StrongPassword1!",
        confirmPassword: "StrongPassword1!",
        acceptTerms: true,
      });

      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data.fullName).toBe("Juan Dela Cruz");
        expect(result.data.email).toBe("juan.delacruz@school.edu.ph");
      }
    });

    it("rejects weak passwords, mismatched confirmation, and missing terms", () => {
      const weak = registerSchema.safeParse({
        fullName: "Juan Dela Cruz",
        email: "juan@school.edu.ph",
        password: "weak",
        confirmPassword: "weak",
        acceptTerms: true,
      });
      expect(weak.success).toBe(false);

      const mismatch = registerSchema.safeParse({
        fullName: "Juan Dela Cruz",
        email: "juan@school.edu.ph",
        password: "StrongPassword1!",
        confirmPassword: "DifferentPassword1!",
        acceptTerms: true,
      });
      expect(mismatch.success).toBe(false);

      const noTerms = registerSchema.safeParse({
        fullName: "Juan Dela Cruz",
        email: "juan@school.edu.ph",
        password: "StrongPassword1!",
        confirmPassword: "StrongPassword1!",
        acceptTerms: false,
      });
      expect(noTerms.success).toBe(false);
    });

    it("evaluates password strength rules accurately", () => {
      expect(evaluatePasswordStrength("abc").isValid).toBe(false);
      const strong = evaluatePasswordStrength("DepEd2026!");
      expect(strong.isValid).toBe(true);
      expect(strong.score).toBe(4);
      expect(strong.label).toBe("Strong");
    });

    it("normalizes login email and defaults rememberMe to true", () => {
      const parsed = loginSchema.safeParse({
        email: " ADMIN@HIGHSCHOOLTUTOR.PH ",
        password: "Password1!",
      });
      expect(parsed.success).toBe(true);
      if (parsed.success) {
        expect(parsed.data.email).toBe("admin@highschooltutor.ph");
        expect(parsed.data.rememberMe).toBe(true);
      }
    });
  });

  describe("SHA-256 Token Service", () => {
    it("hashes raw tokens with SHA-256 and stores hashed value in Verification", async () => {
      const rawToken = await createVerificationToken(
        "password-reset",
        "Student@School.PH",
        60 * 60 * 1000
      );

      expect(rawToken).toHaveLength(64);
      expect(mockDeleteMany).toHaveBeenCalledWith({
        where: { identifier: "password-reset:student@school.ph" },
      });
      expect(mockCreate).toHaveBeenCalledWith({
        data: expect.objectContaining({
          identifier: "password-reset:student@school.ph",
          value: hashToken(rawToken),
        }),
      });
    });

    it("extracts normalized email when a valid non-expired token is found", async () => {
      const expiresAt = new Date(Date.now() + 60_000);
      mockFindFirst.mockResolvedValue({
        id: "ver_123",
        identifier: "verify-email:maria@school.ph",
        value: hashToken("raw-token-abc"),
        expiresAt,
      });

      const found = await findValidVerificationToken("verify-email", "raw-token-abc");
      expect(found).toEqual({
        id: "ver_123",
        email: "maria@school.ph",
        expiresAt,
      });
    });
  });

  describe("Database-Backed Rate Limiter & Lockout", () => {
    it("locks account after 5th failed login attempt within window", async () => {
      const now = new Date("2026-12-03T10:00:00Z");
      mockRateFindUnique.mockResolvedValue({
        key: "login:acct:user@test.ph:1.2.3.4",
        count: 4,
        windowStart: new Date("2026-12-03T09:55:00Z"),
        lockedUntil: null,
      });

      const result = await consumeRateLimit(
        "login:acct:user@test.ph:1.2.3.4",
        RATE_LIMIT_POLICIES.LOGIN_ACCOUNT,
        now
      );

      expect(result.allowed).toBe(false);
      expect(result.lockedUntil).not.toBeNull();
      expect(result.retryAfterSeconds).toBe(15 * 60);
      expect(mockRateUpdate).toHaveBeenCalled();
    });

    it("blocks requests while lockedUntil is in the future", async () => {
      const now = new Date("2026-12-03T10:00:00Z");
      mockRateFindUnique.mockResolvedValue({
        key: "login:acct:user@test.ph:1.2.3.4",
        count: 5,
        windowStart: new Date("2026-12-03T09:50:00Z"),
        lockedUntil: new Date("2026-12-03T10:05:00Z"),
      });

      const status = await checkRateLimitStatus(
        "login:acct:user@test.ph:1.2.3.4",
        RATE_LIMIT_POLICIES.LOGIN_ACCOUNT,
        now
      );

      expect(status.allowed).toBe(false);
      expect(status.retryAfterSeconds).toBe(300);
    });
  });
});
