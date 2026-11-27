import type { Request, RequestHandler, Response } from 'express';
import { env } from '../config/env.js';
import { issueCsrfToken } from '../middleware/csrf.js';
import { authService } from '../services/auth.service.js';
import type { RequestMeta } from '../types/auth.js';
import { AppError } from '../utils/AppError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import type { LoginInput, RegisterInput } from '../validators/auth.validator.js';

const REFRESH_COOKIE_NAME = 'jobhunt_refresh_token';

function extractMeta(req: Request): RequestMeta {
  return {
    ipAddress: req.ip ?? null,
    userAgent: req.get('user-agent') ?? null,
  };
}

function setRefreshCookie(res: Response, token: string, expiresAt: Date): void {
  res.cookie(REFRESH_COOKIE_NAME, token, {
    httpOnly: true,
    secure: env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/api/v1/auth',
    expires: expiresAt,
  });
}

function clearRefreshCookie(res: Response): void {
  res.clearCookie(REFRESH_COOKIE_NAME, {
    httpOnly: true,
    secure: env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/api/v1/auth',
  });
}

export const getCsrf: RequestHandler = asyncHandler(async (_req: Request, res: Response) => {
  const csrfToken = issueCsrfToken(res);
  res.status(200).json({ data: { csrfToken } });
});

export const register: RequestHandler = asyncHandler(async (req: Request, res: Response) => {
  const input = req.body as RegisterInput;
  const session = await authService.register(input, extractMeta(req));

  setRefreshCookie(res, session.refreshToken, session.refreshExpiresAt);
  const csrfToken = issueCsrfToken(res);

  res.status(201).json({
    data: {
      user: session.user,
      accessToken: session.accessToken,
      csrfToken,
    },
  });
});

export const login: RequestHandler = asyncHandler(async (req: Request, res: Response) => {
  const input = req.body as LoginInput;
  const session = await authService.login(input, extractMeta(req));

  setRefreshCookie(res, session.refreshToken, session.refreshExpiresAt);
  const csrfToken = issueCsrfToken(res);

  res.status(200).json({
    data: {
      user: session.user,
      accessToken: session.accessToken,
      csrfToken,
    },
  });
});

export const refresh: RequestHandler = asyncHandler(async (req: Request, res: Response) => {
  const rawRefreshToken = req.cookies?.[REFRESH_COOKIE_NAME] as string | undefined;

  try {
    const session = await authService.refreshSession(rawRefreshToken, extractMeta(req));
    setRefreshCookie(res, session.refreshToken, session.refreshExpiresAt);
    const csrfToken = issueCsrfToken(res);

    res.status(200).json({
      data: {
        user: session.user,
        accessToken: session.accessToken,
        csrfToken,
      },
    });
  } catch (error) {
    clearRefreshCookie(res);
    throw error;
  }
});

export const logout: RequestHandler = asyncHandler(async (req: Request, res: Response) => {
  const rawRefreshToken = req.cookies?.[REFRESH_COOKIE_NAME] as string | undefined;
  await authService.logout(rawRefreshToken);
  clearRefreshCookie(res);

  res.status(200).json({
    data: { message: 'Signed out successfully' },
  });
});

export const me: RequestHandler = asyncHandler(async (req: Request, res: Response) => {
  if (!req.user) {
    throw new AppError('Authentication required', 401, 'UNAUTHORIZED');
  }
  const user = await authService.getCurrentUser(req.user.id);
  res.status(200).json({ data: { user } });
});

export const getLinkedInUrl: RequestHandler = asyncHandler(async (req: Request, res: Response) => {
  const redirectUri = (req.query.redirect_uri as string) || '';
  const result = authService.getLinkedInAuthUrl(redirectUri);
  res.status(200).json({ data: result });
});

export const linkedinCallback: RequestHandler = asyncHandler(
  async (req: Request, res: Response) => {
    const code = req.query.code as string | undefined;
    const redirectUri = (req.query.redirect_uri as string) || '';
    if (!code) {
      throw new AppError('Authorization code missing', 400, 'CODE_MISSING');
    }

    try {
      const session = await authService.handleLinkedInCallback(code, redirectUri, extractMeta(req));
      setRefreshCookie(res, session.refreshToken, session.refreshExpiresAt);
      issueCsrfToken(res);

      res.send(`
      <html>
        <head><title>LinkedIn Authentication Success</title></head>
        <body style="font-family: sans-serif; text-align: center; padding-top: 50px;">
          <h3>Authentication successful!</h3>
          <p>You can close this window now.</p>
          <script>
            if (window.opener) {
              window.opener.postMessage({ type: 'OAUTH_AUTH_SUCCESS' }, '*');
              window.close();
            } else {
              window.location.href = '/';
            }
          </script>
        </body>
      </html>
    `);
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Authentication failed';
      res.status(401).send(`
      <html>
        <head><title>LinkedIn Authentication Failed</title></head>
        <body style="font-family: sans-serif; text-align: center; padding-top: 50px; color: #dc2626;">
          <h3>Authentication Failed</h3>
          <p>${errorMessage}</p>
          <script>
            setTimeout(() => window.close(), 4000);
          </script>
        </body>
      </html>
    `);
    }
  },
);
