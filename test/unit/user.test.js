import test from 'node:test';
import assert from 'node:assert/strict';
import { client, jwt, memoryStorage, session, tokenDto } from './helpers.js';
import { create } from '../../src/index.ts';

const LOGIN = '/api/identity/v2/login';

test('the user carries the details and every access tree from the token', async () => {
  const access = jwt({ 'ShiftSoftware/TypeAuth/Claims/AccessTree': ['{"a":1}', '{"b":2}'] });
  const { auth } = client({ [LOGIN]: [session(tokenDto({ access }))] });
  const { user } = await auth.signIn({ username: 'jane', password: 'x' });

  assert.deepEqual(user, {
    id: 'u1', username: 'jane', fullName: 'Jane Doe',
    emails: [{ email: 'jane@example.com', isVerified: false }], phones: [], companyType: null,
    accessTrees: ['{"a":1}', '{"b":2}']
  });
});

test('a stored session is the user at start, and survives a new client', async () => {
  const storage = memoryStorage();
  const { auth } = client({ [LOGIN]: [session()] }, { storage });
  await auth.signIn({ username: 'jane', password: 'x' });

  const again = create({ identityUrl: 'https://identity.test', storage, fetch: async () => { throw new Error('no calls'); } });
  assert.equal(again.getUser().username, 'jane');
});

test('listeners hear sign-in and sign-out, not a refresh of the same user', async () => {
  const { auth, time } = client({ [LOGIN]: [session()], '/api/identity/v2/refresh': [session()] });
  const seen = [];
  const unsubscribe = auth.onUserChange((user) => seen.push(user?.username ?? null));

  await auth.signIn({ username: 'jane', password: 'x' });
  time.advance(900_000);
  await auth.getToken();
  await auth.signOut();
  unsubscribe();
  await auth.signIn({ username: 'jane', password: 'x' });

  assert.deepEqual(seen, ['jane', null]);
});

test('signOut clears this device; everywhere is not available yet', async () => {
  const { auth, storage } = client({ [LOGIN]: [session()] });
  await auth.signIn({ username: 'jane', password: 'x' });
  await assert.rejects(auth.signOut({ everywhere: true }), /does not have yet/);
  assert.notEqual(auth.getUser(), null);

  await auth.signOut();
  assert.equal(auth.getUser(), null);
  assert.equal(storage.items.size, 0);
});

test('create checks its options', () => {
  assert.throws(() => create({}), TypeError);
  assert.throws(() => create({ identityUrl: 'https://x', appId: 5, storage: memoryStorage() }), TypeError);
});
