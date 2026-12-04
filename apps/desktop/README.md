# AION Desktop

This is the standalone Windows desktop application.

## Runtime

The installer contains the AION React frontend, a bundled Node.js runtime and the local AION API server. Tauri starts the service on loopback when the desktop app launches, then opens the local AION interface in its single native window.

There is no workspace URL form, remote editor redirect or external hosted app runtime in the desktop startup flow.

## First launch and sign-in

1. Open AION Desktop.
2. On first launch, create the local CEO owner account.
3. On later launches, sign in with that local email and password.
4. Invite additional Reviewer accounts through Team & Access.

Passwords are hashed with scrypt. Session cookies are HttpOnly and SameSite; SQLite stores only session token hashes.

## Local storage

The database and server log live in the app's OS-specific application data directory. The desktop host passes that private directory to the local service through AION_DATA_DIR.

## Build on Windows

Install Node.js 22+ and the stable Rust toolchain, then from the repository root:

```powershell
npm install
cd apps/desktop
npm run desktop:build
```

Installers are produced under src-tauri/target/release/bundle/.
