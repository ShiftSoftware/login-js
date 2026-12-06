import { field } from './http.ts';
import type { Refused, Session } from './types.ts';

// The order must match AuthenticationFailure and AuthenticationStep in ShiftIdentity.Core/Authentication/AuthOutcome.cs:
// the server writes these enums as numbers.
const FAILURES = [
  'invalidRequest', 'invalidProof', 'invalidGrant', 'staleOperation', 'expired', 'attemptsExhausted',
  'accountUnavailable', 'clientDenied', 'unavailable', 'invalidNewPassword', 'duplicateIdentifier',
  'reauthenticationRequired', 'providerAccountNotFound', 'providerEmailUnverified',
  'authorizationPending', 'slowDown', 'accessDenied', 'expiredToken', 'deviceSignInNotAllowed',
  'requiredPasswordChangeNotAllowed', 'accessNotCovered', 'passwordSignInDisabled', 'providerNotAllowedForAccount'
];
const PASSWORD_FAILURES = ['tooShort', 'tooLong', 'invalidText', 'blocked', 'sameAsCurrent'];
const STEPS = ['existingMfa', 'passwordChange', 'mfaRecovery', 'mfaEnrollment', 'emailVerification', 'password', 'providerConfirmation'];

function enumName(names: string[], value: unknown): string {
  if (typeof value === 'number') return names[value] ?? String(value);
  if (typeof value === 'string') return names.find((name) => name.toLowerCase() === value.toLowerCase()) ?? value;
  return 'unknown';
}

export const failureName = (code: unknown): string => enumName(FAILURES, code);
export const stepName = (step: unknown): string => enumName(STEPS, step);

// A refusal with what the server said beyond its code: v2's Error and PasswordFailure, or a legacy route's Message.Body.
export function refused(reason: string, body: unknown): Refused {
  const result: Refused = { kind: 'refused', reason };
  const message = field(body, 'error') ?? field(field(body, 'message'), 'body');
  if (typeof message === 'string' && message) result.serverMessage = message;
  const passwordFailure = field(body, 'passwordFailure');
  if (passwordFailure !== undefined && passwordFailure !== null) result.passwordFailure = enumName(PASSWORD_FAILURES, passwordFailure);
  return result;
}

export function tokenPayload(token: string): Record<string, any> | null {
  try {
    const part = token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
    const bytes = Uint8Array.from(atob(part), (char) => char.charCodeAt(0));
    return JSON.parse(new TextDecoder().decode(bytes));
  } catch {
    return null;
  }
}

// The structural check the Blazor client makes on v2 sessions (IsSession in AuthenticationFlow.cs); the API verifies
// the signature. Blazor also compares exp with the device clock; that is left out so a device whose clock runs fast
// can still sign in. Legacy app sessions are not checked, as in Blazor's legacy transport.
function isV2AccessToken(token: string, lifetime: number): boolean {
  const claims = tokenPayload(token);
  return lifetime <= 900 && claims?.shift_schema === '2' && claims?.shift_purpose === 'access';
}

// Turns a TokenDTO into the stored session. Expiry times come from the lifetimes and this device's clock, not from
// the token's exp claim, so a device clock that is off by a constant amount does not change when Login JS refreshes.
export function sessionFromToken(token: unknown, receivedAt: number, source: Session['source']): Session | null {
  const accessToken = field(token, 'token');
  const refreshToken = field(token, 'refreshToken');
  const accessLifetime = field(token, 'tokenLifeTimeInSeconds');
  const refreshLifetime = field(token, 'refreshTokenLifeTimeInSeconds');
  const flow = field(token, 'flow');
  if (typeof accessToken !== 'string' || !accessToken || typeof refreshToken !== 'string' || !refreshToken) return null;
  if (typeof accessLifetime !== 'number' || accessLifetime <= 0) return null;
  // Only Flow None (0) is an ordinary session; other flows are one-purpose tokens.
  if (flow !== undefined && flow !== null && flow !== 0 && String(flow).toLowerCase() !== 'none') return null;
  if (source === 'v2' && !isV2AccessToken(accessToken, accessLifetime)) return null;
  return {
    accessToken,
    accessExpiresAt: receivedAt + accessLifetime * 1000,
    refreshToken,
    refreshExpiresAt: typeof refreshLifetime === 'number' ? receivedAt + refreshLifetime * 1000 : null,
    userData: field(token, 'userData') ?? null,
    source
  };
}
