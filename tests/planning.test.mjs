import assert from "node:assert/strict";
import { createServer } from "node:http";
import { fileURLToPath } from "node:url";
import { test } from "node:test";
import { createWorkflow } from "../core/orchestrator/planning.mjs";
import { createGateway } from "../services/agent-runtime/gateway.mjs";

const binary = fileURLToPath(new URL("../node_modules/opencode-ai/bin/opencode.exe", import.meta.url));

async function listen(t, handler) {
  const server = createServer(handler);
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  t.after(() => {
    server.closeAllConnections();
    server.close();
  });
  return `http://127.0.0.1:${server.address().port}`;
}

test("gateway rejects unapproved models, credentials and endpoints before upstream", async (t) => {
  let forwarded = 0;
  const endpoint = await listen(t, (_req, res) => {
    forwarded++;
    res.writeHead(429).end("quota");
  });
  const gateway = await createGateway("qwen3:0.6b", "test-token", endpoint);
  t.after(() => gateway.close());
  function send(model, token = "test-token", path = "chat/completions") {
    return fetch(`${gateway.url}/${path}`, {
      method: "POST",
      headers: { authorization: `Bearer ${token}`, "content-type": "application/json" },
      body: JSON.stringify({ model }),
    });
  }
  assert.equal((await send("paid-model")).status, 403);
  assert.equal((await send("qwen3:0.6b", "wrong")).status, 401);
  assert.equal((await send("qwen3:0.6b", "test-token", "models")).status, 404);
  assert.equal(forwarded, 0);
  assert.equal((await send("qwen3:0.6b")).status, 429);
  assert.equal(forwarded, 1);
});

test("workflow rejects unknown models before starting OpenCode", async () => {
  const events = [];
  const workflow = createWorkflow({ binary, emit: (event) => events.push(event) });
  await assert.rejects(workflow.invoke({ objective: "Plan", language: "en", modelID: "unknown" }), /allowlist/);
  assert.deepEqual(events, [{ type: "stage", stage: "brief" }]);
});

function streamResponse(res, model, delta, finishReason) {
  const meta = { id: "fixture", object: "chat.completion.chunk", created: 1, model };
  res.writeHead(200, { "content-type": "text/event-stream" });
  res.write(`data: ${JSON.stringify({ ...meta, choices: [{ index: 0, delta: { role: "assistant", ...delta }, finish_reason: null }] })}\n\n`);
  res.write(`data: ${JSON.stringify({ ...meta, choices: [{ index: 0, delta: {}, finish_reason: finishReason }] })}\n\n`);
  res.end("data: [DONE]\n\n");
}

test("real OpenCode runs ECC planner and executes a real read with a deterministic model fixture", { timeout: 90000 }, async (t) => {
  let sawEvidence = false;
  let requestedRead = false;
  let finished = false;
  const progress = [];
  t.signal.addEventListener("abort", () => {
    if (!finished) {
      t.diagnostic(`OpenCode fixture progress: ${progress.join(" → ") || "no events"}`);
    }
  }, { once: true });
  const endpoint = await listen(t, async (req, res) => {
    const chunks = [];
    for await (const chunk of req) chunks.push(chunk);
    const input = JSON.parse(Buffer.concat(chunks).toString("utf8"));
    const messages = input.messages;
    progress.push(`model request (${messages.length} messages)`);
    const user = messages.find((message) =>
      message.role === "user" && typeof message.content === "string" &&
      message.content.includes("First call the read tool"));
    if (messages.some((message) => message.role === "user" &&
      JSON.stringify(message.content).includes("User objective:"))) {
      streamResponse(res, input.model, { content: "Create a pytest project. Accept when pytest exits successfully." }, "stop");
      return;
    }
    if (!input.tools?.some((tool) => tool.function?.name === "read") || !user) {
      streamResponse(res, input.model, { content: "Planning mission" }, "stop");
      return;
    }
    const toolResult = messages.find((message) =>
      message.role === "tool" && JSON.stringify(message.content).includes("Available worker: local PC"));
    if (!toolResult && requestedRead) {
      const lastMessage = messages.at(-1);
      progress.push(`last message after read: ${JSON.stringify(lastMessage?.content).slice(0, 2500)}`);
    }
    if (toolResult) {
      sawEvidence = true;
      streamResponse(res, input.model, { content: "Create a pytest project. Accept when pytest exits successfully." }, "stop");
      return;
    }
    if (requestedRead) {
      progress.push("constraint read did not return expected evidence");
      streamResponse(res, input.model, { content: "The constraint file was not read." }, "stop");
      return;
    }
    requestedRead = true;
    progress.push("requested read");
    const match = user.content.match(/workspace-relative path: ([^\s]+)/);
    assert.ok(match, "Planner prompt must use a workspace-relative evidence path.");
    const filePath = match[1];
    assert.equal(filePath, "mission-constraints.txt");
    streamResponse(res, input.model, {
      tool_calls: [{ index: 0, id: "call_read", type: "function", function: { name: "read", arguments: JSON.stringify({ filePath }) } }],
    }, "tool_calls");
  });
  const events = [];
  const workflow = createWorkflow({ binary, ollamaEndpoint: endpoint, emit: (event) => {
    progress.push(event.stage ?? event.type);
    events.push(event);
  } });
  const { result } = await workflow.invoke({ objective: "Plan a pytest project", language: "en" }, { signal: t.signal });
  assert.equal(sawEvidence, true);
  assert.match(result.text, /pytest/);
  assert.ok(result.sessionId.startsWith("ses"));
  assert.ok(events.some((event) => event.type === "tool" && event.name === "read"));
  assert.deepEqual(events.filter((event) => event.type === "stage").map((event) => event.stage),
    ["brief", "policy", "execute", "verify"]);
  finished = true;
});
