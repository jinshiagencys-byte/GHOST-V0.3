# Disconnect, cleanup, and reliability hardening

**Parent:** docs/specs/whatsapp-web.md

## What to build

Make linking reversible and the channel durable.

- Disconnect removes credentials, account metadata, remembered message ids, and cached state, and logs the device out on the Sidecar.
- Reconnect after a process restart without duplicate replies.
- Keep the echo-suppression set bounded and persistent across restarts.
- Handle uncertain sends without blind retries.
- Clean up expired link attempts and orphaned auth state.
- Harden log redaction for tokens, JIDs, and message bodies.

## Acceptance criteria

- Disconnect leaves no credentials or state; relinking requires a new QR.
- A restart mid-conversation reconnects and does not double-reply.
- Echo suppression still works after a restart.
- Uncertain delivery is reported rather than retried blindly.
- Expired attempts and orphaned auth state are removed.
- The full test suite is green.

## Blocked by

- 02-ghost-settings-linking
- 03-adapter-dm-text
- 05-access-policy
- 06-groups

## Demo

Disconnect and relink; restart the Sidecar mid-conversation and show no duplicate replies.
