# AION

AION is the CEO-facing AI operations console. The source of truth for this branch is the original `AION.rar` archive in this repository; no separate MeAlpha Pro repository was modified.

- Original application: `apps/aion`
- Shared UI components: `packages/components`
- Plugin adapter and Docker example: `apps/aion/server-kit`
- Product and platform boundary: `apps/aion/OVERVIEW.md`

## Current capabilities

Adaptive discovery interview, decision tracking, versioned project documents, CEO approvals, local/cloud model registry, capability-based plugin gateway, sensitive-data routing, specialist manager analyses for seven teams, execution history, graph inspection and Markdown evidence reports.

## First-run security setup

Keep the server-side environment variable `AION_BOOTSTRAP_OWNER_EMAIL` set to the exact email address that must own AION. AION will not promote the first visitor; the configured owner is authoritative and any legacy first-login CEO is demoted. Without this setting, the app fails closed.

Prefer local models. Cloud model sources are excluded unless the CEO explicitly enables project-data sharing. Paid models are blocked by default and require the server-side `AION_ALLOW_PAID_MODELS=true` switch after explicit approval. Imported GitHub skills start disabled and cannot receive sensitive data. Review a skill before enabling it.

## Development and verification

A CEO can assign an Execution-role model and run a specialist manager analysis against a task. The manager checks dependencies, returns evidence, risks, blockers and next steps, and stores its report in the Execution Gateway. It may propose actions only from sensitive-approved plugins; each one requires a separate CEO click. The analysis itself does not execute external tools or mark tasks complete automatically.

The app is managed by the Zite runtime and currently depends on Zite authentication, API and database services. It is not yet a standalone Windows desktop build.

Run the dependency-free adapter checks with:

```sh
npm run test:adapter
```

See `apps/aion/server-kit/README.md` for the self-hosted plugin adapter. See `apps/aion/OVERVIEW.md` for implemented capabilities and migration boundaries.
