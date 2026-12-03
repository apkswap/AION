import assert from "node:assert/strict";
import { test } from "node:test";
import {
  executionReport, loadExecutionHistory,
  MAX_HISTORY_RECORDS, saveExecutionHistory, upsertExecutionHistory,
} from "../apps/desktop/src/execution-history.ts";

function memoryStorage(initial = null) {
  let value = initial;
  return {
    getItem: () => value,
    setItem: (_key, next) => { value = next; },
    value: () => value,
  };
}

const sample = (id, createdAt = "2026-12-03T10:00:00.000Z") => ({
  id, objective: "Create a safe test plan", language: "en", modelId: "qwen3:0.6b",
  status: "complete", createdAt, updatedAt: createdAt, events: [{ type: "stage", stage: "brief" }, { type: "tool", name: "A | B\\nC", status: "complete" }],
  result: "A | B\nC",
});

test("execution history round-trips locally and rejects malformed storage", () => {
  const storage = memoryStorage();
  const records = [sample("run-1")];
  saveExecutionHistory(records, storage);
  assert.equal(storage.value() !== null, true);
  assert.deepEqual(loadExecutionHistory(storage), records);
  assert.deepEqual(loadExecutionHistory(memoryStorage("{broken")), []);
  assert.deepEqual(loadExecutionHistory(memoryStorage("[]")), []);
});


test("unfinished runs are recovered as interrupted errors after app restart", () => {
  const interrupted = { ...sample("unfinished"), status: "running", events: [] };
  const recovered = loadExecutionHistory(memoryStorage(JSON.stringify([interrupted])));
  assert.equal(recovered[0].status, "error");
  assert.match(recovered[0].error, /interrupted/i);
  assert.equal(recovered[0].events.at(-1).type, "error");
});

test("execution history upsert replaces by ID, sorts newest first and caps retention", () => {
  let records = [sample("same"), sample("older", "2026-12-01T10:00:00.000Z")];
  records = upsertExecutionHistory(records, { ...sample("same"), status: "error", error: "failed" });
  assert.equal(records.length, 2);
  assert.equal(records[0].status, "error");
  for (let index = 0; index < MAX_HISTORY_RECORDS + 10; index++) {
    records = upsertExecutionHistory(records, sample("run-" + index, new Date(1764800000000 + index * 1000).toISOString()));
  }
  assert.equal(records.length, MAX_HISTORY_RECORDS);
});

test("Markdown report preserves execution evidence and escapes table separators", () => {
  const report = executionReport(sample("run-1"));
  assert.match(report, /# AION execution report/);
  assert.match(report, /Create a safe test plan/);
  assert.match(report, /A \\| B C/);
  assert.match(report, /qwen3:0\.6b/);
});
