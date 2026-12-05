async function call<T = any>(name: string, input: any = {}): Promise<T> {
  const response = await fetch(`/api/${name}`, {
    method: "POST",
    credentials: "same-origin",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(input),
  });
  const result = await response.json().catch(() => ({}));
  if (!response.ok) {
    const message = result?.error?.userFacingMessage || result?.error?.message || "AION request failed.";
    throw new Error(message);
  }
  return result as T;
}

export const getDashboard = (input?: any) => call("getDashboard", input);
export const createProject = (input: any) => call("createProject", input);
export const getProject = (input: any) => call("getProject", input);
export const updateProject = (input: any) => call("updateProject", input);
export const sendAnswer = (input: any) => call("sendAnswer", input);
export const saveDecision = (input: any) => call("saveDecision", input);
export const saveTask = (input: any) => call("saveTask", input);
export const regenerateDocs = (input: any) => call("regenerateDocs", input);
export const listDocuments = (input?: any) => call("listDocuments", input);
export const getDocument = (input: any) => call("getDocument", input);
export const documentAction = (input: any) => call("documentAction", input);
export const addComment = (input: any) => call("addComment", input);
export const members = (input?: any) => call("members", input);
export const plugins = (input?: any) => call("plugins", input);
export const models = (input?: any) => call("models", input);
export const testModel = (input: any) => call("testModel", input);
export const testPlugin = (input: any) => call("testPlugin", input);
export const getStatus = (input?: any) => call("getStatus", input);
export const getContext = (input: any) => call("getContext", input);
export const runTask = (input: any) => call("runTask", input);
export const executeManagerTask = (input: any) => call("executeManagerTask", input);
export const listExecutions = (input?: any) => call("listExecutions", input);
export const listRuns = (input?: any) => call("listRuns", input);
export const importSkill = (input: any) => call("importSkill", input);
export const getMe = (input?: any) => call("getMe", input);

export type GetDashboardOutputType = any;
export type GetProjectOutputType = any;
export type GetDocumentOutputType = any;
export type ListDocumentsOutputType = any;
export type ListRunsOutputType = any;
export type ModelsOutputType = any;
export type MembersOutputType = any;

export type PluginsOutputType = any;
export type RunTaskOutputType = any;

export type GetStatusOutputType = any;
export type ListExecutionsOutputType = any;
