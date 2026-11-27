# GHOST

GHOST is an agent-native workspace: a chat-first agent that also reaches users through external messaging channels. This glossary covers the messaging vocabulary used when a channel is added or changed.

## Language

**WhatsApp Cloud Channel**:
The official WhatsApp channel backed by Meta's Cloud API, identified as the `whatsapp` platform. It uses a business phone number and a public webhook.
_Avoid_: official WhatsApp, WhatsApp API, Meta channel

**WhatsApp Web Channel**:
The unofficial WhatsApp channel backed by a linked WhatsApp account, identified as the `whatsapp-web` platform. It connects by scanning a QR code from a phone.
_Avoid_: personal WhatsApp, Baileys channel, unofficial WhatsApp

**Linked Device**:
A WhatsApp account paired to the **Sidecar** by scanning a QR code. It is the identity the **WhatsApp Web Channel** sends and receives as.
_Avoid_: bot account, session, device

**Sidecar**:
A long-running Node process that owns the **Linked Device** connection and exposes it to GHOST over HTTP. It exists because the connection cannot live inside a serverless request.
_Avoid_: worker, bridge, proxy

**Provisioning**:
The short-lived flow in which GHOST asks the **Sidecar** for a QR code, the user scans it, and the resulting **Linked Device** is saved.
_Avoid_: login, pairing, onboarding

**Access Policy**:
The rule that decides which inbound conversations may reach the agent: only the account's own self-chat, a list of allowed numbers, or everyone.
_Avoid_: permissions, whitelist, allowlist mode

**Addressed Message**:
A group message that explicitly targets the **Linked Device**, either by mentioning it or by replying to one of its messages. Only addressed messages invoke the agent in a group.
_Avoid_: mention, trigger, callout

**Group Thread**:
The single GHOST thread that a WhatsApp group conversation maps to, regardless of which member spoke.
_Avoid_: group chat, channel, room

**Streaming Reply**:
A reply that appears as one message and is edited in place as the agent works, ending with the final answer.
_Avoid_: live reply, progressive message, typing reply

**Delivery Target**:
A stable destination the agent can send to without a new inbound message, bound to a **Linked Device** and a conversation route.
_Avoid_: push target, webhook, destination
