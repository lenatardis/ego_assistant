/**
 * Local run of the function, for checks with curl or the apps on localhost:
 *   PORT=3100 npm run dev     (reads .env in this folder if there is one)
 * Uses the real Gemini keys and Neon database from the environment.
 */
import { createServer } from 'node:http';
import { existsSync } from 'node:fs';

// Before the function's module is loaded: it reads the environment once, at import.
if (existsSync('.env')) process.loadEnvFile('.env');
const { default: handler } = await import('../api/chat.js');
const port = Number(process.env.PORT) || 3100;

createServer(async (req, res) => {
  const chunks: Buffer[] = [];
  for await (const chunk of req) chunks.push(chunk as Buffer);
  const headers = new Headers();
  for (const [k, v] of Object.entries(req.headers)) if (typeof v === 'string') headers.set(k, v);
  if (!headers.has('x-forwarded-for')) headers.set('x-forwarded-for', req.socket.remoteAddress ?? '127.0.0.1');
  const request = new Request(`http://localhost:${port}${req.url}`, {
    method: req.method,
    headers,
    body: ['GET', 'HEAD'].includes(req.method ?? '') ? undefined : Buffer.concat(chunks),
  });
  const response = await handler.fetch(request);
  res.writeHead(response.status, Object.fromEntries(response.headers));
  res.end(Buffer.from(await response.arrayBuffer()));
}).listen(port, () => console.log(`ego-assistant on http://localhost:${port}/api/chat`));
