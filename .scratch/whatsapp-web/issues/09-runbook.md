# Sidecar runbook and deployment configuration

**Parent:** docs/specs/whatsapp-web.md

## What to build

Make the channel runnable and deployable by someone who did not build it.

- Document the persistent-host requirement, persistent volume, environment variables, token rotation, and coexistence with the serverless deployment.
- Add development scripts and a sample environment file; validate configuration and fail fast.
- Document health checks, log locations, and the manual QR checklist.
- Verify the repo's typecheck, lint, and test commands; update AGENTS.md if a command is missing.

## Acceptance criteria

- A new developer can run the Sidecar and GHOST locally by following the runbook.
- The runbook states clearly that a serverless-only deployment cannot enable the channel.
- Missing configuration fails at startup with an actionable message.
- Every documented command actually runs.

## Blocked by

- 01-sidecar-provisioning

## Demo

Follow the runbook from a clean checkout and bring up both processes locally.
