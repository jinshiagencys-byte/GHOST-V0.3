import { z } from "zod";

export const whatsappWebAccountSchema = z.object({
  id: z.string(),
  label: z.string(),
  accountJid: z.string(),
  status: z.enum(["linked", "disconnected"]),
  createdAt: z.string(),
  updatedAt: z.string(),
  lastSeenAt: z.string().nullable(),
});

export const sidecarStatusSchema = z.object({
  status: z.enum(["connecting", "connected", "offline", "error"]),
  accountJid: z.string().nullable(),
  lastError: z.string().nullable(),
});

export const sidecarLinkSchema = z.object({
  attemptId: z.string(),
  status: z.enum([
    "pending",
    "connected",
    "cancelled",
    "expired",
    "error",
  ]),
  qr: z.string().nullable(),
  accountJid: z.string().nullable(),
  error: z.string().nullable(),
  expiresAt: z.number(),
});
