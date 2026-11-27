# Add an unofficial WhatsApp channel as a sidecar beside the Cloud API channel

GHOST already supports WhatsApp through Meta's Cloud API (`whatsapp`). Users also want their personal WhatsApp account, linked by QR, in DMs and groups, with a streaming reply. We add a second, optional channel (`whatsapp-web`) backed by a Baileys-based **Sidecar**, leaving the Cloud API channel untouched. The connection is stateful and long-lived, so it cannot run in the serverless deployment that hosts the rest of GHOST; the sidecar must run on a persistent Node host.

## Considered Options

- **Embed Baileys in a server plugin** — simplest locally, but breaks on Netlify/serverless and pulls native dependencies into the Vite/Nitro bundle.
- **Port the whole dsh-im runtime** — duplicates the DSH bridge, command catalog, sessions, and approvals that GHOST's agent loop already provides.
- **Replace the Cloud API channel** — rejected: the two channels serve different users and must coexist.

## Consequences

- GHOST needs a second deployment target (persistent Node) for the sidecar.
- Two WhatsApp channels appear in messaging configuration; only the custom settings page lists the unofficial one.
- The sidecar and GHOST authenticate each other with a shared internal token; neither exposes WhatsApp credentials to the browser.
