import { access } from "node:fs/promises";
import { createServer } from "node:http";
import type { IncomingMessage } from "node:http";
import { join } from "node:path";

import { createSidecarApp } from "./app.js";
import { readConfig } from "./config.js";
import { createBaileysSession } from "./session.js";

async function toRequest(
  req: IncomingMessage,
  host: string,
  port: number,
): Promise<Request> {
  const method = req.method ?? "GET";
  const url = new URL(
    req.url ?? "/",
    `http://${req.headers.host ?? `${host}:${port}`}`,
  );

  const headers = new Headers();
  for (const [key, value] of Object.entries(req.headers)) {
    if (Array.isArray(value)) {
      for (const item of value) headers.append(key, item);
    } else if (value !== undefined) {
      headers.set(key, value);
    }
  }

  const hasBody = method !== "GET" && method !== "HEAD";
  let body: Uint8Array | undefined;
  if (hasBody) {
    const chunks: Uint8Array[] = [];
    for await (const chunk of req) {
      chunks.push(typeof chunk === "string" ? Buffer.from(chunk) : chunk);
    }
    if (chunks.length) body = Buffer.concat(chunks);
  }

  return new Request(url, {
    method,
    headers,
    body: body as unknown as BodyInit,
    duplex: hasBody ? "half" : undefined,
  } as RequestInit & { duplex?: "half" });
}

async function main() {
  const config = readConfig();

  const app = createSidecarApp({
    token: config.token,
    linkTtlMs: config.linkTtlMs,
    qrTimeoutMs: config.qrTimeoutMs,
    hasSavedCredentials: async () => {
      try {
        await access(join(config.authDir, "creds.json"));
        return true;
      } catch {
        return false;
      }
    },
    createSession: (callbacks) =>
      createBaileysSession({ authDir: config.authDir, callbacks }),
  });

  const server = createServer((req, res) => {
    void (async () => {
      try {
        const request = await toRequest(req, config.host, config.port);
        const response = await app.handle(request);
        res.statusCode = response.status;
        response.headers.forEach((value, key) => res.setHeader(key, value));
        res.end(await response.text());
      } catch (error) {
        console.error("[whatsapp-web:sidecar] request failed", error);
        if (!res.headersSent) res.statusCode = 500;
        res.end(JSON.stringify({ error: "internal_error" }));
      }
    })();
  });

  server.listen(config.port, config.host, () => {
    console.log(
      `[whatsapp-web:sidecar] listening on http://${config.host}:${config.port}`,
    );
    void app.boot();
  });

  let shuttingDown = false;
  const shutdown = async (signal: string) => {
    if (shuttingDown) return;
    shuttingDown = true;
    console.log(`[whatsapp-web:sidecar] received ${signal}, shutting down`);
    server.close();
    await app.shutdown();
    process.exit(0);
  };
  process.on("SIGINT", () => void shutdown("SIGINT"));
  process.on("SIGTERM", () => void shutdown("SIGTERM"));
}

try {
  await main();
} catch (error) {
  console.error(
    `[whatsapp-web:sidecar] ${error instanceof Error ? error.message : String(error)}`,
  );
  process.exit(1);
}
