import { runMigrations } from "@agent-native/core/db";

export default runMigrations(
  [
    {
      version: 1,
      name: "whatsapp-web-accounts",
      sql: `CREATE TABLE IF NOT EXISTS whatsapp_web_accounts (
  id TEXT PRIMARY KEY,
  label TEXT NOT NULL DEFAULT 'WhatsApp',
  account_jid TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'linked' CHECK (status IN ('linked', 'disconnected')),
  created_at TEXT NOT NULL DEFAULT (now()),
  updated_at TEXT NOT NULL DEFAULT (now()),
  last_seen_at TEXT
);
CREATE UNIQUE INDEX IF NOT EXISTS whatsapp_web_accounts_jid_idx ON whatsapp_web_accounts (account_jid);`,
    },
  ],
  { table: "whatsapp_web_app_migrations" },
);
