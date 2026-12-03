export type ExecutionStatus = "running" | "complete" | "error";
export type ExecutionEvent =
  | { type: "stage"; stage: "brief" | "policy" | "execute" | "verify" }
  | { type: "session"; sessionId: string; agent: string; model: string }
  | { type: "tool"; name: string; status: string }
  | { type: "result"; text: string }
  | { type: "error"; message: string };

export type ExecutionRecord = {
  id: string;
  objective: string;
  language: "fa" | "en";
  modelId: string;
  status: ExecutionStatus;
  createdAt: string;
  updatedAt: string;
  events: ExecutionEvent[];
  result?: string;
  error?: string;
};

export const HISTORY_STORAGE_KEY = "aion.execution-history.v1";
export const MAX_HISTORY_RECORDS = 100;

type StorageLike = Pick<Storage, "getItem" | "setItem">;

export function loadExecutionHistory(storage: StorageLike): ExecutionRecord[] {
  try {
    const raw = storage.getItem(HISTORY_STORAGE_KEY);
    if (!raw) return [];
    const value: unknown = JSON.parse(raw);
    if (!Array.isArray(value)) return [];
    const records = value.filter((item): item is ExecutionRecord =>
      !!item &&
      typeof item === "object" &&
      typeof item.id === "string" &&
      typeof item.objective === "string" &&
      (item.status === "running" || item.status === "complete" || item.status === "error") &&
      Array.isArray(item.events)
    );
    return records.map((record) => {
      if (record.status !== "running") return record;
      const message = record.language === "fa"
        ? "اجرای مأموریت پیش از پایان برنامه متوقف شد."
        : "Execution was interrupted before the app closed.";
      return {
        ...record,
        status: "error" as const,
        error: message,
        updatedAt: new Date().toISOString(),
        events: [...record.events, { type: "error" as const, message }],
      };
    }).slice(0, MAX_HISTORY_RECORDS);
  } catch {
    return [];
  }
}

export function saveExecutionHistory(records: ExecutionRecord[], storage: StorageLike): void {
  try {
    storage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(records.slice(0, MAX_HISTORY_RECORDS)));
  } catch {
    // A full or disabled WebView storage must not interrupt a running mission.
  }
}

export function upsertExecutionHistory(
  records: ExecutionRecord[],
  record: ExecutionRecord,
): ExecutionRecord[] {
  return [record, ...records.filter((item) => item.id !== record.id)]
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .slice(0, MAX_HISTORY_RECORDS);
}

function markdownCell(value: string): string {
  return value.replace(/\\/g, "\\\\").replace(/\|/g, "\\|").replace(/\r?\n/g, " ");
}

export function executionReport(record: ExecutionRecord): string {
  const lines = [
    "# AION execution report",
    "",
    `- Execution ID: ${record.id}`,
    `- Status: ${record.status}`,
    `- Created: ${record.createdAt}`,
    `- Updated: ${record.updatedAt}`,
    `- Model: ${record.modelId}`,
    "",
    "## Objective",
    "",
    record.objective,
    "",
    "## Event timeline",
    "",
    "| # | Event | Details |",
    "|---:|---|---|",
    ...record.events.map((event, index) => {
      const details = event.type === "stage" ? event.stage
        : event.type === "session" ? `${event.agent} · ${event.model} · ${event.sessionId}`
        : event.type === "tool" ? `${event.name} · ${event.status}`
        : event.type === "error" ? event.message
        : event.text;
      return `| ${index + 1} | ${event.type} | ${markdownCell(details)} |`;
    }),
    "",
    "## Result",
    "",
    record.result || record.error || "No final result recorded.",
    "",
  ];
  return lines.join("\n");
}
