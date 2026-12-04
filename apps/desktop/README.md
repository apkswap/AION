# AION Desktop

This is the Windows desktop client for the original AION application.

## Current desktop mode

The client is a native Tauri 2 desktop application. It stores only the AION workspace URL in the operating-system app configuration directory and opens the workspace in a separate native WebView window. The URL must use HTTPS. Credentials are entered only on the AION sign-in page and are not stored by this client.

**This build is an online desktop client, not an offline/local-server edition.** The current AION source depends on Zite authentication, generated API callers, hosted endpoints and the Zite database. A standalone offline edition requires replacing those services with a local authentication and SQLite/runtime layer; this client does not pretend that migration is already complete.

## Build on Windows

Install Node.js 20+ and the Rust stable toolchain, then:

```powershell
cd apps/desktop
npm install
npm run desktop:build
```

Installers are produced under `src-tauri/target/release/bundle/`.

## Security

- Only HTTPS workspace URLs are accepted.
- No API key, password, or session token is saved in desktop settings.
- The AION web application continues to enforce its own authentication and CEO authorization.
- The desktop client does not bypass AION's server-side access controls.
