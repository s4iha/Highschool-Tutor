import { sendTransactionalEmail, type EmailSendResult } from "@/features/billing/services/email-service";

function getAppBaseUrl(): string {
  const raw =
    process.env.NEXT_PUBLIC_APP_URL ||
    process.env.NEXTAUTH_URL ||
    process.env.BETTER_AUTH_URL ||
    "http://localhost:3000";
  return raw.replace(/\/+$/, "");
}

export async function sendVerificationEmail(params: {
  to: string;
  name?: string;
  token: string;
}): Promise<EmailSendResult> {
  const baseUrl = getAppBaseUrl();
  const verifyUrl = `${baseUrl}/verify-email?token=${encodeURIComponent(params.token)}`;
  const displayName = params.name?.trim() || "Scholar";
  const subject = "Verify your HighSchool Tutor email address";

  const html = `
    <!DOCTYPE html>
    <html>
      <head><meta charset="utf-8" /><title>${subject}</title></head>
      <body style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; background-color: #f8fafc; color: #0f172a; padding: 24px; margin: 0;">
        <div style="max-width: 560px; margin: 0 auto; background: #ffffff; border-radius: 16px; border: 1px solid #e2e8f0; overflow: hidden;">
          <div style="background-color: #047857; padding: 24px; text-align: center;">
            <h1 style="color: #ffffff; margin: 0; font-size: 20px; font-weight: 800;">HighSchool Tutor</h1>
            <p style="color: #a7f3d0; margin: 6px 0 0; font-size: 12px;">Philippine DepEd K-12 MATATAG AI Tutoring</p>
          </div>
          <div style="padding: 28px;">
            <h2 style="margin-top: 0; font-size: 18px;">Welcome, ${displayName}!</h2>
            <p style="font-size: 14px; line-height: 1.6; color: #334155;">
              Please confirm your email address to secure your HighSchool Tutor account. This link expires in <strong>24 hours</strong>.
            </p>
            <div style="text-align: center; margin: 28px 0;">
              <a href="${verifyUrl}" style="background-color: #047857; color: #ffffff; padding: 12px 28px; border-radius: 9999px; text-decoration: none; font-weight: 700; font-size: 14px; display: inline-block;">
                Verify Email Address
              </a>
            </div>
            <p style="font-size: 12px; color: #64748b; word-break: break-all;">
              If the button does not work, copy and paste this link:<br />${verifyUrl}
            </p>
          </div>
        </div>
      </body>
    </html>
  `;

  return sendTransactionalEmail({
    to: params.to,
    subject,
    html,
    text: `Welcome ${displayName},\n\nVerify your HighSchool Tutor email address (valid for 24 hours):\n${verifyUrl}`,
  });
}

export async function sendPasswordResetEmail(params: {
  to: string;
  name?: string;
  token: string;
}): Promise<EmailSendResult> {
  const baseUrl = getAppBaseUrl();
  const resetUrl = `${baseUrl}/reset-password?token=${encodeURIComponent(params.token)}`;
  const displayName = params.name?.trim() || "Scholar";
  const subject = "Reset your HighSchool Tutor password";

  const html = `
    <!DOCTYPE html>
    <html>
      <head><meta charset="utf-8" /><title>${subject}</title></head>
      <body style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; background-color: #f8fafc; color: #0f172a; padding: 24px; margin: 0;">
        <div style="max-width: 560px; margin: 0 auto; background: #ffffff; border-radius: 16px; border: 1px solid #e2e8f0; overflow: hidden;">
          <div style="background-color: #047857; padding: 24px; text-align: center;">
            <h1 style="color: #ffffff; margin: 0; font-size: 20px; font-weight: 800;">HighSchool Tutor</h1>
            <p style="color: #a7f3d0; margin: 6px 0 0; font-size: 12px;">Account Security & Password Recovery</p>
          </div>
          <div style="padding: 28px;">
            <h2 style="margin-top: 0; font-size: 18px;">Hello, ${displayName}</h2>
            <p style="font-size: 14px; line-height: 1.6; color: #334155;">
              We received a request to reset your password. Click the button below to choose a new password. This link is valid for <strong>1 hour</strong> and can only be used once.
            </p>
            <div style="text-align: center; margin: 28px 0;">
              <a href="${resetUrl}" style="background-color: #047857; color: #ffffff; padding: 12px 28px; border-radius: 9999px; text-decoration: none; font-weight: 700; font-size: 14px; display: inline-block;">
                Reset Password
              </a>
            </div>
            <p style="font-size: 12px; color: #64748b;">
              If you did not request a password reset, you can safely ignore this email.
            </p>
            <p style="font-size: 12px; color: #64748b; word-break: break-all;">
              Link: ${resetUrl}
            </p>
          </div>
        </div>
      </body>
    </html>
  `;

  return sendTransactionalEmail({
    to: params.to,
    subject,
    html,
    text: `Hello ${displayName},\n\nReset your HighSchool Tutor password (valid for 1 hour, single-use):\n${resetUrl}\n\nIf you did not request this, ignore this email.`,
  });
}
