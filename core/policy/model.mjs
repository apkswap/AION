export const PROVIDER = "aion-local";
export const DEFAULT_MODEL = "qwen3:0.6b";
const ALLOWED_MODELS = new Set([DEFAULT_MODEL, "qwen3:4b"]);

export function authorizeModel(modelID) {
  if (!ALLOWED_MODELS.has(modelID)) {
    throw new Error("Model denied by the local free-only allowlist.");
  }
  return { providerID: PROVIDER, modelID };
}
