import { sql } from "drizzle-orm";
import { pgTable, text, uniqueIndex } from "drizzle-orm/pg-core";

export const whatsappWebAccounts = pgTable(
  "whatsapp_web_accounts",
  {
    id: text("id").primaryKey(),
    label: text("label").notNull().default("WhatsApp"),
    accountJid: text("account_jid").notNull(),
    status: text("status", { enum: ["linked", "disconnected"] })
      .notNull()
      .default("linked"),
    createdAt: text("created_at")
      .notNull()
      .default(sql`now()`),
    updatedAt: text("updated_at")
      .notNull()
      .default(sql`now()`),
    lastSeenAt: text("last_seen_at"),
  },
  (table) => [
    uniqueIndex("whatsapp_web_accounts_jid_idx").on(table.accountJid),
  ],
);
