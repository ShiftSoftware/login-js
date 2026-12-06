import { field } from './http.ts';
import { tokenPayload } from './protocol.ts';
import type { Session, User } from './types.ts';

const ACCESS_TREE_CLAIM = 'ShiftSoftware/TypeAuth/Claims/AccessTree';

// The user comes from the session: the details from TokenDTO.UserData, and the access trees from the access token,
// which is the only place the server puts them.
export function userFromSession(session: Session | null): User | null {
  if (!session) return null;
  const data = session.userData;
  const id = field(data, 'id');
  const companyType = field(data, 'companyType');
  // Each field is read by type, so stored data edited into the wrong shape gives empty values instead of an error.
  return {
    id: typeof id === 'string' || typeof id === 'number' ? String(id) : '',
    username: text(field(data, 'username')),
    fullName: text(field(data, 'fullName')),
    emails: list(field(data, 'emails')).map((item) => ({ email: text(field(item, 'email')), isVerified: field(item, 'isVerified') === true })),
    phones: list(field(data, 'phones')).map((item) => ({ phone: text(field(item, 'phone')), isVerified: field(item, 'isVerified') === true })),
    companyType: typeof companyType === 'number' ? companyType : null,
    accessTrees: list(tokenPayload(session.accessToken)?.[ACCESS_TREE_CLAIM] ?? []).filter((tree) => typeof tree === 'string')
  };
}

const text = (value: unknown): string => (typeof value === 'string' ? value : '');
const list = (value: unknown): unknown[] => (Array.isArray(value) ? value : value === undefined || value === null ? [] : [value]);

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
