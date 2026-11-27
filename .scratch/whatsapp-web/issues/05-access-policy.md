# Access Policy: self-chat, allowlist, and open mode

**Parent:** docs/specs/whatsapp-web.md

## What to build

Control who can reach the agent.

- Settings UI and SQL storage for the mode (self-chat, allowlist, open) and the allowlist entries. Default is self-chat.
- The Sidecar enforces the policy before forwarding; GHOST checks it again before starting a run.
- Validate and normalize phone numbers; show them masked in the UI.
- Unauthorized messages are dropped with a structured log and no reply.

## Acceptance criteria

- Fresh installs answer only the self-chat.
- Allowlist mode admits only listed numbers and drops the rest.
- Open mode admits any contact.
- An unauthorized message never creates a thread or an agent run.
- The policy survives a restart.
- Policy unit tests cover normalization and each mode.

## Blocked by

- 02-ghost-settings-linking
- 03-adapter-dm-text

## Demo

Switch between modes and show allowed and blocked numbers getting different outcomes.
