import crypto from 'node:crypto';
import type { HttpRequest, HttpResponse } from '../apiRouter.js';
import {
  authService,
  createSessionCookie,
  isValidEmail,
  upsertOAuthUser,
} from './authService.js';

const EPHEMERAL_STATE_KEY = crypto.randomBytes(32).toString('hex');

function getStateSecret(): string {
  return process.env.AUTH_SECRET?.trim() || EPHEMERAL_STATE_KEY;
}

function signOAuthState(portal: 'passenger' | 'admin'): string {
  const payload = {
    nonce: crypto.randomBytes(12).toString('hex'),
    portal,
    exp: Math.floor(Date.now() / 1000) + 600, // 10 min
  };
  const b64 = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto.createHmac('sha256', getStateSecret()).update(b64).digest('base64url');
  return `${b64}.${sig}`;
}

function verifyOAuthState(state: string | undefined): { valid: boolean; portal: 'passenger' | 'admin' } {
  if (!state) return { valid: false, portal: 'passenger' };
  const dot = state.indexOf('.');
  if (dot <= 0) return { valid: false, portal: 'passenger' };
  const b64 = state.slice(0, dot);
  const sig = state.slice(dot + 1);
  const expected = crypto.createHmac('sha256', getStateSecret()).update(b64).digest('base64url');
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    return { valid: false, portal: 'passenger' };
  }
  try {
    const parsed = JSON.parse(Buffer.from(b64, 'base64url').toString('utf8')) as {
      portal?: string;
      exp?: number;
    };
    if (!parsed.exp || parsed.exp < Math.floor(Date.now() / 1000)) {
      return { valid: false, portal: 'passenger' };
    }
    return {
      valid: true,
      portal: parsed.portal === 'admin' ? 'admin' : 'passenger',
    };
  } catch {
    return { valid: false, portal: 'passenger' };
  }
}

export function resolveSiteOrigin(req: HttpRequest & { headers?: Record<string, string | undefined> }): string {
  const envUrl =
    process.env.APP_URL?.trim() ||
    process.env.SITE_URL?.trim() ||
    (process.env.VERCEL_PROJECT_PRODUCTION_URL
      ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL.trim()}`
      : '') ||
    (process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL.trim()}` : '');
  if (envUrl) return envUrl.replace(/\/+$/, '');

  const host = req.headers?.['x-forwarded-host'] || req.headers?.host || 'localhost:5173';
  const proto = req.headers?.['x-forwarded-proto'] || (host.includes('localhost') ? 'http' : 'https');
  return `${proto}://${host}`;
}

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

  // Google OAuth 2.0 initiation
  if (method === 'GET' && path === '/auth/google') {
    const clientId = process.env.GOOGLE_CLIENT_ID?.trim();
    const clientSecret = process.env.GOOGLE_CLIENT_SECRET?.trim();
    const portal = req.query.portal === 'admin' ? 'admin' : 'passenger';
    const origin = resolveSiteOrigin(req);
    const redirectUri = `${origin}/api/auth/google/callback`;

    if (!clientId || !clientSecret) {
      console.error('[fog-auth] Google OAuth unconfigured: missing GOOGLE_CLIENT_ID or GOOGLE_CLIENT_SECRET');
      if (req.query.check === '1') {
        return jsonRes(501, { error: 'Google sign-in is not configured' }, corsOrigin);
      }
      return redirectRes(`${origin}/login?error=google_not_configured`);
    }

    const state = signOAuthState(portal);
    const url = new URL('https://accounts.google.com/o/oauth2/v2/auth');
    url.searchParams.set('client_id', clientId);
    url.searchParams.set('redirect_uri', redirectUri);
    url.searchParams.set('response_type', 'code');
    url.searchParams.set('scope', 'openid email profile');
    url.searchParams.set('state', state);
    url.searchParams.set('prompt', 'select_account');

    if (req.query.check === '1') {
      return jsonRes(200, { url: url.toString(), redirectUri }, corsOrigin);
    }
    return redirectRes(url.toString());
  }

  // Google OAuth 2.0 callback
  if (method === 'GET' && path === '/auth/google/callback') {
    const origin = resolveSiteOrigin(req);
    const redirectUri = `${origin}/api/auth/google/callback`;

    if (req.query.error) {
      console.error('[fog-auth] Google OAuth returned error:', req.query.error, req.query.error_description);
      return redirectRes(`${origin}/login?error=${encodeURIComponent(req.query.error)}`);
    }

    const stateCheck = verifyOAuthState(req.query.state);
    if (!stateCheck.valid) {
      console.error('[fog-auth] Invalid or expired OAuth state parameter');
      return redirectRes(`${origin}/login?error=csrf_state_invalid`);
    }

    const code = req.query.code;
    const clientId = process.env.GOOGLE_CLIENT_ID?.trim();
    const clientSecret = process.env.GOOGLE_CLIENT_SECRET?.trim();
    if (!clientId || !clientSecret) {
      console.error('[fog-auth] Missing GOOGLE_CLIENT_ID or GOOGLE_CLIENT_SECRET on callback');
      return redirectRes(`${origin}/login?error=google_not_configured`);
    }
    if (!code) {
      return redirectRes(`${origin}/login?error=missing_oauth_code`);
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
      const tokenJson = (await tokenRes.json()) as {
        access_token?: string;
        error?: string;
        error_description?: string;
      };
      if (!tokenRes.ok || !tokenJson.access_token) {
        console.error('[fog-auth] Google token exchange failed:', tokenJson.error, tokenJson.error_description);
        const errCode =
          tokenJson.error === 'redirect_uri_mismatch'
            ? 'redirect_uri_mismatch'
            : 'token_exchange_failed';
        return redirectRes(`${origin}/login?error=${errCode}`);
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
        console.error('[fog-auth] Google userinfo missing email');
        return redirectRes(`${origin}/login?error=google_no_email`);
      }

      const user = upsertOAuthUser(profile.email, profile.name ?? '', profile.picture ?? null);
      if (stateCheck.portal === 'admin' && user.role !== 'admin') {
        console.warn('[fog-auth] Non-admin email rejected from admin portal:', user.email);
        return redirectRes(`${origin}/login?error=admin_not_authorised&portal=admin`);
      }

      const { cookie } = createSessionCookie(user);
      return redirectRes(
        stateCheck.portal === 'admin' ? `${origin}/admin` : `${origin}/app`,
        cookie,
      );
    } catch (err) {
      console.error('[fog-auth] Unexpected Google OAuth callback error:', err);
      return redirectRes(`${origin}/login?error=google_oauth_error`);
    }
  }

  return null;
}
