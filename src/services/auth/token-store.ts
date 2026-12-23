/**
 * In-memory access token store.
 * Keeps the access token out of localStorage/sessionStorage to mitigate XSS.
 * Pair with an HttpOnly refresh_token cookie via `/api/auth/refresh`.
 */
let accessToken: string | null = null;

export const tokenStore = {
  getAccessToken: (): string | null => accessToken,
  setAccessToken: (token: string | null): void => {
    accessToken = token;
  },
  clearAccessToken: (): void => {
    accessToken = null;
  },
};
