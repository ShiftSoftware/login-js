import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

// Serves the playground on the address registered for the loginjs-dev app in Identity. Identity sends the page
// sign-in back to /Auth/Token, which is the playground page too.
const root = fileURLToPath(new URL('..', import.meta.url));
const port = Number(process.env.PORT ?? 5300);
const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8' };

export const server = createServer(async (request, response) => {
  const path = new URL(request.url, 'http://localhost').pathname;
  const file = path === '/' || path === '/Auth/Token' || !extname(path) ? 'playground/index.html' : normalize(path).replace(/^[\\/]+/, '');
  if (!/^(dist|playground|docs)[\\/]/.test(file)) {
    response.writeHead(404).end();
    return;
  }
  try {
    const body = await readFile(join(root, file));
    response.writeHead(200, { 'Content-Type': types[extname(file)] ?? 'application/octet-stream' }).end(body);
  } catch {
    response.writeHead(404).end();
  }
});

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  server.listen(port, () => console.log(`Login JS playground: http://localhost:${port}`));
}
