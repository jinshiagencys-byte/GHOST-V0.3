import { randomUUID } from "node:crypto";

import { desc, eq } from "drizzle-orm";

import { getDb, schema } from "../db/index.js";

export type WhatsAppWebAccount =
  typeof schema.whatsappWebAccounts.$inferSelect;

export async function rememberLinkedAccount(
  accountJid: string,
): Promise<WhatsAppWebAccount> {
  const db = getDb();
  const now = new Date().toISOString();
  const id = randomUUID();

  await db
    .insert(schema.whatsappWebAccounts)
    .values({
      id,
      label: "WhatsApp",
      accountJid,
      status: "linked",
      createdAt: now,
      updatedAt: now,
      lastSeenAt: now,
    })
    .onConflictDoUpdate({
      target: schema.whatsappWebAccounts.accountJid,
      set: { status: "linked", updatedAt: now, lastSeenAt: now },
    });

  const rows = await db
    .select()
    .from(schema.whatsappWebAccounts)
    .where(eq(schema.whatsappWebAccounts.accountJid, accountJid))
    .limit(1);

  const account = rows[0];
  if (!account) throw new Error("Linked account was not saved.");
  return account;
}

export async function getLinkedAccount(): Promise<WhatsAppWebAccount | null> {
  const rows = await getDb()
    .select()
    .from(schema.whatsappWebAccounts)
    .orderBy(desc(schema.whatsappWebAccounts.createdAt))
    .limit(1);
  return rows[0] ?? null;
}

export async function forgetLinkedAccounts(): Promise<void> {
  await getDb().delete(schema.whatsappWebAccounts);
}
