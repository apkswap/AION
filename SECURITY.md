# Security policy

The planning worker opens a temporary workspace with a single generated evidence file. The OpenCode server listens on loopback with per-run authentication. Its environment is constructed from a small allowlist and excludes ordinary user credentials; project config discovery, default plugins, external skills and model downloads are disabled. Its permissions deny all tools except reading the generated evidence file.

The gateway also applies 10-second header, 30-second request-body and 5-second keep-alive timeouts, with a 16 KiB header-size ceiling.\n\nThe model gateway:
- binds only to IPv4 loopback on an ephemeral port;
- requires a per-run bearer token generated from 32 random bytes;
- accepts only the selected local model and chat-completion route;
- rejects non-JSON, malformed, oversized and structurally invalid requests;
- allows at most eight upstream requests per planning session;
- caps requests at 256 KiB, model output at 768 tokens and upstream response bytes at 1 MiB;
- applies a three-minute upstream timeout and refuses non-loopback Ollama endpoints.

The native command validates the objective, language and model before starting a worker. It strips inherited environment variables other than the small runtime allowlist, limits the worker to 205 seconds, 2 MiB total stdout and 256 KiB per event, rejects malformed worker events, and terminates the worker process tree on timeout or IPC failure.

This is application-level isolation, not a complete OS security sandbox. There is no separate OS user, filesystem sandbox, job-object resource quota or outbound firewall in this slice. Workspaces and local sessions are ephemeral. Running OpenCode or Ollama as an administrator expands the consequences of a runtime flaw. Keep Ollama cloud features disabled with OLLAMA_NO_CLOUD=1, run AION as an ordinary user, and do not store long-lived credentials in the AION environment. Reports should include the AION commit and runtime versions with secrets removed.
