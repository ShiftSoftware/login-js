import type { Context } from './context.ts';
import { cancelPendingMfa } from './login.ts';

// ShiftIdentity has no sign-out route yet: a refresh token works until it expires or the account's security version
// changes. Signing out clears the session on this device, which is what every other Shift client does today.
export async function signOut(context: Context, options?: { everywhere?: boolean }): Promise<void> {
  if (options?.everywhere) {
    throw new Error('LoginJS: signOut({ everywhere: true }) needs a sign-out route that ShiftIdentity does not have yet.');
  }
  cancelPendingMfa(context);
  context.endSession();
}
