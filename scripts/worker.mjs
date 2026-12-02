import { createInterface } from "node:readline";
import { createWorkflow } from "../core/orchestrator/planning.mjs";

const emit = (event) => process.stdout.write(JSON.stringify(event) + "\n");
const reader = createInterface({ input: process.stdin, crlfDelay: Infinity });
try {
  for await (const line of reader) {
    const input = JSON.parse(line);
    const workflow = createWorkflow({ binary: process.argv[2], emit, plannerURL: new URL("../integrations/ecc/planner.txt", import.meta.url) });
    const { result } = await workflow.invoke(input);
    emit({ type: "result", ...result });
    break;
  }
} catch (error) {
  emit({ type: "error", message: error instanceof Error ? error.message : "Runtime request failed." });
  process.exitCode = 1;
} finally {
  reader.close();
}
