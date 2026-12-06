import type { Context } from './context.ts';

export interface Response {
  status: number;
  body: Record<string, unknown> | null;
}

// Every request Login JS makes goes through postJson. A network failure, a CORS refusal or a timeout is
// reported as status 0, so callers handle one shape and never a thrown error.
export async function postJson(context: Context, path: string, body: unknown, headers?: Record<string, string>): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), context.timeoutMs);
  try {
    const response = await context.fetch(context.identityUrl + path, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json', ...headers },
      body: JSON.stringify(body),
      signal: controller.signal
    });
    return { status: response.status, body: parseObject(await response.text()) };
  } catch {
    return { status: 0, body: null };
  } finally {
    clearTimeout(timer);
  }
}

function parseObject(text: string): Record<string, unknown> | null {
  try {
    const value: unknown = JSON.parse(text);
    return value && typeof value === 'object' ? (value as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}

// Framework hosts write PascalCase property names (Session, Code) and plain ASP.NET hosts write camelCase,
// so properties are read in any letter case.
export function field(value: unknown, name: string): any {
  if (!value || typeof value !== 'object') return undefined;
  const record = value as Record<string, unknown>;
  if (name in record) return record[name];
  const lower = name.toLowerCase();
  const key = Object.keys(record).find((candidate) => candidate.toLowerCase() === lower);
  return key === undefined ? undefined : record[key];
}

export function isUnavailable(status: number): boolean {
  return status === 0 || status === 408 || status === 429 || status >= 500;
}
