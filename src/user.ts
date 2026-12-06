import { field } from './http.ts';
import type { Session, User } from './types.ts';

const ACCESS_TREE_CLAIM = 'ShiftSoftware/TypeAuth/Claims/AccessTree';

// The user comes from the session: the details from TokenDTO.UserData, and the access trees from the access token,
// which is the only place the server puts them.
export function userFromSession(session: Session | null): User | null {
  if (!session) return null;
  const data = session.userData;
  const emails: unknown[] = field(data, 'emails') ?? [];
  const phones: unknown[] = field(data, 'phones') ?? [];
  return {
    id: String(field(data, 'id') ?? ''),
    username: field(data, 'username') ?? '',
    fullName: field(data, 'fullName') ?? '',
    emails: emails.map((item) => ({ email: field(item, 'email'), isVerified: !!field(item, 'isVerified') })),
    phones: phones.map((item) => ({ phone: field(item, 'phone'), isVerified: !!field(item, 'isVerified') })),
    companyType: field(data, 'companyType') ?? null,
    accessTrees: accessTrees(session.accessToken)
  };
}

function accessTrees(accessToken: string): string[] {
  const claim = tokenPayload(accessToken)?.[ACCESS_TREE_CLAIM];
  if (claim === undefined) return [];
  return Array.isArray(claim) ? claim : [claim];
}

function tokenPayload(token: string): Record<string, any> | null {
  try {
    const part = token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
    const bytes = Uint8Array.from(atob(part), (char) => char.charCodeAt(0));
    return JSON.parse(new TextDecoder().decode(bytes));
  } catch {
    return null;
  }
}

// Holds the current user and tells listeners when it changes. A refresh that returns the same user is not a change.
export function createUserState(initialSession: Session | null) {
  let user = userFromSession(initialSession);
  let snapshot = JSON.stringify(user);
  const listeners = new Set<(user: User | null) => void>();
  return {
    get: (): User | null => user,
    update(session: Session | null): void {
      const next = userFromSession(session);
      const nextSnapshot = JSON.stringify(next);
      if (nextSnapshot === snapshot) return;
      user = next;
      snapshot = nextSnapshot;
      for (const listener of [...listeners]) listener(user);
    },
    subscribe(listener: (user: User | null) => void): () => void {
      if (typeof listener !== 'function') throw new TypeError('LoginJS: onUserChange needs a function.');
      listeners.add(listener);
      return () => { listeners.delete(listener); };
    }
  };
}
