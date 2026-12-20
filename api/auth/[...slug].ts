import { handleAuthRequest } from '../apps/backend/src/auth/authRouter.js';

interface VercelReq {
  method?: string;
  url?: string;
  headers: Record<string, string | string[] | undefined>;
  query?: Record<string, string | string[] | undefined>;
  body?: unknown;
}

interface VercelRes {
  status: (code: number) => VercelRes;
  setHeader: (name: string, value: string | string[]) => void;
  send: (body: string) => void;
  end: () => void;
}

export default async function handler(req: VercelReq, res: VercelRes) {
  const rawUrl = req.url ?? '/api/auth/session';
  const parsed = new URL(rawUrl, 'https://localhost');
  const subPath = parsed.pathname.replace(/^\/api(?=\/|$)/, '') || '/';

  const query: Record<string, string | undefined> = {};
  parsed.searchParams.forEach((v, k) => {
    query[k] = v;
  });

  const headers: Record<string, string | undefined> = {};
  for (const [k, v] of Object.entries(req.headers ?? {})) {
    headers[k.toLowerCase()] = Array.isArray(v) ? v.join('; ') : v;
  }

  const body =
    req.body === undefined || req.body === null
      ? null
      : typeof req.body === 'string'
        ? req.body
        : JSON.stringify(req.body);

  const corsOrigin = headers.origin || '*';
  const out = await handleAuthRequest(
    { method: req.method ?? 'GET', path: subPath, query, body, headers },
    subPath,
    corsOrigin,
  );

  if (!out) {
    res.status(404).setHeader('Content-Type', 'application/json');
    res.send(JSON.stringify({ error: `Auth route not found: ${subPath}` }));
    return;
  }

  for (const [k, v] of Object.entries(out.headers)) {
    res.setHeader(k, v);
  }
  res.status(out.statusCode);
  if (out.body) res.send(out.body);
  else res.end();
}
