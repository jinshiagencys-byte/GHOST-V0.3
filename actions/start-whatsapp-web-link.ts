import { defineAction } from "@agent-native/core/action";
import { z } from "zod";

import { startLink } from "../server/lib/whatsapp-web-sidecar.js";

export default defineAction({
  description:
    "Start linking the unofficial WhatsApp account and return a QR code for the phone to scan.",
  agentTool: false,
  schema: z.object({}),
  outputSchema: z.object({
    attemptId: z.string(),
    status: z.enum(["pending", "connected"]),
    qr: z.string().optional(),
    accountJid: z.string().optional(),
    expiresAt: z.number(),
  }),
  run: async () => startLink(),
});
