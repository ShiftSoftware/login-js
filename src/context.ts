import type { createSessionStore } from './session-store.ts';
import type { KeyValueStorage, Session, TokenResult, Unavailable } from './types.ts';
import type { createUserState } from './user.ts';

// The state one client shares between its parts. index.ts builds it.
export interface Context {
  identityUrl: string;
  pageUrl: string;
  appId: string | undefined;
  storage: KeyValueStorage;
  redirectKey: string;
  store: ReturnType<typeof createSessionStore>;
  user: ReturnType<typeof createUserState>;
  fetch: typeof fetch;
  now: () => number;
  navigate: (url: string) => void;
  timeoutMs: number;
  skewMs: number;
  backoffInitialMs: number;
  backoffMaxMs: number;
  pendingMfa: { handle: string; verifier: string } | null;
  refreshing: Promise<TokenResult> | null;
  failures: number;
  retryAt: number;
  // Why the last refresh failed, for the calls that wait out the back-off without asking the server.
  lastFailure: Unavailable;
  generation: number;
  startSession(session: Session): void;
  endSession(): void;
}
