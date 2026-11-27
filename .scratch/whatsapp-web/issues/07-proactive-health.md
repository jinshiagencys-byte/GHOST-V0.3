# Proactive delivery and connection health

**Parent:** docs/specs/whatsapp-web.md

## What to build

Let the agent reach a conversation later, and make the channel's health visible.

- Proactive delivery to a prior DM or group conversation without a new inbound message.
- A status view in GHOST: connected, connecting, offline, error, last error, linked number.
- Explicit behavior when the Sidecar is down: typed error, no silent drop.
- Surface uncertain delivery instead of retrying blindly.

## Acceptance criteria

- A background or scheduled result is delivered to the conversation that asked for it.
- The status view reflects reality within one polling interval.
- A stopped Sidecar shows offline plus a typed error in GHOST.
- Delivery uncertainty is reported to the caller.
- Tests cover proactive routing and status mapping.

## Blocked by

- 03-adapter-dm-text

## Demo

Trigger a background task from a WhatsApp DM and receive its result in the same conversation; stop the Sidecar and show the offline state.
