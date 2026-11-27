import { defineAction } from "@agent-native/core/action";
import { z } from "zod";

import { forgetLinkedAccounts } from "../server/lib/whatsapp-web-accounts.js";
import { logoutAccount } from "../server/lib/whatsapp-web-sidecar.js";

export default defineAction({
  description:
    "Log out the linked unofficial WhatsApp device and remove its saved account.",
  agentTool: false,
  schema: z.object({}),
  outputSchema: z.object({ ok: z.literal(true) }),
  run: async () => {
    await logoutAccount();
    await forgetLinkedAccounts();
    return { ok: true as const };
  },
});
