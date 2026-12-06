// Proof keys: the secret (verifier) stays on the device and only its hash (challenge) is sent first, so a stolen
// code or operation handle is useless without the device.

function base64url(bytes: Uint8Array): string {
  return btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

// v2 sign-in: a 43-character verifier and base64url(SHA-256(verifier)), as the server checks in OperationCredential.cs.
export function createVerifier(): string {
  return base64url(crypto.getRandomValues(new Uint8Array(32)));
}

export async function sha256Challenge(verifier: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier));
  return base64url(new Uint8Array(digest));
}

// App codes: the server wants a GUID verifier and the uppercase hex SHA-512 of its text (AuthService.AppCodes.cs).
export function createGuidVerifier(): string {
  return crypto.randomUUID();
}

export async function sha512HexChallenge(verifier: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-512', new TextEncoder().encode(verifier));
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0')).join('').toUpperCase();
}
