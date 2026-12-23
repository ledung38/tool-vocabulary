import { env } from "@/config/env";
import { ROUTES } from "@/lib/constants";
import { tokenStore } from "@/services/auth/token-store";
import {
  CustomAxiosInstance,
  type RefreshTokenResult,
} from "@/services/http/client-api";
import useBoundStore from "@/stores";

async function refreshAccessToken(): Promise<RefreshTokenResult> {
  const response = await fetch("/api/auth/refresh", {
    method: "POST",
    credentials: "same-origin",
    headers: {
      Accept: "application/json",
    },
  });

  if (!response.ok) {
    tokenStore.clearAccessToken();
    return null;
  }

  const data = (await response.json().catch(() => ({}))) as {
    accessToken?: string | null;
  };

  if (data.accessToken) {
    tokenStore.setAccessToken(data.accessToken);
    return data.accessToken;
  }

  // Cookie-only auth mode: session cookie was refreshed by the server
  return true;
}

function handleUnauthorized(): void {
  tokenStore.clearAccessToken();
  useBoundStore.getState().resetUserSlice();

  if (
    typeof window !== "undefined" &&
    window.location.pathname !== ROUTES.LOGIN
  ) {
    window.location.assign(ROUTES.LOGIN);
  }
}

/**
 * Shared client-side HTTP instance wired with:
 * - In-memory Bearer token injection (`tokenStore`)
 * - Single-flight HttpOnly cookie refresh via `/api/auth/refresh`
 * - Automatic session cleanup & redirect on unrecoverable 401
 */
export const apiClient = new CustomAxiosInstance({
  baseURL: env.NEXT_PUBLIC_BASE_URL,
  withCredentials: true,
  getAccessToken: () => tokenStore.getAccessToken(),
  refreshAccessToken,
  onUnauthorized: handleUnauthorized,
});
