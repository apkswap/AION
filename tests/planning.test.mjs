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
  return "http://127.0.0.1:" + server.address().port;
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
    return fetch(gateway.url + "/" + path, {
      method: "POST",
      headers: { authorization: "Bearer " + token, "content-type": "application/json" },
      body: JSON.stringify({ model, messages: [{ role: "user", content: "Plan" }] }),
    });
  }
  assert.equal((await send("paid-model")).status, 403);
  assert.equal((await send("qwen3:0.6b", "wrong")).status, 401);
  assert.equal((await send("qwen3:0.6b", "test-token", "models")).status, 404);
  assert.equal(forwarded, 0);
  assert.equal((await send("qwen3:0.6b")).status, 429);
  assert.equal(forwarded, 1);
});

test("gateway requires a token and refuses non-loopback upstreams", async () => {
  await assert.rejects(createGateway("qwen3:0.6b", ""), /token/i);
  await assert.rejects(createGateway("qwen3:0.6b", "test-token", "https://example.com"), /loopback/i);
  await assert.rejects(createGateway("qwen3:0.6b", "test-token", "http://192.0.2.10:11434"), /loopback/i);
});

test("gateway validates JSON, bounds request size and clamps model output", async (t) => {
  let forwarded;
  const endpoint = await listen(t, async (req, res) => {
    const chunks = [];
    for await (const chunk of req) chunks.push(chunk);
    forwarded = JSON.parse(Buffer.concat(chunks).toString("utf8"));
    res.writeHead(200, { "content-type": "application/json" }).end('{"ok":true}');
  });
  const gateway = await createGateway("qwen3:0.6b", "test-token", endpoint);
  t.after(() => gateway.close());

  const send = (body, contentType = "application/json") => fetch(gateway.url + "/chat/completions", {
    method: "POST",
    headers: {
      authorization: "Bearer test-token",
      "content-type": contentType,
    },
    body,
  });

  assert.equal((await send("{")).status, 400);
  assert.equal((await send(JSON.stringify({ model: "qwen3:0.6b", messages: [] }))).status, 400);
  assert.equal((await send("{}", "text/plain")).status, 415);

  const oversized = JSON.stringify({
    model: "qwen3:0.6b",
    messages: [{ role: "user", content: "x".repeat(270000) }],
  });
  assert.equal((await send(oversized)).status, 413);

  const valid = JSON.stringify({
    model: "qwen3:0.6b",
    messages: [{ role: "user", content: "Plan" }],
    max_tokens: 50000,
    temperature: 1.4,
    reasoning_effort: "high",
  });
  assert.equal((await send(valid)).status, 200);
  assert.equal(forwarded.max_tokens, 768);
  assert.equal(forwarded.temperature, 0);
  assert.equal(forwarded.reasoning_effort, "none");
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
  res.write("data: " + JSON.stringify({ ...meta, choices: [{ index: 0, delta: { role: "assistant", ...delta }, finish_reason: null }] }) + "\n\n");
  res.write("data: " + JSON.stringify({ ...meta, choices: [{ index: 0, delta: {}, finish_reason: finishReason }] }) + "\n\n");
  res.end("data: [DONE]\n\n");
}

test("real OpenCode runs ECC planner and executes a real read with a deterministic model fixture", { timeout: 110000 }, async (t) => {
  let sawEvidence = false;
  const fixtureRequests = [];
  t.after(() => {
    if (!sawEvidence) console.error("OpenCode fixture requests:", JSON.stringify(fixtureRequests));
  });
  const endpoint = await listen(t, async (req, res) => {
    const chunks = [];
    for await (const chunk of req) chunks.push(chunk);
    const input = JSON.parse(Buffer.concat(chunks).toString("utf8"));
    const messages = input.messages;
    fixtureRequests.push({
      path: req.url,
      model: input.model,
      tools: (input.tools ?? []).map((tool) => tool.function?.name ?? tool.name ?? "unknown"),
      messages: messages.map((message) => ({
        role: message.role,
        content: typeof message.content === "string" ? message.content.slice(0, 500) : JSON.stringify(message.content).slice(0, 500),
      })),
    });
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
    if (toolResult) {
      sawEvidence = true;
      streamResponse(res, input.model, { content: "Create a pytest project. Accept when pytest exits successfully." }, "stop");
      return;
    }
    const filePath = user.content.match(/absolute file path: (.+)/)[1];
    streamResponse(res, input.model, {
      tool_calls: [{ index: 0, id: "call_read", type: "function", function: { name: "read", arguments: JSON.stringify({ filePath }) } }],
    }, "tool_calls");
  });
  const events = [];
  const workflow = createWorkflow({ binary, ollamaEndpoint: endpoint, emit: (event) => events.push(event) });
  const { result } = await workflow.invoke({ objective: "Plan a pytest project", language: "en" });
  assert.equal(sawEvidence, true);
  assert.match(result.text, /pytest/);
  assert.ok(result.sessionId.startsWith("ses"));
  assert.ok(events.some((event) => event.type === "tool" && event.name === "read"));
  assert.deepEqual(events.filter((event) => event.type === "stage").map((event) => event.stage),
    ["brief", "policy", "execute", "verify"]);
});
