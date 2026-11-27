# Spec: WhatsApp Web Channel

## Problem Statement

A GHOST user can already reach the agent through the official WhatsApp Cloud Channel, but that channel requires a Meta business account, a dedicated phone number, and a public webhook. It cannot connect a personal WhatsApp account, cannot join ordinary groups, and cannot show a reply that updates while the agent works. Users who live in personal WhatsApp are left out, and they cannot chat with the same GHOST agent from the phone they already use.

## Solution

Add an optional, unofficial WhatsApp channel named **WhatsApp Web Channel** (`whatsapp-web`) beside the existing **WhatsApp Cloud Channel** (`whatsapp`). The user links a personal account by scanning a QR code in GHOST settings. From then on, direct messages and addressed group messages reach the same GHOST agent, tools, memory, and SQL threads as the web chat. Replies stream by editing a single message, and the agent can react, type, and deliver the final answer. The existing Cloud API channel is unchanged and both channels can run at once.

## User Stories

1. As a GHOST user, I want to link my personal WhatsApp account by scanning a QR code, so that I can talk to GHOST from the phone I already use.
2. As a GHOST user, I want the linked account to stay connected across sidecar restarts, so that I do not rescan the QR code every time.
3. As a GHOST user, I want GHOST to reconnect automatically after a transient network failure, so that the channel recovers without my intervention.
4. As a GHOST user, I want a clear status for the channel (connecting, connected, offline, error), so that I know whether my messages will be answered.
5. As a GHOST user, I want to disconnect the linked account and delete its credentials, so that GHOST can no longer read or send WhatsApp messages.
6. As a GHOST user, I want to link only one account in the first version, so that the setup stays simple.
7. As a GHOST user, I want the data model and settings to support more than one account later, so that multi-account does not require a rewrite.
8. As a GHOST user, I want my own self-chat to work by default, so that I can test GHOST without exposing it to contacts.
9. As a GHOST user, I want to allow specific phone numbers, so that only chosen contacts reach the agent.
10. As a GHOST user, I want an open mode that answers any contact, so that I can use GHOST as a public assistant when I choose to.
11. As a GHOST user, I want a direct message to always reach the agent, so that private conversations are not missed.
12. As a GHOST user, I want a group message to reach the agent only when the Linked Device is mentioned or one of its messages is quoted, so that groups are not spammed.
13. As a GHOST user, I want unaddressed group messages to be ignored, so that the agent does not answer every group message.
14. As a GHOST user, I want all messages in a group to map to one Group Thread, so that the conversation keeps its context.
15. As a GHOST user, I want each sender in a group to be identified by name, so that the agent knows who said what.
16. As a GHOST user, I want a bounded slice of recent group messages attached as context, so that a short mention can be understood without quoting everything.
17. As a GHOST user, I want the agent's reply to update in place while it works, so that I see progress instead of waiting for a single final message.
18. As a GHOST user, I want a typing indicator and a processing reaction, so that I know the message was received.
19. As a GHOST user, I want long replies split into multiple messages without losing Markdown meaning, so that the answer stays readable.
20. As a GHOST user, I want common Markdown converted to WhatsApp formatting, so that bold, lists, code, and links render correctly.
21. As a GHOST user, I want a failed in-place edit to fall back to a complete final message, so that I still get the answer.
22. As a GHOST user, I want the agent to avoid replying to its own outgoing messages, so that a self-chat does not loop.
23. As a GHOST user, I want messages from the linked account in a group to be treated as my own words, not as a trigger, so that the agent does not answer me twice.
24. As a GHOST user, I want the channel to share the same agent, tools, memory, and threads as the web chat, so that context carries across surfaces.
25. As a GHOST user, I want to see the unofficial channel's connection status and last error in GHOST, so that I can diagnose problems without reading server logs.
26. As a GHOST user, I want a failed QR attempt to be cancellable and retryable, so that an expired code is not a dead end.
27. As a GHOST user, I want the existing Cloud API channel to keep working while the unofficial channel is configured, so that I do not lose the official integration.
28. As a GHOST user, I want WhatsApp credentials and linked-device keys to stay on the server, so that a browser or thread never receives them.
29. As a GHOST user, I want inbound messages to be deduplicated by platform message id, so that retries do not create duplicate agent runs.
30. As a GHOST user, I want the agent to send a proactive message to a previous conversation when a scheduled or background task finishes, so that results arrive where I asked for them.
31. As a GHOST user, I want a clear error when the Sidecar is unreachable, so that I know the problem is the connection and not the agent.
32. As a GHOST user, I want the unofficial channel to be optional, so that deployments that do not need it are unaffected.

## Implementation Decisions

- **Two channels, one agent.** The unofficial channel is a new platform id, `whatsapp-web`, added through the integrations plugin's per-platform adapter overrides. The built-in `whatsapp` adapter (Cloud API) is not modified. Both channels resolve to the same GHOST owner and share the agent loop, SQL threads, memory, and tools.
- **Sidecar topology.** A persistent Node process (the **Sidecar**) owns the Baileys socket and the linked-device credentials. GHOST never opens the WhatsApp connection itself. The sidecar is deployed on a host that can keep a process alive; the serverless GHOST deployment keeps running only the Cloud API channel.
- **Two HTTP directions.** The sidecar forwards normalized inbound messages to GHOST's `whatsapp-web` webhook and GHOST calls the sidecar's private control API for outbound operations. Both directions authenticate with a shared internal token. The webhook rejects requests without the token; the control API is not exposed publicly.
- **Adapter contract.** The `whatsapp-web` adapter implements webhook verification, inbound parsing, bounded context hydration, an immediate processing placeholder, live run progress, final delivery, proactive delivery, and status reporting. It declares the live-progress capability so streaming is used.
- **Reused transport subset.** From dsh-im we reuse only the linked-device session management, inbound message normalization, the WhatsApp send client (text, edit, reaction, typing, media), the Markdown projection, and the access-policy logic. We do not reuse the DSH bridge, command catalog, session/workspace management, approvals, or settings UI. The copied code keeps its MIT attribution.
- **Identity.** Every authorized sender acts as one GHOST owner. Identity is not derived per phone number in this version. The Access Policy is enforced by the sidecar before a message is forwarded, and again by GHOST before a run.
- **Thread routing.** A direct message maps to a thread keyed by the Linked Device and the sender. A group maps to one Group Thread keyed by the Linked Device and the group. The group sender is carried as message context, not as a separate thread.
- **Trigger rules.** Direct messages always invoke the agent, including the self-chat. Group messages invoke the agent only when they are Addressed Messages. Messages sent by the linked account in a group are treated as the owner's own words and never trigger a reply.
- **Echo suppression.** Outgoing message ids are remembered so the sidecar can drop echoes of its own sends, including edits and reactions. The remembered set is bounded and survives restarts.
- **Streaming.** Live run progress creates one message, then edits it at a bounded interval and ends with the final answer. If an edit fails, the adapter falls back to a complete final message. Long text is chunked without splitting code fences when possible.
- **Formatting.** Markdown is projected into WhatsApp's text dialect. Unsupported structures stay literal; code and link destinations are protected.
- **Persistence.** Linked-device credentials live in a protected directory on the sidecar's persistent volume. Account metadata, Access Policy, remembered message ids, and bounded group context live in GHOST's SQL database. No credential or linked-device key is stored in SQL or returned to the browser.
- **Provisioning.** Starting a link creates a short-lived attempt that returns a QR code and expires. The client polls the attempt, can cancel it, and retries by starting a new attempt. A completed attempt saves the account and starts the runtime.
- **Failure behavior.** A sidecar that is down reports the channel offline; inbound messages are rejected with a logged, typed error. A failed agent run posts a concise failure notice rather than going silent. Uncertain deliveries are reported as uncertain, not retried blindly.
- **Configuration.** The sidecar URL and the shared internal token are deployment configuration. The unofficial channel is disabled unless both are present. Existing Cloud API configuration is untouched.

## Testing Decisions

A good test exercises observable behavior at a seam and survives refactoring: it feeds a normalized inbound message and asserts the outbound operations and stored records, not internal function calls. Tests use fakes for the WhatsApp socket and the agent runtime, so no phone or network is required.

The seams, from highest to lowest:

1. **Messaging adapter seam (primary).** Drive a normalized `IncomingMessage` through the `whatsapp-web` adapter with a fake sidecar control client and a fake agent run, then assert: thread routing, access enforcement, trigger rules, placeholder/typing/reaction calls, edit sequence, final delivery, and error notices. This one seam covers the end-to-end behavior most users see.
2. **Sidecar control API seam.** Call the sidecar's HTTP control API with a fake Baileys socket and assert send, edit, reaction, typing, and media behavior, plus token rejection.
3. **Normalizer seam.** Pure function tests over representative Baileys message shapes: direct, group, mention, quote-reply, self-chat, from-me echo, view-once, and unsupported media.

Modules to test: the adapter, the sidecar control API, the inbound normalizer, the Access Policy, the Markdown projection, and the streaming fallback. Prior art in this repo and in dsh-im: the dsh-im WhatsApp and streaming test suites, and agent-native's integration tests around the webhook and pending-task queue.

Manual verification is required for the real QR flow on a phone, including restart persistence and reconnection.

## Out of Scope

- Inbound and outbound media beyond text (images, documents, audio, stickers) in the first version.
- Multiple linked accounts in the first version, though the data model allows them.
- Per-sender GHOST identities or account linking by phone number.
- Porting dsh-im commands, approvals, workspace switching, or its settings UI.
- Full history sync, voice transcription, and image understanding.
- Running the unofficial channel on serverless hosting.
- Changes to the official WhatsApp Cloud Channel.

## Further Notes

- The work follows the existing agent-native messaging pipeline: verify, enqueue, run the agent in a separate execution, then deliver. The sidecar is a producer into that pipeline, not a second agent runtime.
- The repo has no git remote or issue tracker configured, so the spec and tickets stay as local files.
- The deployment must document the persistent host requirement next to the sidecar configuration; a serverless-only deployment cannot offer this channel.
