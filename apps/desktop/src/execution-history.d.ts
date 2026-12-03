import type { ExecutionRecord } from "./execution-history";
export function loadExecutionHistory(storage: Pick<Storage, "getItem" | "setItem">): ExecutionRecord[];
export function saveExecutionHistory(records: ExecutionRecord[], storage: Pick<Storage, "getItem" | "setItem">): void;
export function upsertExecutionHistory(records: ExecutionRecord[], record: ExecutionRecord): ExecutionRecord[];
export function executionReport(record: ExecutionRecord): string;
export const HISTORY_STORAGE_KEY: string;
export const MAX_HISTORY_RECORDS: number;
