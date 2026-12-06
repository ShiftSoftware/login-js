export interface Session {
  accessToken: string;
  accessExpiresAt: number;
  refreshToken: string;
  refreshExpiresAt: number | null;
  userData: unknown;
  // Which route renews it: "v2" sessions use v2/refresh, "app" sessions use api/Auth/Refresh.
  source: 'v2' | 'app';
}

export interface User {
  id: string;
  username: string;
  fullName: string;
  emails: { email: string; isVerified: boolean }[];
  phones: { phone: string; isVerified: boolean }[];
  companyType: number | null;
  accessTrees: string[];
}

export type Step = 'existingMfa' | 'passwordChange' | 'mfaRecovery' | 'mfaEnrollment' | 'emailVerification' | 'password' | 'providerConfirmation' | string;

// Why the server could not be used: no answer ('network'), no answer in time ('timeout'), or an answer that was an
// error or unreadable ('server', with its HTTP status).
export type Unavailable = { kind: 'temporarilyUnavailable'; cause: 'network' | 'timeout' | 'server'; status?: number };

// What the server said beyond its code, when it said anything: the message of a legacy route or v2's Error, and the
// password rule a new password broke.
export type Refused = { kind: 'refused'; reason: string; serverMessage?: string; passwordFailure?: string };

export type SignInResult =
  | { kind: 'signedIn'; user: User }
  | { kind: 'mfaRequired' }
  | { kind: 'stepRequired'; step: Step }
  | Refused
  | Unavailable;

export type RedirectResult =
  | { kind: 'signedIn'; user: User; returnUrl: string }
  | Refused
  | Unavailable;

export type TokenResult =
  | { kind: 'tokenAvailable'; token: string; expiresAt: number }
  | { kind: 'signInRequired'; reason: string; step?: Step }
  | (Unavailable & { retryAfter: number });

export interface KeyValueStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export interface Options {
  identityUrl: string;
  appId?: string;
  storageKey?: string;
  pageUrl?: string;
  storage?: KeyValueStorage;
  fetch?: typeof fetch;
  now?: () => number;
  navigate?: (url: string) => void;
}

export interface LoginClient {
  getUser(): User | null;
  onUserChange(listener: (user: User | null) => void): () => void;
  signIn(credentials: { username: string; password: string }): Promise<SignInResult>;
  completeMfa(code: string): Promise<SignInResult>;
  signInWithPage(options?: { returnUrl?: string }): Promise<void>;
  handleRedirect(url?: string): Promise<RedirectResult>;
  getToken(): Promise<TokenResult>;
  signOut(options?: { everywhere?: boolean }): Promise<void>;
}
