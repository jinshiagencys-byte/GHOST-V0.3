import { describe, expect, it } from "vitest";

import { createSidecarApp } from "./app.js";
import type { CreateSession } from "./app.js";

const TOKEN = "test-token";

function request(path: string, init: RequestInit = {}) {
  return new Request(`http://sidecar${path}`, init);
}

function authorized(path: string, init: RequestInit = {}) {
  return request(path, {
    ...init,
    headers: { authorization: `Bearer ${TOKEN}`, ...init.headers },
  });
}

const unusedSession: CreateSession = () => {
  throw new Error("session must not be created");
};

describe("sidecar app", () => {
  it("rejects requests without the internal token", async () => {
    const app = createSidecarApp({ token: TOKEN, createSession: unusedSession });

    const response = await app.handle(request("/health"));

    expect(response.status).toBe(401);
  });

  it("answers health with the internal token", async () => {
    const app = createSidecarApp({ token: TOKEN, createSession: unusedSession });

    const response = await app.handle(authorized("/health"));

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({ ok: true });
  });

  it("starts a link attempt and returns the QR", async () => {
    const fake = fakeSessionFactory("qr-1");
    const app = createSidecarApp({
      token: TOKEN,
      createSession: fake.createSession,
      linkTtlMs: 1_000,
      qrTimeoutMs: 100,
    });

    const started = await app.handle(
      authorized("/link/start", { method: "POST" }),
    );

    expect(started.status).toBe(201);
    const body = (await started.json()) as {
      attemptId: string;
      qr: string;
      expiresAt: number;
    };
    expect(body.attemptId).toEqual(expect.any(String));
    expect(body.qr).toBe("qr-1");
    expect(body.expiresAt).toBeGreaterThan(Date.now());

    const polled = await app.handle(authorized(`/link/${body.attemptId}`));

    expect(polled.status).toBe(200);
    await expect(polled.json()).resolves.toMatchObject({
      status: "pending",
      qr: "qr-1",
    });
    expect(fake.calls.start).toBe(1);
  });

  it("reports the account as connected when the device links", async () => {
    const fake = fakeSessionFactory("qr-1");
    const app = createSidecarApp({
      token: TOKEN,
      createSession: fake.createSession,
      linkTtlMs: 1_000,
      qrTimeoutMs: 100,
    });
    const started = await app.handle(
      authorized("/link/start", { method: "POST" }),
    );
    const { attemptId } = (await started.json()) as { attemptId: string };

    fake.emitReady("123@s.whatsapp.net");

    const polled = await app.handle(authorized(`/link/${attemptId}`));
    await expect(polled.json()).resolves.toMatchObject({
      status: "connected",
      accountJid: "123@s.whatsapp.net",
      qr: null,
    });

    const status = await app.handle(authorized("/status"));
    await expect(status.json()).resolves.toEqual({
      status: "connected",
      accountJid: "123@s.whatsapp.net",
      lastError: null,
    });
  });

  it("cancels a pending link attempt and closes the session", async () => {
    const fake = fakeSessionFactory("qr-1");
    const app = createSidecarApp({
      token: TOKEN,
      createSession: fake.createSession,
      linkTtlMs: 1_000,
      qrTimeoutMs: 100,
    });
    const started = await app.handle(
      authorized("/link/start", { method: "POST" }),
    );
    const { attemptId } = (await started.json()) as { attemptId: string };

    const cancelled = await app.handle(
      authorized(`/link/${attemptId}/cancel`, { method: "POST" }),
    );

    await expect(cancelled.json()).resolves.toMatchObject({
      status: "cancelled",
    });
    expect(fake.calls.close).toBe(1);
    const polled = await app.handle(authorized(`/link/${attemptId}`));
    await expect(polled.json()).resolves.toMatchObject({
      status: "cancelled",
      qr: null,
    });
  });

  it("expires a link attempt and closes the session", async () => {
    const fake = fakeSessionFactory("qr-1");
    const app = createSidecarApp({
      token: TOKEN,
      createSession: fake.createSession,
      linkTtlMs: 10,
      qrTimeoutMs: 100,
    });
    const started = await app.handle(
      authorized("/link/start", { method: "POST" }),
    );
    const { attemptId } = (await started.json()) as { attemptId: string };

    await new Promise((resolve) => setTimeout(resolve, 25));

    const polled = await app.handle(authorized(`/link/${attemptId}`));
    await expect(polled.json()).resolves.toMatchObject({
      status: "expired",
    });
    expect(fake.calls.close).toBe(1);
  });

  it("stays idle on boot when no credentials are saved", async () => {
    const fake = fakeSessionFactory();
    const app = createSidecarApp({
      token: TOKEN,
      createSession: fake.createSession,
      hasSavedCredentials: async () => false,
    });

    await app.boot();

    expect(fake.calls.start).toBe(0);
    const status = await app.handle(authorized("/status"));
    await expect(status.json()).resolves.toEqual({
      status: "offline",
      accountJid: null,
      lastError: null,
    });
  });

  it("restores a saved session on boot", async () => {
    const fake = fakeSessionFactory();
    const app = createSidecarApp({
      token: TOKEN,
      createSession: fake.createSession,
      hasSavedCredentials: async () => true,
    });

    await app.boot();

    expect(fake.calls.start).toBe(1);
    fake.emitReady("1234567890@s.whatsapp.net");
    const status = await app.handle(authorized("/status"));
    await expect(status.json()).resolves.toEqual({
      status: "connected",
      accountJid: "1234567890@s.whatsapp.net",
      lastError: null,
    });
  });

  it("logs out the linked account and clears its attempt", async () => {
    const fake = fakeSessionFactory("qr-1");
    const app = createSidecarApp({
      token: TOKEN,
      createSession: fake.createSession,
      linkTtlMs: 1_000,
      qrTimeoutMs: 100,
    });
    const started = await app.handle(
      authorized("/link/start", { method: "POST" }),
    );
    const { attemptId } = (await started.json()) as { attemptId: string };
    fake.emitReady("1234567890@s.whatsapp.net");

    const loggedOut = await app.handle(
      authorized("/account/logout", { method: "POST" }),
    );

    await expect(loggedOut.json()).resolves.toEqual({ ok: true });
    expect(fake.calls.logout).toBe(1);
    const status = await app.handle(authorized("/status"));
    await expect(status.json()).resolves.toEqual({
      status: "offline",
      accountJid: null,
      lastError: null,
    });
    const polled = await app.handle(authorized(`/link/${attemptId}`));
    expect(polled.status).toBe(404);
  });
});

function fakeSessionFactory(qrOnStart?: string) {
  const calls = { start: 0, close: 0, logout: 0 };
  let callbacks: import("./app.js").SessionCallbacks | undefined;

  const createSession: import("./app.js").CreateSession = (next) => {
    callbacks = next;
    return {
      start() {
        calls.start += 1;
        if (qrOnStart) next.onQr(qrOnStart);
      },
      async close() {
        calls.close += 1;
      },
      async logout() {
        calls.logout += 1;
      },
      snapshot() {
        return { status: "connecting", accountJid: null, lastError: null };
      },
    };
  };

  return {
    calls,
    createSession,
    emitQr(qr: string) {
      callbacks?.onQr(qr);
    },
    emitReady(accountJid: string) {
      callbacks?.onReady({ accountJid });
    },
  };
}
