/**
 * Client-safe mapping from Better Auth / Google OAuth error codes to friendly UI messages.
 */
export function mapOAuthErrorCodeToMessage(code?: string | null): string {
  if (!code) {
    return "Unable to sign in with Google. Please try again.";
  }

  const normalized = code.trim().toLowerCase();
  switch (normalized) {
    case "invalid_code":
      return "Your Google sign-in session expired or the authorization code was already used. Please click Google once to try again.";
    case "unable_to_link_account":
    case "account_not_linked":
      return "We could not link your Google account automatically. Please sign in with your email and password or verify your email first.";
    case "state_mismatch":
    case "invalid_state":
      return "Your sign-in verification state expired. Please start Google sign-in again.";
    case "access_denied":
      return "Google sign-in was cancelled. You can try again or sign in with your email and password.";
    case "email_not_found":
    case "unable_to_get_user_info":
      return "Google did not share a verified email address for this account. Please try another Google account.";
    default:
      try {
        return decodeURIComponent(code);
      } catch {
        return code;
      }
  }
}
