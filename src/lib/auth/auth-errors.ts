const DEFAULT_AUTH_ERROR = 'Unable to sign in right now. Please try again.';

const AUTH_ERROR_MESSAGES: Record<string, string> = {
  CredentialsSignin: 'Invalid email or password.',
  AccessDenied: 'Access was denied. This account may be deactivated or its email is not verified.',
  Configuration: 'Sign-in is temporarily unavailable. Please try again shortly.',
  OAuthSignin: 'Could not start Google sign-in. Please try again.',
  OAuthCallback: 'Google sign-in was cancelled or expired. Please try again.',
  OAuthCreateAccount: 'We could not create your account with Google. Please try again.',
  OAuthAccountNotLinked: 'This email is linked to another sign-in method. Use the original one.',
  Callback: DEFAULT_AUTH_ERROR,
  SessionRequired: 'Please sign in to continue.',
};

// Messages thrown on purpose by the credentials provider. Anything else stays hidden from users.
export const SAFE_CREDENTIAL_ERRORS = {
  missing: 'Email and password are required.',
  invalid: 'Invalid email or password.',
  inactive: 'This account has been deactivated.',
  googleOnly: 'This account uses Google sign-in. Continue with Google instead.',
  unavailable: DEFAULT_AUTH_ERROR,
} as const;

const SAFE_MESSAGES = new Set<string>(Object.values(SAFE_CREDENTIAL_ERRORS));

export function getAuthErrorMessage(error?: string | null) {
  if (!error) {
    return undefined;
  }

  if (SAFE_MESSAGES.has(error)) {
    return error;
  }

  return AUTH_ERROR_MESSAGES[error] ?? DEFAULT_AUTH_ERROR;
}

/** Only same-origin destinations are allowed, so a crafted link cannot redirect users elsewhere. */
export function getSafeCallbackPath(origin: string, callbackUrl?: string | null) {
  if (!callbackUrl) {
    return '/';
  }

  try {
    const url = new URL(callbackUrl, origin);
    if (url.origin !== origin || url.pathname.startsWith('/auth')) {
      return '/';
    }

    return `${url.pathname}${url.search}${url.hash}`;
  } catch {
    return '/';
  }
}
