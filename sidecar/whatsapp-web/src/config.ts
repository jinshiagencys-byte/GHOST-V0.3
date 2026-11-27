export interface SidecarConfig {
  token: string;
  authDir: string;
  host: string;
  port: number;
  linkTtlMs: number;
  qrTimeoutMs: number;
}

function positiveInteger(
  env: NodeJS.ProcessEnv,
  name: string,
  fallback: number,
): number {
  const raw = env[name]?.trim();
  if (!raw) return fallback;
  const value = Number(raw);
  if (!Number.isInteger(value) || value <= 0) {
    throw new Error(`${name} must be a positive integer`);
  }
  return value;
}

export function readConfig(
  env: NodeJS.ProcessEnv = process.env,
): SidecarConfig {
  const token = env.WHATSAPP_WEB_TOKEN?.trim();
  if (!token) throw new Error("WHATSAPP_WEB_TOKEN is required");
  const authDir = env.WHATSAPP_WEB_AUTH_DIR?.trim();
  if (!authDir) throw new Error("WHATSAPP_WEB_AUTH_DIR is required");

  return {
    token,
    authDir,
    host: env.WHATSAPP_WEB_HOST?.trim() || "127.0.0.1",
    port: positiveInteger(env, "WHATSAPP_WEB_PORT", 8788),
    linkTtlMs: positiveInteger(env, "WHATSAPP_WEB_LINK_TTL_MS", 60_000),
    qrTimeoutMs: positiveInteger(env, "WHATSAPP_WEB_QR_TIMEOUT_MS", 15_000),
  };
}
