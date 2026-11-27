import { fail } from "@agent-native/core/action";

const REQUEST_TIMEOUT_MS = 20_000;

export type SidecarStatusValue =
  | "connecting"
  | "connected"
  | "offline"
  | "error";

export interface SidecarStatus {
  status: SidecarStatusValue;
  accountJid: string | null;
  lastError: string | null;
}

export interface SidecarLinkStart {
  attemptId: string;
  status: "pending" | "connected";
  qr?: string;
  accountJid?: string;
  expiresAt: number;
}

export interface SidecarLink {
  attemptId: string;
  status: "pending" | "connected" | "cancelled" | "expired" | "error";
  qr: string | null;
  accountJid: string | null;
  error: string | null;
  expiresAt: number;
}

function sidecarConfig(): { baseUrl: string; token: string } {
  const baseUrl = process.env.WHATSAPP_WEB_SIDECAR_URL?.trim(); // guard:allow-env-credential — deploy-level sidecar URL, not a per-user credential
  const token = process.env.WHATSAPP_WEB_INTERNAL_TOKEN?.trim(); // guard:allow-env-credential — deploy-level shared secret, not a per-user credential
  if (!baseUrl) {
    fail("Set WHATSAPP_WEB_SIDECAR_URL to reach the WhatsApp Web sidecar.", {
      errorCode: "sidecar_not_configured",
      statusCode: 503,
    });
  }
  if (!token) {
    fail(
      "Set WHATSAPP_WEB_INTERNAL_TOKEN to authenticate with the WhatsApp Web sidecar.",
      { errorCode: "sidecar_not_configured", statusCode: 503 },
    );
  }
  return { baseUrl: baseUrl.replace(/\/+$/, ""), token };
}

async function sidecarRequest<T>(
  path: string,
  init: RequestInit = {},
): Promise<T> {
  const { baseUrl, token } = sidecarConfig();

  let response: Response;
  try {
    response = await fetch(`${baseUrl}${path}`, {
      ...init,
      headers: {
        authorization: `Bearer ${token}`,
        ...init.headers,
      },
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });
  } catch {
    fail("WhatsApp Web sidecar is unreachable.", {
      errorCode: "sidecar_unreachable",
      statusCode: 502,
    });
  }

  const body = (await response.json().catch(() => null)) as
    | Record<string, unknown>
    | null;

  if (response.status === 401) {
    fail("The WhatsApp Web sidecar rejected the internal token.", {
      errorCode: "sidecar_unauthorized",
      statusCode: 502,
    });
  }
  if (!response.ok) {
    const message =
      typeof body?.message === "string"
        ? body.message
        : typeof body?.error === "string"
          ? body.error
          : "The WhatsApp Web sidecar request failed.";
    fail(message, {
      errorCode:
        typeof body?.error === "string" ? body.error : "sidecar_request_failed",
      statusCode: response.status >= 500 ? 502 : response.status,
    });
  }

  return body as T;
}

export function startLink(): Promise<SidecarLinkStart> {
  return sidecarRequest("/link/start", { method: "POST" });
}

export function getLink(attemptId: string): Promise<SidecarLink> {
  return sidecarRequest(`/link/${encodeURIComponent(attemptId)}`);
}

export function cancelLink(
  attemptId: string,
): Promise<{ attemptId: string; status: string }> {
  return sidecarRequest(`/link/${encodeURIComponent(attemptId)}/cancel`, {
    method: "POST",
  });
}

export function getStatus(): Promise<SidecarStatus> {
  return sidecarRequest("/status");
}

export async function getStatusSafe(): Promise<SidecarStatus> {
  try {
    return await getStatus();
  } catch (error) {
    return {
      status: "offline",
      accountJid: null,
      lastError:
        error instanceof Error ? error.message : "sidecar_unreachable",
    };
  }
}

export function logoutAccount(): Promise<{ ok: true }> {
  return sidecarRequest("/account/logout", { method: "POST" });
}
