import { chmod, mkdir, readdir } from "node:fs/promises";

import makeWASocket, {
  Browsers,
  DisconnectReason,
  jidNormalizedUser,
  useMultiFileAuthState,
} from "@whiskeysockets/baileys";

import type {
  SessionCallbacks,
  SessionSnapshot,
  SessionStatus,
  SidecarSession,
} from "./app.js";

const SILENT_LOGGER = Object.freeze({
  level: "silent",
  trace() {},
  debug() {},
  info() {},
  warn() {},
  error() {},
  fatal() {},
  child() {
    return this;
  },
});

interface SocketLike {
  user?: { id?: string; name?: string } | null;
  ev: {
    on(event: string, handler: (update: any) => void): void;
  };
  end(error?: Error): Promise<void>;
  logout(reason?: string): Promise<void>;
}

type MakeSocket = (config: Record<string, unknown>) => SocketLike;
type LoadAuthState = (
  path: string,
) => Promise<{ state: any; saveCreds: () => Promise<void> }>;

export interface BaileysSessionOptions {
  authDir: string;
  callbacks: SessionCallbacks;
  logger?: Pick<Console, "error" | "warn" | "info">;
  makeSocket?: MakeSocket;
  loadAuthState?: LoadAuthState;
}

function toError(error: unknown): Error {
  return error instanceof Error ? error : new Error(String(error));
}

function messageOf(error: unknown): string {
  return toError(error).message;
}

function disconnectStatus(error: any): number | null {
  return (
    error?.output?.statusCode ??
    error?.data?.statusCode ??
    error?.statusCode ??
    null
  );
}

async function hardenAuthDirectory(path: string) {
  await mkdir(path, { recursive: true, mode: 0o700 });
  await chmod(path, 0o700);
  const entries = await readdir(path, { withFileTypes: true }).catch(() => []);
  await Promise.all(
    entries
      .filter((entry) => entry.isFile())
      .map((entry) =>
        chmod(`${path}/${entry.name}`, 0o600).catch(() => undefined),
      ),
  );
}

function normalizeIdentity(socket: SocketLike, creds: any) {
  const source = socket.user ?? creds?.me;
  const id = source?.id;
  const accountJid = id ? jidNormalizedUser(id) : "";
  if (!/^\d{5,32}@(s\.whatsapp\.net|lid)$/.test(accountJid)) {
    throw new Error("WhatsApp did not return a valid linked account");
  }
  return {
    accountJid,
    name:
      typeof source?.name === "string" && source.name.trim()
        ? source.name.trim().slice(0, 100)
        : "WhatsApp",
  };
}

export function createBaileysSession(
  options: BaileysSessionOptions,
): SidecarSession {
  const {
    authDir,
    callbacks,
    logger = console,
    makeSocket = makeWASocket as unknown as MakeSocket,
    loadAuthState = useMultiFileAuthState as unknown as LoadAuthState,
  } = options;

  let status: SessionStatus = "offline";
  let accountJid: string | null = null;
  let lastError: string | null = null;
  let closed = false;
  let started = false;
  let socket: SocketLike | null = null;
  let socketGeneration = 0;
  let saveQueue: Promise<void> = Promise.resolve();
  let restartTask: Promise<void> | null = null;
  let reconnectTimer: ReturnType<typeof setTimeout> | undefined;
  let reconnectDelay = 1_000;

  function snapshot(): SessionSnapshot {
    return { status, accountJid, lastError };
  }

  function startSocket(state: any, saveCreds: () => Promise<void>) {
    const generation = ++socketGeneration;
    let connectionOpen = false;
    let readyAnnounced = false;

    const nextSocket = makeSocket({
      auth: state,
      browser: Browsers.macOS("GHOST"),
      logger: SILENT_LOGGER,
      markOnlineOnConnect: false,
      syncFullHistory: false,
      shouldSyncHistoryMessage: () => false,
      getMessage: async () => undefined,
      generateHighQualityLinkPreview: false,
    });
    socket = nextSocket;

    const announceLinked = () => {
      if (!connectionOpen || !state.creds?.me || readyAnnounced) return;
      void saveQueue
        .then(() => {
          if (
            closed ||
            readyAnnounced ||
            generation !== socketGeneration ||
            !connectionOpen ||
            !state.creds?.me
          ) {
            return;
          }
          try {
            const account = normalizeIdentity(nextSocket, state.creds);
            readyAnnounced = true;
            status = "connected";
            accountJid = account.accountJid;
            lastError = null;
            reconnectDelay = 1_000;
            callbacks.onReady(account);
          } catch (error) {
            lastError = messageOf(error);
            status = "error";
            callbacks.onDisconnect({ loggedOut: false, error: toError(error) });
          }
        })
        .catch((error) => {
          lastError = messageOf(error);
          logger.error?.("[whatsapp-web:sidecar] failed to persist credentials");
        });
    };

    const scheduleReconnect = () => {
      if (closed || reconnectTimer || generation !== socketGeneration) return;
      const delay = reconnectDelay;
      reconnectDelay = Math.min(reconnectDelay * 2, 30_000);
      reconnectTimer = setTimeout(() => {
        reconnectTimer = undefined;
        if (closed || generation !== socketGeneration) return;
        restartTask ??= saveQueue
          .then(async () => {
            if (closed || generation !== socketGeneration) return;
            await nextSocket.end(undefined).catch(() => undefined);
            if (closed || generation !== socketGeneration) return;
            status = "connecting";
            startSocket(state, saveCreds);
          })
          .catch((error) => {
            lastError = messageOf(error);
          })
          .finally(() => {
            restartTask = null;
          });
      }, delay);
      reconnectTimer.unref?.();
    };

    nextSocket.ev.on("creds.update", () => {
      if (closed || generation !== socketGeneration) return;
      saveQueue = saveQueue.then(async () => {
        await saveCreds();
        await hardenAuthDirectory(authDir);
      });
      saveQueue.catch(() =>
        logger.error?.("[whatsapp-web:sidecar] failed to persist credentials"),
      );
      announceLinked();
    });

    nextSocket.ev.on("connection.update", (update: any) => {
      if (closed || generation !== socketGeneration) return;
      if (typeof update.qr === "string" && update.qr) {
        status = "connecting";
        callbacks.onQr(update.qr);
      }
      if (update.connection === "open") {
        connectionOpen = true;
        announceLinked();
      }
      if (update.connection === "close") {
        connectionOpen = false;
        const statusCode = disconnectStatus(update.lastDisconnect?.error);
        if (statusCode === DisconnectReason.restartRequired) {
          restartTask ??= saveQueue
            .then(async () => {
              if (closed || generation !== socketGeneration) return;
              await nextSocket.end(undefined).catch(() => undefined);
              if (closed || generation !== socketGeneration) return;
              startSocket(state, saveCreds);
            })
            .catch((error) => {
              lastError = messageOf(error);
            })
            .finally(() => {
              restartTask = null;
            });
          return;
        }
        const loggedOut = statusCode === DisconnectReason.loggedOut;
        const error = Object.assign(
          new Error(
            loggedOut
              ? "WhatsApp linked device was removed"
              : "WhatsApp Web connection closed",
          ),
          { code: loggedOut ? "logged-out" : "connection-closed" },
        );
        lastError = error.message;
        if (loggedOut) {
          status = "error";
          accountJid = null;
          callbacks.onDisconnect({ error, loggedOut });
          return;
        }
        status = "offline";
        callbacks.onDisconnect({ error, loggedOut });
        scheduleReconnect();
      }
    });
  }

  async function start() {
    if (started) return;
    started = true;
    await hardenAuthDirectory(authDir);
    const { state, saveCreds } = await loadAuthState(authDir);
    const originalKeySet = state.keys.set.bind(state.keys);
    state.keys.set = async (data: unknown) => {
      await originalKeySet(data);
      await hardenAuthDirectory(authDir);
    };
    status = "connecting";
    startSocket(state, saveCreds);
  }

  async function close() {
    if (closed) return;
    closed = true;
    socketGeneration += 1;
    if (reconnectTimer) {
      clearTimeout(reconnectTimer);
      reconnectTimer = undefined;
    }
    await restartTask?.catch(() => undefined);
    await saveQueue.catch(() => undefined);
    await socket?.end(undefined).catch(() => undefined);
    status = "offline";
  }

  async function logout() {
    if (closed) return;
    closed = true;
    socketGeneration += 1;
    if (reconnectTimer) {
      clearTimeout(reconnectTimer);
      reconnectTimer = undefined;
    }
    await restartTask?.catch(() => undefined);
    await saveQueue.catch(() => undefined);
    await socket?.logout("Removed from GHOST").catch(() => undefined);
    status = "offline";
    accountJid = null;
  }

  return { start, close, logout, snapshot };
}
