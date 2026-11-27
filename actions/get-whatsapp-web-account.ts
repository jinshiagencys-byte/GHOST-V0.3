import { defineAction } from "@agent-native/core/action";
import { z } from "zod";

import { getLinkedAccount } from "../server/lib/whatsapp-web-accounts.js";
import {
  sidecarStatusSchema,
  whatsappWebAccountSchema,
} from "../server/lib/whatsapp-web-schemas.js";
import { getStatusSafe } from "../server/lib/whatsapp-web-sidecar.js";

export default defineAction({
  description:
    "Get the linked unofficial WhatsApp account and the sidecar connection status.",
  schema: z.object({}),
  http: { method: "GET" },
  readOnly: true,
  outputSchema: z.object({
    account: whatsappWebAccountSchema.nullable(),
    runtime: sidecarStatusSchema,
  }),
  run: async () => {
    const [account, runtime] = await Promise.all([
      getLinkedAccount(),
      getStatusSafe(),
    ]);
    return { account, runtime };
  },
});
