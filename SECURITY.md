# AION security policy

## Local account and ownership

The first account created on a new local AION installation becomes the CEO owner. Subsequent accounts must be invited by the CEO. Account records and salted password hashes are stored in the local SQLite database. Session tokens are random, held in HttpOnly, SameSite cookies, and stored as hashes in SQLite.

## Model and project-data routing

- Prefer models running on a machine you control.
- Cloud model sources are excluded unless the CEO explicitly enables project-data sharing.
- Paid model sources are blocked unless the local service is launched with AION_ALLOW_PAID_MODELS=true.
- Do not put credentials in model URLs. Secret names use the AION_ prefix; secret values must be supplied only through the local service environment.
- Do not commit credentials, session tokens or project data to the repository.

## Plugins and imported skills

- Plugin configuration is CEO-only. Remote plugin URLs must use HTTPS; HTTP is allowed only for loopback.
- A configured but missing plugin secret causes dispatch to fail rather than silently sending an unauthenticated request.
- Sensitive dispatches use only plugins explicitly marked as approved for sensitive data.
- Imported GitHub skills are restricted to raw.githubusercontent.com over HTTPS, capped at 90 KB, disabled on import and not approved for sensitive data.
- The server-kit adapter requires a 32-character shared key, accepts fixed argv capability definitions only, runs child processes with shell: false, and applies request/output/time/concurrency limits.
- Self-hosted adapters should be exposed only through a private authenticated tunnel. The example Docker port is bound to host loopback.

## Local service boundary

The desktop host launches the AION Node.js API on 127.0.0.1 and chooses an available port. The SQLite database is stored in the operating-system application data folder. The service does not expose a public listening interface by default. AI and plugin providers configured by the owner remain external integrations and may receive data according to the model/plugin permissions selected in AION.

## Evidence and access

Execution evidence, including plugin request and response data, is restricted to the CEO role. Treat project records and plugin output as potentially sensitive. Do not paste secrets into task text or imported skill instructions.

## Reporting

Report suspected vulnerabilities privately to the repository owner. Include the affected commit, endpoint, configuration and reproduction steps, with credentials and project data removed.
