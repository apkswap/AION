# AION Desktop

The Windows desktop client opens the actual AION project editor directly in one native Tauri window.

## First launch

1. Start AION Desktop.
2. The AION editor opens at the existing AION workspace in Zite.
3. Sign in to Zite if prompted. The same Zite account and workspace permissions apply.
4. After sign-in, use the AION editor and its app preview to make and review changes.

There is no separate desktop URL-entry form and no second launcher window. The desktop window uses the bundled AION application icon.

## Workspace destination

The client opens the editor URL for the existing AION app in the MeAlpha Pro workspace:

- Workspace: `1a4fa5f9bb21d424`
- App: `wlqamumr68`
- Editor: `https://app.zite.com/workspace/1a4fa5f9bb21d424/wlqamumr68/edit`

The app is internal to the workspace. The signed-in Zite account must have permission to access that workspace.

## Platform boundary

This desktop build is an online native window around the existing Zite-hosted AION editor. It is not an offline/local copy of the AION backend. The AION app still relies on Zite authentication, APIs and database. Changes made in the editor are changes to the hosted AION project.

## Build on Windows

Install Node.js 20+ and the Rust stable toolchain, then:

```powershell
cd apps/desktop
npm install
npm run desktop:build
```

Installers are produced under `src-tauri/target/release/bundle/`.
