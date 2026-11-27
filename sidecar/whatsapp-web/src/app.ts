import { randomUUID } from "node:crypto";

export type SessionStatus = "connecting" | "connected" | "offline" | "error";

export interface SessionSnapshot {
  status: SessionStatus;
  accountJid: string | null;
  lastError: string | null;
}

export interface SessionCallbacks {
  onQr(qr: string): void;
  onReady(account: { accountJid: string; name?: string }): void;
  onDisconnect(info: { loggedOut: boolean; error?: Error }): void;
}

export interface SidecarSession {
  start(): void | Promise<void>;
  close(): Promise<void>;
  logout(): Promise<void>;
  snapshot(): SessionSnapshot;
}

export type CreateSession = (callbacks: SessionCallbacks) => SidecarSession;

export interface SidecarAppOptions {
  token: string;
  createSession: CreateSession;
  linkTtlMs?: number;
  qrTimeoutMs?: number;
  hasSavedCredentials?: () => Promise<boolean>;
}

type LinkStatus =
  | "pending"
  | "connected"
  | "cancelled"
  | "expired"
  | "error";

interface LinkAttempt {
  id: string;
  status: LinkStatus;
  qr: string | null;
  accountJid: string | null;
  error: string | null;
  expiresAt: number;
  session: SidecarSession;
  timer?: ReturnType<typeof setTimeout>;
  resolveLink?: (result: { qr: string } | { accountJid: string }) => void;
  rejectLink?: (error: Error) => void;
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });
}

function messageOf(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

export function createSidecarApp(options: SidecarAppOptions) {
  const { token } = options;
  const linkTtlMs = options.linkTtlMs ?? 60_000;
  const qrTimeoutMs = options.qrTimeoutMs ?? 15_000;

  let attempt: LinkAttempt | null = null;
  let bootSession: SidecarSession | null = null;
  let runtimeStatus: SessionStatus = "offline";
  let runtimeAccountJid: string | null = null;
  let runtimeError: string | null = null;

  function snapshot(): SessionSnapshot {
    return {
      status: runtimeStatus,
      accountJid: runtimeAccountJid,
      lastError: runtimeError,
    };
  }

  function closeAttempt(
    current: LinkAttempt,
    status: LinkStatus,
    error?: string,
  ) {
    if (current.status !== "pending") return;
    current.status = status;
    if (error) current.error = error;
    if (current.timer) {
      clearTimeout(current.timer);
      current.timer = undefined;
    }
    current.rejectLink?.(new Error(status));
    current.resolveLink = undefined;
    current.rejectLink = undefined;
    void current.session.close().catch(() => undefined);
    if (runtimeStatus !== "connected") {
      runtimeStatus = "offline";
      runtimeAccountJid = null;
    }
  }

  async function startLink(): Promise<Response> {
    if (runtimeStatus === "connected" || bootSession) {
      return json({ error: "already_linked" }, 409);
    }
    if (attempt?.status === "pending") {
      closeAttempt(attempt, "cancelled");
    }

    let current: LinkAttempt;
    const session = options.createSession({
      onQr(qr) {
        if (attempt !== current || current.status !== "pending") return;
        current.qr = qr;
        runtimeStatus = "connecting";
        current.resolveLink?.({ qr });
        current.resolveLink = undefined;
        current.rejectLink = undefined;
      },
      onReady(account) {
        if (attempt !== current) return;
        if (
          current.status === "cancelled" ||
          current.status === "expired" ||
          current.status === "error"
        ) {
          return;
        }
        runtimeStatus = "connected";
        runtimeAccountJid = account.accountJid;
        runtimeError = null;
        if (current.status !== "pending") return;
        current.status = "connected";
        current.accountJid = account.accountJid;
        if (current.timer) {
          clearTimeout(current.timer);
          current.timer = undefined;
        }
        current.resolveLink?.({ accountJid: account.accountJid });
        current.resolveLink = undefined;
        current.rejectLink = undefined;
      },
      onDisconnect(info) {
        if (attempt !== current) return;
        runtimeError =
          info.error?.message ??
          (info.loggedOut ? "linked device was removed" : null);
        if (info.loggedOut) {
          runtimeStatus = "error";
          runtimeAccountJid = null;
          if (current.status === "pending") {
            current.status = "error";
            current.error = runtimeError;
            current.rejectLink?.(new Error(runtimeError ?? "logged out"));
            current.resolveLink = undefined;
            current.rejectLink = undefined;
          }
        } else {
          runtimeStatus = "offline";
        }
      },
    });

    current = {
      id: randomUUID(),
      status: "pending",
      qr: null,
      accountJid: null,
      error: null,
      expiresAt: Date.now() + linkTtlMs,
      session,
    };
    attempt = current;

    const linked = new Promise<
      { qr: string } | { accountJid: string }
    >((resolve, reject) => {
      current.resolveLink = resolve;
      current.rejectLink = reject;
    });

    current.timer = setTimeout(() => {
      if (attempt === current && current.status === "pending") {
        closeAttempt(current, "expired", "link attempt expired");
      }
    }, linkTtlMs);
    current.timer.unref?.();

    const qrTimer = setTimeout(() => {
      current.rejectLink?.(new Error("qr_timeout"));
    }, qrTimeoutMs);
    qrTimer.unref?.();

    let result: { qr: string } | { accountJid: string };
    try {
      await session.start();
      result = await linked;
    } catch (error) {
      clearTimeout(qrTimer);
      if (current.status === "cancelled") {
        return json({ error: "cancelled" }, 409);
      }
      if (current.status === "expired") {
        return json({ error: "expired" }, 410);
      }
      const message = messageOf(error);
      if (current.status === "pending") {
        closeAttempt(current, "error", message);
      }
      return json({ error: "link_failed", message }, 502);
    }
    clearTimeout(qrTimer);

    if ("qr" in result) {
      return json(
        {
          attemptId: current.id,
          status: "pending",
          qr: result.qr,
          expiresAt: current.expiresAt,
        },
        201,
      );
    }
    return json({
      attemptId: current.id,
      status: "connected",
      accountJid: result.accountJid,
      expiresAt: current.expiresAt,
    });
  }

  function getLink(id: string): Response {
    if (!attempt || attempt.id !== id) {
      return json({ error: "not_found" }, 404);
    }
    if (attempt.status === "pending" && Date.now() >= attempt.expiresAt) {
      closeAttempt(attempt, "expired", "link attempt expired");
    }
    return json({
      attemptId: attempt.id,
      status: attempt.status,
      qr: attempt.status === "pending" ? attempt.qr : null,
      accountJid: attempt.accountJid,
      error: attempt.error,
      expiresAt: attempt.expiresAt,
    });
  }

  function cancelLink(id: string): Response {
    if (!attempt || attempt.id !== id) {
      return json({ error: "not_found" }, 404);
    }
    if (attempt.status === "pending") {
      closeAttempt(attempt, "cancelled");
    }
    return json({ attemptId: id, status: attempt.status });
  }

  function getStatus(): Response {
    return json(snapshot());
  }

  async function boot() {
    if (bootSession) return;
    if (!options.hasSavedCredentials) return;
    if (!(await options.hasSavedCredentials())) return;

    const session = options.createSession({
      onQr() {},
      onReady(account) {
        runtimeStatus = "connected";
        runtimeAccountJid = account.accountJid;
        runtimeError = null;
      },
      onDisconnect(info) {
        runtimeError =
          info.error?.message ??
          (info.loggedOut ? "linked device was removed" : null);
        if (info.loggedOut) {
          runtimeStatus = "error";
          runtimeAccountJid = null;
          bootSession = null;
        } else {
          runtimeStatus = "offline";
        }
      },
    });
    bootSession = session;
    runtimeStatus = "connecting";
    try {
      await session.start();
    } catch (error) {
      runtimeStatus = "error";
      runtimeError = messageOf(error);
      bootSession = null;
    }
  }

  async function logoutAccount(): Promise<Response> {
    const session = bootSession ?? attempt?.session ?? null;
    if (attempt?.status === "pending") {
      closeAttempt(attempt, "cancelled");
    }
    attempt = null;
    bootSession = null;
    await session?.logout().catch(() => undefined);
    runtimeStatus = "offline";
    runtimeAccountJid = null;
    runtimeError = null;
    return json({ ok: true });
  }

  async function shutdown() {
    if (attempt?.status === "pending") {
      closeAttempt(attempt, "cancelled");
    }
    await bootSession?.close().catch(() => undefined);
    bootSession = null;
  }

  return {
    boot,
    shutdown,
    async handle(request: Request): Promise<Response> {
      if (request.headers.get("authorization") !== `Bearer ${token}`) {
        return json({ error: "unauthorized" }, 401);
      }

      const url = new URL(request.url);

      if (request.method === "GET" && url.pathname === "/health") {
        return json({ ok: true });
      }
      if (request.method === "GET" && url.pathname === "/status") {
        return getStatus();
      }
      if (request.method === "POST" && url.pathname === "/link/start") {
        return startLink();
      }
      if (request.method === "POST" && url.pathname === "/account/logout") {
        return logoutAccount();
      }

      const cancelMatch = url.pathname.match(/^\/link\/([^/]+)\/cancel$/);
      if (request.method === "POST" && cancelMatch) {
        return cancelLink(cancelMatch[1]);
      }

      const linkMatch = url.pathname.match(/^\/link\/([^/]+)$/);
      if (request.method === "GET" && linkMatch) {
        return getLink(linkMatch[1]);
      }

      return json({ error: "not_found" }, 404);
    },
  };
}
