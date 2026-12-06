import type { KeyValueStorage, Session } from './types.ts';

// Keeps the session as JSON under one storage key. Reads are synchronous, like localStorage itself.
export function createSessionStore(storage: KeyValueStorage, key: string) {
  return {
    read(): Session | null {
      try {
        const value = JSON.parse(storage.getItem(key) ?? 'null');
        return value && typeof value === 'object' && value.accessToken ? (value as Session) : null;
      } catch {
        return null;
      }
    },
    write(session: Session): void {
      storage.setItem(key, JSON.stringify(session));
    },
    clear(): void {
      storage.removeItem(key);
    },
    // Another tab signed in or out: the browser fires "storage" in every other tab of the same origin.
    onOtherTabChange(listener: () => void): () => void {
      if (typeof window === 'undefined') return () => {};
      const handle = (event: StorageEvent) => {
        if (event.key === key || event.key === null) listener();
      };
      window.addEventListener('storage', handle);
      return () => window.removeEventListener('storage', handle);
    }
  };
}
