import type { Context } from './context.ts';
import { cancelPendingMfa } from './login.ts';

export async function signOut(context: Context, options?: { everywhere?: boolean }): Promise<void> {
  if (options?.everywhere) {
    throw new Error('LoginJS: signOut({ everywhere: true }) needs a sign-out route that ShiftIdentity does not have yet.');
  }
  cancelPendingMfa(context);
  context.endSession();
}
