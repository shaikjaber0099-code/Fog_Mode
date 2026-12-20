import crypto from 'node:crypto';
import type { HttpRequest, HttpResponse } from '../apiRouter.js';
import {
  authService,
  createSessionCookie,
  isValidEmail,
  upsertOAuthUser,
} from './authService.js';

function jsonRes(
  statusCode: number,
  data: unknown,
  corsOrigin: string,
  extraHeaders?: Record<string, string>,
): HttpResponse {
  return {
    statusCode,
    headers: {
      'Content-Type': 'application/json',
      'Access-Control-Allow-Origin': corsOrigin,
      'Access-Control-Allow-Methods': 'GET,POST,PATCH,DELETE,OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type,Authorization',
      'Access-Control-Allow-Credentials': 'true',
      ...(extraHeaders ?? {}),
    },
    body: JSON.stringify(data),
  };
}

function redirectRes(location: string, cookie?: string): HttpResponse {
  return {
    statusCode: 302,
    headers: {
      Location: location,
      ...(cookie ? { 'Set-Cookie': cookie } : {}),
    },
    body: '',
  };
}

function parseJson(body: string | null): Record<string, unknown> {
  if (!body) return {};
  try {
    return JSON.parse(body) as Record<string, unknown>;
  } catch {
    return {};
  }
}

export async function handleAuthRequest(
  req: HttpRequest & { headers?: Record<string, string | undefined> },
  path: string,
  corsOrigin: string,
): Promise<HttpResponse | null> {
  const method = req.method.toUpperCase();

  if (method === 'GET' && path === '/auth/session') {
    const session = authService.getSession({ ...req, path });
    return jsonRes(200, { authenticated: Boolean(session), session }, corsOrigin);
  }

  if (method === 'POST' && path === '/auth/login') {
    const body = parseJson(req.body);
    const email = typeof body.email === 'string' ? body.email : '';
    const password = typeof body.password === 'string' ? body.password : '';
    const res = await authService.signIn(email, password);
    if (!res.ok) return jsonRes(res.status, { error: res.error }, corsOrigin);
    return jsonRes(200, { session: res.session }, corsOrigin, { 'Set-Cookie': res.cookie });
  }

  if (method === 'POST' && path === '/auth/signup') {
    const body = parseJson(req.body);
    const email = typeof body.email === 'string' ? body.email : '';
    const password = typeof body.password === 'string' ? body.password : '';
    const name = typeof body.name === 'string' ? body.name : '';
    const res = await authService.signUp(email, password, name);
    if (!res.ok) return jsonRes(res.status, { error: res.error }, corsOrigin);
    return jsonRes(201, { session: res.session }, corsOrigin, { 'Set-Cookie': res.cookie });
  }

  if (method === 'POST' && path === '/auth/logout') {
    const { cookie } = authService.signOut();
    return jsonRes(200, { ok: true }, corsOrigin, { 'Set-Cookie': cookie });
  }

  if (method === 'POST' && path === '/auth/forgot-password') {
    const body = parseJson(req.body);
    const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
    if (!isValidEmail(email)) {
      return jsonRes(400, { error: 'Enter a valid email address.' }, corsOrigin);
    }
    return jsonRes(
      200,
      {
        ok: true,
        message: 'If an account exists for that email, reset instructions have been queued (simulated).',
      },
      corsOrigin,
    );
  }

  // Real Google OAuth 2.0 redirect
  if (method === 'GET' && path === '/auth/google') {
    const clientId = process.env.GOOGLE_CLIENT_ID?.trim();
    const redirectUri = req.query.redirectUri || 'http://localhost:5173/api/auth/google/callback';
    if (!clientId) {
      return jsonRes(
        501,
        { error: 'GOOGLE_CLIENT_ID is not configured on the server (.env).' },
        corsOrigin,
      );
    }
    const state = crypto.randomBytes(16).toString('hex');
    const url = new URL('https://accounts.google.com/o/oauth2/v2/auth');
    url.searchParams.set('client_id', clientId);
    url.searchParams.set('redirect_uri', redirectUri);
    url.searchParams.set('response_type', 'code');
    url.searchParams.set('scope', 'openid email profile');
    url.searchParams.set('state', state);
    return redirectRes(url.toString());
  }

  if (method === 'GET' && path === '/auth/google/callback') {
    const code = req.query.code;
    const clientId = process.env.GOOGLE_CLIENT_ID?.trim();
    const clientSecret = process.env.GOOGLE_CLIENT_SECRET?.trim();
    const redirectUri = req.query.redirectUri || 'http://localhost:5173/api/auth/google/callback';

    if (!code || !clientId || !clientSecret) {
      return redirectRes('/login?error=google_oauth_unconfigured');
    }

    try {
      const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({
          code,
          client_id: clientId,
          client_secret: clientSecret,
          redirect_uri: redirectUri,
          grant_type: 'authorization_code',
        }),
      });
      const tokenJson = (await tokenRes.json()) as { access_token?: string };
      if (!tokenRes.ok || !tokenJson.access_token) {
        return redirectRes('/login?error=google_token_failed');
      }

      const infoRes = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
        headers: { Authorization: `Bearer ${tokenJson.access_token}` },
      });
      const profile = (await infoRes.json()) as {
        email?: string;
        name?: string;
        picture?: string;
      };
      if (!profile.email) {
        return redirectRes('/login?error=google_no_email');
      }

      const user = upsertOAuthUser(profile.email, profile.name ?? '', profile.picture ?? null);
      const { cookie } = createSessionCookie(user);
      return redirectRes(user.role === 'admin' ? '/admin' : '/app', cookie);
    } catch {
      return redirectRes('/login?error=google_oauth_error');
    }
  }

  return null;
}
