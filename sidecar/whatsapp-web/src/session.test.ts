import { mkdtemp } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { DisconnectReason } from "@whiskeysockets/baileys";
import { describe, expect, it, vi } from "vitest";

import type { SessionCallbacks } from "./app.js";
import { createBaileysSession } from "./session.js";

function fakeSocket() {
  const handlers = new Map<string, Set<(...args: unknown[]) => void>>();
  const socket = {
    user: undefined as { id?: string; name?: string } | undefined,
    ev: {
      on(event: string, handler: (...args: unknown[]) => void) {
        if (!handlers.has(event)) handlers.set(event, new Set());
        handlers.get(event)!.add(handler);
      },
    },
    end: vi.fn(async () => undefined),
    logout: vi.fn(async () => undefined),
  };
  return {
    socket,
    emit(event: string, ...args: unknown[]) {
      for (const handler of handlers.get(event) ?? []) handler(...args);
    },
  };
}

function makeCallbacks(): SessionCallbacks {
  return {
    onQr: vi.fn(),
    onReady: vi.fn(),
    onDisconnect: vi.fn(),
  };
}

async function makeSession(fake: ReturnType<typeof fakeSocket>) {
  const authDir = await mkdtemp(join(tmpdir(), "wa-sidecar-"));
  const state = {
    creds: { me: undefined as { id?: string; name?: string } | undefined },
    keys: { set: vi.fn(async () => undefined) },
  };
  const callbacks = makeCallbacks();
  const session = createBaileysSession({
    authDir,
    callbacks,
    makeSocket: () => fake.socket,
    loadAuthState: async () => ({
      state,
      saveCreds: vi.fn(async () => undefined),
    }),
  });
  return { session, callbacks, state, authDir };
}

describe("Baileys session", () => {
  it("emits QR codes from the socket", async () => {
    const fake = fakeSocket();
    const { session, callbacks } = await makeSession(fake);

    await session.start();
    fake.emit("connection.update", { qr: "qr-1" });

    expect(callbacks.onQr).toHaveBeenCalledWith("qr-1");
    expect(session.snapshot().status).toBe("connecting");
    await session.close();
  });

  it("announces the linked account once the connection opens", async () => {
    const fake = fakeSocket();
    const { session, callbacks, state } = await makeSession(fake);

    await session.start();
    state.creds.me = { id: "1234567890@s.whatsapp.net", name: "Phone" };
    fake.emit("connection.update", { connection: "open" });
    fake.emit("creds.update", {});

    await vi.waitFor(() => {
      expect(callbacks.onReady).toHaveBeenCalledWith({
        accountJid: "1234567890@s.whatsapp.net",
        name: "Phone",
      });
    });
    expect(session.snapshot()).toEqual({
      status: "connected",
      accountJid: "1234567890@s.whatsapp.net",
      lastError: null,
    });
    await session.close();
  });

  it("reports a logged-out device as an error", async () => {
    const fake = fakeSocket();
    const { session, callbacks } = await makeSession(fake);

    await session.start();
    fake.emit("connection.update", {
      connection: "close",
      lastDisconnect: {
        error: { output: { statusCode: DisconnectReason.loggedOut } },
      },
    });

    expect(callbacks.onDisconnect).toHaveBeenCalledWith(
      expect.objectContaining({ loggedOut: true }),
    );
    expect(session.snapshot().status).toBe("error");
    expect(session.snapshot().accountJid).toBeNull();
    await session.close();
  });
});
