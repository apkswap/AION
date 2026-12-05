# AION

AION is a private AI operations console for project discovery, planning, approvals, model routing and controlled tool execution.

## Windows desktop

The desktop app is a native Tauri window that starts an embedded Node.js service on loopback and stores application data in a local SQLite database. The frontend, API, authentication and database are packaged with the installer.

- No hosted workspace address is required.
- The first launch creates the local CEO owner account.
- The CEO can invite reviewer accounts from Team & Access.
- Projects, decisions, documents, tasks, models, plugins and run history are stored on this computer.
- AI models and HTTP plugins are optional connections that the owner configures. The desktop app does not require a hosted AION web service.

## First launch

1. Install and open AION.
2. Create the first owner account with your name, email and a strong password (at least 12 characters).
3. Sign in. The account is the local CEO owner.
4. Invite reviewers from Team & Access. Invited users activate their accounts from the sign-in screen.

## Local data and security

The desktop app stores its SQLite database and service log in the operating-system application data folder. The Rust desktop host binds the local API to 127.0.0.1 on an available port. Passwords are stored as salted scrypt hashes; session tokens are held in HttpOnly, SameSite cookies and only their hashes are stored in SQLite.

Model and plugin endpoints are separate integrations. Remote endpoints must use HTTPS; HTTP is allowed only for loopback services. Paid model use is blocked by default and requires an explicit local environment setting.

## Build on Windows

Install Node.js 22+ and the stable Rust toolchain, then run from the repository root:

```powershell
npm install
cd apps/desktop
npm run desktop:build
```

The MSI and NSIS installers are produced under src-tauri/target/release/bundle/.

## Product boundaries

The current desktop runtime is online when it calls configured AI or plugin providers, but the AION app, account system and project database run locally. Voice pipeline, automatic PC/VPS workers and fully autonomous external actions are not implied by this desktop shell. Specialist manager analyses create evidence reports and proposals; consequential plugin actions require an explicit CEO dispatch.
