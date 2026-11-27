# Groups: addressed messages and a shared Group Thread

**Parent:** docs/specs/whatsapp-web.md

## What to build

Support group conversations without spamming them.

- Normalize group messages: group JID, sender JID and name, mention detection, reply-to-bot detection, from-me detection.
- Map each group to one Group Thread; carry the sender as message context.
- Hydrate a bounded slice of recent group messages as context.
- Ignore unaddressed messages; never trigger on the linked account's own messages.
- Invoke the agent only for Addressed Messages (mention or reply to one of the bot's messages).

## Acceptance criteria

- A mention triggers a reply.
- A reply to one of the bot's messages triggers a reply.
- A plain group message is ignored.
- All members of a group share one thread with correct sender names.
- The context slice is bounded.
- Fixture tests cover direct, group, mention, quote-reply, from-me, and unsupported payloads.

## Blocked by

- 03-adapter-dm-text

## Demo

Mention the linked account in a group and get an answer; send a plain message and show it is ignored.
