import { defineAction } from "@agent-native/core/action";
import { z } from "zod";

import { rememberLinkedAccount } from "../server/lib/whatsapp-web-accounts.js";
import { sidecarLinkSchema, whatsappWebAccountSchema } from "../server/lib/whatsapp-web-schemas.js";
import { getLink } from "../server/lib/whatsapp-web-sidecar.js";

export default defineAction({
  description:
    "Poll a WhatsApp Web link attempt, returning its QR code, status, and the saved account once connected.",
  agentTool: false,
  schema: z.object({
    attemptId: z
      .string()
      .min(1)
      .describe("The attempt id returned by start-whatsapp-web-link."),
  }),
  http: { method: "GET" },
  outputSchema: sidecarLinkSchema.extend({
    account: whatsappWebAccountSchema.nullable(),
  }),
  run: async ({ attemptId }) => {
    const link = await getLink(attemptId);
    if (link.status !== "connected" || !link.accountJid) {
      return { ...link, account: null };
    }
    const account = await rememberLinkedAccount(link.accountJid);
    return { ...link, account };
  },
});
