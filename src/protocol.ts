import { field } from './http.ts';
import type { Session } from './types.ts';

// The order must match AuthenticationFailure and AuthenticationStep in ShiftIdentity.Core/Authentication/AuthOutcome.cs:
// the server writes these enums as numbers.
const FAILURES = [
  'invalidRequest', 'invalidProof', 'invalidGrant', 'staleOperation', 'expired', 'attemptsExhausted',
  'accountUnavailable', 'clientDenied', 'unavailable', 'invalidNewPassword', 'duplicateIdentifier',
  'reauthenticationRequired', 'providerAccountNotFound', 'providerEmailUnverified',
  'authorizationPending', 'slowDown', 'accessDenied', 'expiredToken', 'deviceSignInNotAllowed',
  'requiredPasswordChangeNotAllowed', 'accessNotCovered', 'passwordSignInDisabled', 'providerNotAllowedForAccount'
];
const STEPS = ['existingMfa', 'passwordChange', 'mfaRecovery', 'mfaEnrollment', 'emailVerification', 'password', 'providerConfirmation'];

function enumName(names: string[], value: unknown): string {
  if (typeof value === 'number') return names[value] ?? String(value);
  if (typeof value === 'string') return names.find((name) => name.toLowerCase() === value.toLowerCase()) ?? value;
  return 'unknown';
}

export const failureName = (code: unknown): string => enumName(FAILURES, code);
export const stepName = (step: unknown): string => enumName(STEPS, step);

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
  return {
    accessToken,
    accessExpiresAt: receivedAt + accessLifetime * 1000,
    refreshToken,
    refreshExpiresAt: typeof refreshLifetime === 'number' ? receivedAt + refreshLifetime * 1000 : null,
    userData: field(token, 'userData') ?? null,
    source
  };
}
