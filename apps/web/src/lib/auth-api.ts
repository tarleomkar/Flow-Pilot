import { apiBaseUrl } from '@/lib/api';

/**
 * Public user returned by the API.
 */
export type PublicUser = {
  id: string;
  email: string;
  role: 'user' | 'admin';
  isDisabled: boolean;
  plan: 'free' | 'pro' | 'business';
  subscriptionStatus: 'active' | 'past_due' | 'canceled';
};

type ApiErrorBody = {
  error?: string;
};

const AUTH_PATHS_WITHOUT_REFRESH = new Set([
  '/auth/login',
  '/auth/signup',
  '/auth/refresh',
  '/auth/forgot-password',
  '/auth/reset-password',
  '/auth/logout',
]);

let refreshInFlight: Promise<boolean> | null = null;

/**
 * Rotates the refresh cookie once for concurrent 401s.
 *
 * @returns Whether a new access cookie was issued.
 */
const refreshAccessToken = (): Promise<boolean> => {
  if (!refreshInFlight) {
    refreshInFlight = fetch(`${apiBaseUrl}/auth/refresh`, {
      method: 'POST',
      credentials: 'include',
    })
      .then((response) => response.ok)
      .catch(() => false)
      .finally(() => {
        refreshInFlight = null;
      });
  }

  return refreshInFlight;
};

/**
 * Calls the Express API with cookies included.
 * A 401 retries once after `/auth/refresh`.
 *
 * @param path - API path beginning with `/`.
 * @param init - Fetch options.
 * @param hasRetried - Whether this call already followed a refresh.
 * @returns Parsed JSON body.
 */
export const apiFetch = async <T>(
  path: string,
  init: RequestInit = {},
  hasRetried = false,
): Promise<T> => {
  const response = await fetch(`${apiBaseUrl}${path}`, {
    ...init,
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      ...(init.headers ?? {}),
    },
  });

  if (
    response.status === 401 &&
    !hasRetried &&
    !AUTH_PATHS_WITHOUT_REFRESH.has(path)
  ) {
    const refreshed = await refreshAccessToken();
    if (refreshed) {
      return apiFetch<T>(path, init, true);
    }
  }

  if (response.status === 204) {
    return undefined as T;
  }

  const body = (await response.json()) as T & ApiErrorBody;

  if (!response.ok) {
    throw new Error(body.error ?? `Request failed with status ${response.status}`);
  }

  return body;
};

/**
 * Loads the current session user, or null when logged out.
 */
export const fetchCurrentUser = async (): Promise<PublicUser | null> => {
  try {
    const data = await apiFetch<{ user: PublicUser }>('/auth/me');
    return data.user;
  } catch {
    return null;
  }
};
