import { defineAction } from "@agent-native/core/action";
import { z } from "zod";

import { cancelLink } from "../server/lib/whatsapp-web-sidecar.js";

export default defineAction({
  description:
    "Cancel a pending WhatsApp Web link attempt and invalidate its QR code.",
  agentTool: false,
  schema: z.object({
    attemptId: z
      .string()
      .min(1)
      .describe("The attempt id returned by start-whatsapp-web-link."),
  }),
  outputSchema: z.object({
    attemptId: z.string(),
    status: z.string(),
  }),
  run: async ({ attemptId }) => cancelLink(attemptId),
});
