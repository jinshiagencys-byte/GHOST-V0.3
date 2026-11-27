# WhatsApp Web adapter: direct-message text replies end to end

**Parent:** docs/specs/whatsapp-web.md

## What to build

The thinnest complete conversation path for the unofficial channel.

- Register platform `whatsapp-web` through the integrations plugin's adapter overrides; leave the built-in `whatsapp` adapter untouched.
- A webhook route that verifies the internal token and rejects everything else.
- Inbound normalization for direct messages, the self-chat, from-me echoes, and unsupported payloads; deduplicate by platform message id.
- Map every authorized sender to the single GHOST owner; route direct messages to a DM thread.
- Run the agent through the existing pipeline and send the final text through a new Sidecar control endpoint for sending.
- Remember outbound message ids and suppress echoes, with a bounded persisted set.
- Wire status reporting and return a typed error when the Sidecar is unreachable.

## Acceptance criteria

- A direct message to the linked account receives the agent's answer.
- The self-chat works.
- A duplicated webhook delivery produces one agent run.
- The agent's own outgoing messages do not trigger a reply.
- A request without the internal token is rejected.
- The Cloud API channel still works with both adapters registered.
- Adapter-seam tests use a fake Sidecar client and a fake agent run.

## Blocked by

- 01-sidecar-provisioning
- 02-ghost-settings-linking

## Demo

Send a direct message from a phone, receive the agent's answer, resend the same webhook, and show only one run.
