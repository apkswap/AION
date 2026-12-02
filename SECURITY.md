# Security policy

The planning worker opens a temporary workspace with a single generated evidence file. The OpenCode server listens on loopback with per-run authentication. Its environment excludes ordinary user credentials and disables project config discovery and default plugins. Its permissions deny all tools except reading the generated evidence file. The model gateway listens on loopback with a separate random bearer token and accepts only chat-completion requests for the selected local model. Ollama must be an operator-controlled local process, with cloud capabilities turned off using `OLLAMA_NO_CLOUD=1`.

This is application-level isolation. There is no separate OS user, filesystem sandbox, or outbound firewall in this slice. Workspaces and local sessions are ephemeral. Running OpenCode or Ollama as an administrator expands the consequences of a runtime flaw. Reports should include the AION commit and runtime versions with secrets removed.
