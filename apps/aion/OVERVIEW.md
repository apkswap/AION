# AION

The CEO console for an AI-managed company. The CEO gives MASTER AI an objective; MASTER AI runs a structured discovery interview, records every answer in a decision log (Confirmed / Proposed / Assumed / Open), and drafts a versioned Project Brief, HANDOFF.md and Task Plan. Trusted reviewers read and comment; only the CEO approves, and each approval binds to one exact document version.

Phase 01 is documents only — no external actions. The visual system is AION-owned; no MeAlpha Pro product or code is part of this source. The discovery interview is AI-driven: MASTER AI adapts each question to the CEO's previous answers, logs decisions as it goes, and proposes the task plan. The model is chosen on the **Models** page: any number of sources (Ollama, LM Studio or any OpenAI-compatible service), tried in priority order per role; cloud models never receive project data unless the CEO allows it. Without one, a fixed question script is used.

**Plugins:** any tool can be connected — HTTP services on the CEO's own server (via the adapter in `server-kit/`) or written skills such as ECC imported from GitHub. A gateway picks the plugin by capability, keeps sensitive work on approved plugins only, falls back in priority order, and logs every run with its evidence.

**Interface:** dark-first operations console (light theme optional) with a collapsible sidebar and a top bar showing real model, tool, run and approval status. The **Execution Gateway** draws each dispatched task as a graph — request, router, every tool attempt and fallback, response check, result — built only from recorded runs, with a node inspector, event timeline, retry and report export.
