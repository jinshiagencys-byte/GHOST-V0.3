import { describe, expect, it } from "vitest";

import { readConfig } from "./config.js";

const base = {
  WHATSAPP_WEB_TOKEN: "test-token",
  WHATSAPP_WEB_AUTH_DIR: "/tmp/wa-auth",
};

describe("sidecar config", () => {
  it("requires the internal token", () => {
    expect(() =>
      readConfig({ WHATSAPP_WEB_AUTH_DIR: "/tmp/wa-auth" }),
    ).toThrow("WHATSAPP_WEB_TOKEN is required");
  });

  it("requires the auth directory", () => {
    expect(() => readConfig({ WHATSAPP_WEB_TOKEN: "test-token" })).toThrow(
      "WHATSAPP_WEB_AUTH_DIR is required",
    );
  });

  it("applies defaults", () => {
    expect(readConfig(base)).toEqual({
      token: "test-token",
      authDir: "/tmp/wa-auth",
      host: "127.0.0.1",
      port: 8788,
      linkTtlMs: 60_000,
      qrTimeoutMs: 15_000,
    });
  });

  it("reads configured values", () => {
    expect(
      readConfig({
        ...base,
        WHATSAPP_WEB_HOST: "0.0.0.0",
        WHATSAPP_WEB_PORT: "9000",
        WHATSAPP_WEB_LINK_TTL_MS: "120000",
        WHATSAPP_WEB_QR_TIMEOUT_MS: "30000",
      }),
    ).toMatchObject({
      host: "0.0.0.0",
      port: 9000,
      linkTtlMs: 120_000,
      qrTimeoutMs: 30_000,
    });
  });

  it("rejects invalid numbers", () => {
    expect(() => readConfig({ ...base, WHATSAPP_WEB_PORT: "0" })).toThrow(
      "WHATSAPP_WEB_PORT must be a positive integer",
    );
    expect(() =>
      readConfig({ ...base, WHATSAPP_WEB_LINK_TTL_MS: "soon" }),
    ).toThrow("WHATSAPP_WEB_LINK_TTL_MS must be a positive integer");
  });
});
