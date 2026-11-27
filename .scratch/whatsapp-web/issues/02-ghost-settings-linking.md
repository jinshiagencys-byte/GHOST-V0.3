# GHOST settings page and actions to link the account

**Parent:** docs/specs/whatsapp-web.md

## What to build

A dedicated settings surface for the WhatsApp Web Channel, plus the server actions it calls.

- A custom settings route for the channel, reachable from the app manifest and navigation.
- Server actions: start link, poll status, cancel, disconnect.
- Persist account metadata in SQL (one account in practice, schema allows many): id, label, linked-device JID, status, timestamps.
- Proxy the Sidecar with the internal token. Never return credentials to the browser; redact logs.
- UI states: no account, linking (QR plus countdown), connected, error, offline; cancel and retry.
- Disconnect removes the account row and asks the Sidecar to log out. Full credential cleanup lands in ticket 08.

## Acceptance criteria

- Linking from the GHOST UI ends with a connected account visible after a page reload.
- Cancel stops an in-flight attempt; retry starts a fresh QR.
- The client payload and logs never contain credentials or auth keys.
- Actions enforce the app's existing authentication rules.
- Existing Cloud API settings remain untouched.

## Blocked by

- 01-sidecar-provisioning

## Demo

Link a phone from GHOST settings, reload the page, and show the connected account and status.
