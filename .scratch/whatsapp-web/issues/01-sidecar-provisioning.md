# Sidecar: QR provisioning and persistent linked session

**Parent:** docs/specs/whatsapp-web.md

## What to build

A standalone, long-running Node service (the Sidecar) that owns one Baileys socket and the linked-device credentials.

- HTTP API protected by a shared internal token: start a link attempt, poll an attempt, cancel an attempt, read connection status, health check.
- A link attempt returns a QR payload and an expiry. Only one attempt is active; starting a new one supersedes the old.
- Credentials persist in a protected directory (0700 dir, 0600 files) on a persistent volume and reload on boot.
- Reconnect with bounded backoff after disconnects; status moves through connecting, connected, offline, error.
- Configuration from environment; refuse to start without the internal token and auth directory; structured logs.
- No GHOST coupling yet: runnable and testable on its own.

## Acceptance criteria

- Starting an attempt returns an id and a QR; scanning with a phone moves polling to connected.
- Cancel and expiry invalidate the attempt and return a typed error on later polls.
- Restarting the service reuses the saved session without a new QR.
- Missing or wrong token returns 401 on every endpoint.
- Fake-socket tests cover start, cancel, expiry, and status transitions.
- A manual checklist documents the real QR link and restart check.

## Blocked by

None.

## Demo

Run the service, scan the QR from a phone, restart the process, and show the status still connected. Cancel a fresh attempt and show it becomes unusable.
