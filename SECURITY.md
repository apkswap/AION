# AION security policy

## First-run ownership

Keep the server-side `AION_BOOTSTRAP_OWNER_EMAIL` set to the exact email address of the intended owner. The first visitor is never promoted automatically; the configured owner is authoritative and legacy CEO records are demoted. If the variable is absent, AION fails closed for everyone.

## Model and project-data routing

- Prefer models running on a machine you control.
- Cloud model sources are excluded unless the CEO explicitly enables project-data sharing.
- Paid model sources are excluded unless the owner explicitly sets `AION_ALLOW_PAID_MODELS=true` in the server environment.
- The legacy model environment route is accepted only for loopback endpoints or with the explicit `ZITE_AION_LLM_ALLOW_PROJECT_DATA=true` opt-in.
- Do not put credentials in model URLs. Use server-side secret names.

## Plugins and imported skills

- Plugin configuration is CEO-only. Remote plugin URLs must use HTTPS; HTTP is allowed only for loopback.
- A configured but missing plugin secret causes dispatch to fail rather than silently sending an unauthenticated request.
- Sensitive dispatches use only plugins explicitly marked as approved for sensitive data.
- Imported GitHub skills are restricted to raw.githubusercontent.com over HTTPS, capped at 90 KB, disabled on import and not approved for sensitive data.
- The server-kit adapter requires a 32-character shared key, accepts fixed argv capability definitions only, runs child processes with `shell: false`, and applies request/output/time/concurrency limits.
- Publish self-hosted adapters only through a private authenticated tunnel. The example Docker port is bound to host loopback.

## Evidence and access

Execution evidence, including plugin request and response data, is restricted to the CEO role. Treat project records and plugin output as potentially sensitive. Do not paste secrets into task text or imported skill instructions.

## Reporting

Report suspected vulnerabilities privately to the repository owner. Include the affected commit, endpoint, configuration and reproduction steps, with credentials and project data removed.

## Platform boundary

The current source still uses Zite-managed authentication, APIs and database storage. These application checks do not replace platform authorization, infrastructure isolation, network egress controls or a future local-first desktop sandbox.
