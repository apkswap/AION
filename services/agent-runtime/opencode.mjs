import { spawn } from "node:child_process";
import { randomBytes } from "node:crypto";
import { createServer } from "node:net";
import { once } from "node:events";
import { mkdtemp, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import { createOpencodeClient } from "@opencode-ai/sdk/v2/client";
import { createGateway } from "./gateway.mjs";

const EVIDENCE_FILE = "mission-constraints.txt";
const EVIDENCE = "Scope: planning only. Available worker: local PC. Verification requires a concrete acceptance criterion.";
const PLANNER = new URL("../../integrations/ecc/planner.txt", import.meta.url);

async function localPort() {
  const probe = createServer();
  await new Promise((resolve, reject) => {
    probe.once("error", reject);
    probe.listen(0, "127.0.0.1", resolve);
  });
  const { port } = probe.address();
  await new Promise((resolve) => probe.close(resolve));
  return port;
}

async function stopChild(child) {
  if (!child?.pid || child.exitCode !== null || child.signalCode !== null) return;
  const closed = once(child, "close");
  child.kill();
  await closed;
}

export async function runPlanner({ brief, model, emit, binary, ollamaEndpoint, plannerURL = PLANNER, signal }) {
  const deadline = AbortSignal.timeout(190000);
  const timeout = signal ? AbortSignal.any([signal, deadline]) : deadline;
  timeout.throwIfAborted();
  const root = await mkdtemp(join(tmpdir(), "aion-"));
  const workspace = join(root, "workspace");
  const home = join(root, "home");
  const password = randomBytes(32).toString("hex");
  const token = randomBytes(32).toString("hex");
  const abortEvents = new AbortController();
  let gateway;
  let child;
  let consumeEvents;
  try {
    await mkdir(workspace);
    await mkdir(home);
    const evidence = join(workspace, EVIDENCE_FILE);
    await writeFile(evidence, EVIDENCE);
    gateway = await createGateway(model.modelID, token, ollamaEndpoint);
    const upstreamPlanner = await readFile(plannerURL, "utf8");
    // The pinned ECC template includes an English answer example. Adapt the
    // output format for Persian while keeping the ECC role and planning process.
    const planner = brief.language === "Persian"
      ? upstreamPlanner.split("\n## Plan Format", 1)[0] + `
## قالب خروجی
برنامه را به فارسی بنویس. ابتدا یک جمله درباره هدف، سپس گام‌های شماره‌دار و در پایان معیار پذیرش را بنویس. اگر فرضی لازم است، آن را کوتاه بیان کن.
از ساختن نام فایل یا جزئیاتی که کاربر نداده خودداری کن.
`
      : upstreamPlanner;
    const selection = `${model.providerID}/${model.modelID}`;
    const config = {
      enabled_providers: [model.providerID],
      model: selection,
      small_model: selection,
      default_agent: "planner",
      autoupdate: false,
      share: "disabled",
      snapshot: false,
      lsp: false,
      formatter: false,
      compaction: { auto: false },
      // OpenCode 1.19.6 uses the V1 permission schema.
      // Keep only the evidence file readable; hide every other tool from this agent.
      permission: {
        read: {
          "*": "deny",
          [EVIDENCE_FILE]: "allow",
        },
        edit: "deny",
        bash: "deny",
        glob: "deny",
        grep: "deny",
        list: "deny",
        task: "deny",
        todowrite: "deny",
        question: "deny",
        webfetch: "deny",
        websearch: "deny",
        external_directory: "deny",
      },
      agent: {
        planner: {
          mode: "primary",
          steps: 4,
          description: "ECC 2.2.3 implementation planner",
          prompt: planner + "\nPlan only. Never modify files or execute commands. Use the supplied constraint file as evidence.",
          tools: {
            "*": false,
            read: true,
          },
        },
      },
      provider: {
        [model.providerID]: {
          npm: "@ai-sdk/openai-compatible",
          name: "AION Local",
          options: { baseURL: gateway.url, apiKey: token, timeout: 180000 },
          models: {
            [model.modelID]: {
              name: model.modelID,
              tool_call: true,
              limit: { context: 16384, output: 4096 },
            },
          },
        },
      },
    };
    const configFile = join(root, "aion-opencode.json");
    await writeFile(configFile, JSON.stringify(config), { mode: 0o600 });
    const port = await localPort();
    const baseUrl = `http://127.0.0.1:${port}`;
    const env = {
      PATH: process.env.PATH,
      SystemRoot: process.env.SystemRoot,
      WINDIR: process.env.WINDIR,
      TEMP: root,
      TMP: root,
      HOME: home,
      USERPROFILE: home,
      LOCALAPPDATA: home,
      APPDATA: home,
      XDG_CONFIG_HOME: join(home, "config"),
      XDG_DATA_HOME: join(home, "data"),
      XDG_STATE_HOME: join(home, "state"),
      XDG_CACHE_HOME: join(home, "cache"),
      OPENCODE_CONFIG: configFile,
      OPENCODE_DISABLE_PROJECT_CONFIG: "true",
      OPENCODE_DISABLE_DEFAULT_PLUGINS: "true",
      OPENCODE_DISABLE_MODELS_FETCH: "true",
      OPENCODE_DISABLE_EXTERNAL_SKILLS: "true",
      OPENCODE_DISABLE_LSP_DOWNLOAD: "true",
      OPENCODE_SERVER_PASSWORD: password,
    };
    child = spawn(binary, ["serve", "--hostname", "127.0.0.1", "--port", String(port)],
      { cwd: workspace, env, windowsHide: true, stdio: "ignore" });
    let startupError;
    child.on("error", (error) => { startupError = error; });

    const headers = { Authorization: `Basic ${Buffer.from(`opencode:${password}`).toString("base64")}` };
    let ready = false;
    for (let attempt = 0; attempt < 100; attempt++) {
      if (startupError) throw startupError;
      if (child.exitCode !== null) break;
      const response = await fetch(`${baseUrl}/global/health`, {
        headers, signal: AbortSignal.any([timeout, AbortSignal.timeout(300)]),
      }).catch(() => undefined);
      if (response?.ok && (await response.json()).healthy === true) {
        ready = true;
        break;
      }
      await delay(100, undefined, { signal: timeout });
    }
    if (!ready) throw new Error("OpenCode did not become ready.");
    const client = createOpencodeClient({ baseUrl, directory: workspace, headers, throwOnError: true });
    const { data: session } = await client.session.create({ title: "AION · ECC planner" }, { signal: timeout });
    emit({ type: "session", sessionId: session.id, agent: "planner", model: selection });
    const completedTools = new Set();
    function observe(part) {
      if (part?.sessionID !== session.id || part.type !== "tool" ||
          part.state.status !== "completed" || completedTools.has(part.id)) return;
      completedTools.add(part.id);
      emit({ type: "tool", name: part.tool, status: part.state.status });
    }

    const subscription = await client.event.subscribe({}, { signal: AbortSignal.any([abortEvents.signal, timeout]) });
    consumeEvents = (async () => {
      for await (const event of subscription.stream) {
        if (event.type === "message.part.updated") observe(event.properties.part);
      }
    })().catch(() => undefined);

    async function prompt(text, tools, system) {
      const { data: answer } = await client.session.prompt({
        sessionID: session.id,
        model,
        agent: "planner",
        ...(tools && { tools }),
        system,
        parts: [{ type: "text", text }],
      }, { signal: timeout });
      if (answer.info.error) {
        throw new Error(answer.info.error.data?.message ?? answer.info.error.name);
      }
      for (const part of answer.parts) observe(part);
      return answer;
    }

    await prompt(`Call the read tool now. First call the read tool using this workspace-relative path: ${EVIDENCE_FILE}
Pass the path exactly as the filePath argument. Do not use an absolute path. Reply only after invoking the tool. /no_think`);
    const { data: history } = await client.session.messages({ sessionID: session.id }, { signal: timeout });
    const parts = history.flatMap((message) => message.parts);
    for (const part of parts) observe(part);
    const read = parts.find((part) => part.type === "tool" && part.tool === "read" &&
      part.state.status === "completed" && part.state.output?.includes(EVIDENCE));
    if (!read) return { text: "", evidenceRead: false, sessionId: session.id, model: selection };
    const languageInstruction = brief.language === "Persian"
      ? "تمام پاسخ را به فارسی و با خط فارسی بنویس. دستور کاربر را در چند گام کوتاه و یک معیار پذیرش قابل اندازه‌گیری پاسخ بده."
      : "Write in English. Provide short planning steps and a measurable acceptance criterion.";
    const answer = await prompt(`${languageInstruction}
User objective:
${brief.objective}

${languageInstruction}
/no_think`, { read: false }, languageInstruction);
    const text = answer.parts.filter((part) => part.type === "text").map((part) => part.text).join("\n").trim();
    return { text, evidenceRead: Boolean(read), sessionId: session.id, model: selection, tokens: answer.info.tokens };
  } finally {
    abortEvents.abort();
    await stopChild(child);
    await consumeEvents;
    await gateway?.close();
    await rm(root, { force: true, recursive: true, maxRetries: 3 });
  }
}
