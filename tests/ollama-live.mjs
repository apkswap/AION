import assert from "node:assert/strict";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { createWorkflow } from "../core/orchestrator/planning.mjs";

test("local Ollama → OpenCode ECC planner → read tool → Persian result", { timeout: 210000 }, async () => {
  const events = [];
  const binary = fileURLToPath(new URL("../node_modules/opencode-ai/bin/opencode.exe", import.meta.url));
  const graph = createWorkflow({ binary, emit: (event) => events.push(event) });
  const result = await graph.invoke({
    objective: "برای یک پروژه کوچک pytest برنامه بده. سه مرحله و یک معیار پذیرش بنویس.",
    language: "fa",
  });
  assert.equal(result.result.evidenceRead, true);
  assert.match(result.result.text, /[\u0600-\u06FF]{3}/);
  assert.match(result.result.text, /pytest/i);
  assert.ok(events.some((event) => event.type === "tool" && event.name === "read"));
});
