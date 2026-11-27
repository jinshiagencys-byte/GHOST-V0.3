# Streaming reply, typing, reactions, and Markdown

**Parent:** docs/specs/whatsapp-web.md

## What to build

Make the reply feel alive and readable.

- Declare the live-progress capability. On run start, create one message, show typing, and add a processing reaction.
- Edit that message at a bounded interval, then complete or fail with the final answer.
- If an edit fails, fall back to sending a complete final message.
- Remove the reaction and typing state when the run ends.
- Project Markdown into WhatsApp formatting and chunk long text without splitting code fences when possible.
- Add Sidecar control endpoints for edit, reaction, and typing.

## Acceptance criteria

- A run produces a single message that updates in place and ends with the final answer.
- A forced edit failure still delivers the final answer as a new message.
- Long replies are split safely and code blocks stay intact.
- Reaction and typing are set at start and cleared at the end.
- Fake-control-client tests cover the edit sequence, fallback, chunking, and Markdown projection.

## Blocked by

- 03-adapter-dm-text

## Demo

Ask a question that takes several seconds, and watch one message update until the final answer appears.
