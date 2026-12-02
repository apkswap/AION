import { Annotation, END, START, StateGraph } from "@langchain/langgraph";
import { authorizeModel, DEFAULT_MODEL } from "../policy/model.mjs";
import { runPlanner } from "../../services/agent-runtime/opencode.mjs";

export function createWorkflow({ binary, emit, ollamaEndpoint, plannerURL }) {
  const state = Annotation.Root({
    objective: Annotation(),
    language: Annotation(),
    modelID: Annotation(),
    brief: Annotation(),
    model: Annotation(),
    result: Annotation(),
  });
  return new StateGraph(state)
    .addNode("capture", ({ objective, language }) => {
      if (typeof objective !== "string" || !objective.trim() || objective.length > 4000) {
        throw new Error("Enter an objective of 1–4000 characters.");
      }
      if (!["fa", "en"].includes(language)) throw new Error("Unsupported language.");
      emit({ type: "stage", stage: "brief" });
      return { brief: { objective: objective.trim(), language: language === "fa" ? "Persian" : "English" } };
    })
    .addNode("policy", ({ modelID }) => {
      const model = authorizeModel(modelID ?? DEFAULT_MODEL);
      emit({ type: "stage", stage: "policy" });
      return { model };
    })
    .addNode("execute", async ({ brief, model }, config) => {
      emit({ type: "stage", stage: "execute" });
      const result = await runPlanner({ brief, model, emit, binary, ollamaEndpoint, plannerURL, signal: config?.signal });
      return { result };
    })
    .addNode("verify", ({ result, brief }) => {
      emit({ type: "stage", stage: "verify" });
      if (!result.evidenceRead) throw new Error("OpenCode did not successfully read the required constraint file.");
      if (!result.text) throw new Error("The agent returned no plan.");
      if (brief.language === "Persian" && !/[\u0600-\u06FF]{3}/.test(result.text)) {
        throw new Error("The model did not return a Persian plan. Try the other local model.");
      }
      return { result };
    })
    .addEdge(START, "capture")
    .addEdge("capture", "policy")
    .addEdge("policy", "execute")
    .addEdge("execute", "verify")
    .addEdge("verify", END)
    .compile();
}
