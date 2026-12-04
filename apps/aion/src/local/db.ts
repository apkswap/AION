import { DatabaseSync } from "node:sqlite";
import { mkdirSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { randomUUID } from "node:crypto";

type Row = Record<string, any>;
type Relation = { join: string; owner: string; target: string };
type Model = {
  table: string;
  fields: string[];
  json?: string[];
  bool?: string[];
  relations?: Record<string, Relation>;
};

const projectRel = (owner: string): Relation => ({
  join: `Aion${owner}AionProjects`,
  owner: `aion${owner}Id`,
  target: "aionProjectsId",
});
const documentRel = (owner: string): Relation => ({
  join: `Aion${owner}AionDocuments`,
  owner: `aion${owner}Id`,
  target: "aionDocumentsId",
});

const models: Record<string, Model> = {
  aionProjects: { table: "AionProjects", fields: ["name", "objective", "status", "interviewStep", "owner", "createdAt"] },
  aionMessages: { table: "AionMessages", fields: ["content", "role", "createdAt"], relations: { project: projectRel("Messages") } },
  aionDecisions: { table: "AionDecisions", fields: ["title", "status", "category", "detail", "createdAt"], relations: { project: projectRel("Decisions") } },
  aionDocuments: { table: "AionDocuments", fields: ["title", "kind", "version", "content", "status", "decidedBy", "decidedAt", "decisionNote", "createdAt"], relations: { project: projectRel("Documents") } },
  aionComments: { table: "AionComments", fields: ["body", "author", "createdAt"], relations: { document: documentRel("Comments") } },
  aionPlanTasks: { table: "AionPlanTasks", fields: ["title", "team", "status", "acceptanceCriteria", "dependsOn", "dueDate", "order"], relations: { project: projectRel("PlanTasks") } },
  aionMembers: { table: "AionMembers", fields: ["email", "role"] },
  aionPlugins: { table: "AionPlugins", fields: ["name", "kind", "baseUrl", "description", "capabilities", "allowsSensitiveData", "enabled", "priority", "secretName", "timeoutSeconds", "health", "lastChecked", "manifest", "instructions", "sourceUrl"], json: ["capabilities"], bool: ["allowsSensitiveData", "enabled"] },
  aionRuns: { table: "AionRuns", fields: ["task", "capability", "sensitive", "status", "attempt", "idempotencyKey", "request", "response", "error", "durationMs", "createdAt"], bool: ["sensitive"], relations: { project: { join: "AionProjectsAionRuns", owner: "aionRunsId", target: "aionProjectsId" }, plugin: { join: "AionPluginsAionRuns", owner: "aionRunsId", target: "aionPluginsId" } } },
  aionModels: { table: "AionModels", fields: ["name", "provider", "baseUrl", "model", "secretName", "location", "allowProjectData", "paid", "roles", "enabled", "priority", "health", "lastLatencyMs", "lastChecked", "lastMessage"], json: ["roles"], bool: ["allowProjectData", "paid", "enabled"] },
};

const schema = `
PRAGMA journal_mode = WAL;
PRAGMA foreign_keys = ON;
CREATE TABLE IF NOT EXISTS "AionProjects" ("id" TEXT PRIMARY KEY, "name" TEXT, "objective" TEXT, "status" TEXT, "interviewStep" INTEGER DEFAULT 0, "owner" TEXT, "createdAt" TEXT);
CREATE TABLE IF NOT EXISTS "AionMessages" ("id" TEXT PRIMARY KEY, "content" TEXT, "role" TEXT, "createdAt" TEXT);
CREATE TABLE IF NOT EXISTS "AionDecisions" ("id" TEXT PRIMARY KEY, "title" TEXT, "status" TEXT, "category" TEXT, "detail" TEXT, "createdAt" TEXT);
CREATE TABLE IF NOT EXISTS "AionDocuments" ("id" TEXT PRIMARY KEY, "title" TEXT, "kind" TEXT, "version" INTEGER, "content" TEXT, "status" TEXT, "decidedBy" TEXT, "decidedAt" TEXT, "decisionNote" TEXT, "createdAt" TEXT);
CREATE TABLE IF NOT EXISTS "AionComments" ("id" TEXT PRIMARY KEY, "body" TEXT, "author" TEXT, "createdAt" TEXT);
CREATE TABLE IF NOT EXISTS "AionPlanTasks" ("id" TEXT PRIMARY KEY, "title" TEXT, "team" TEXT, "status" TEXT, "acceptanceCriteria" TEXT, "dependsOn" TEXT, "dueDate" TEXT, "order" REAL);
CREATE TABLE IF NOT EXISTS "AionMembers" ("id" TEXT PRIMARY KEY, "email" TEXT UNIQUE NOT NULL, "role" TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS "AionPlugins" ("id" TEXT PRIMARY KEY, "name" TEXT, "kind" TEXT, "baseUrl" TEXT, "description" TEXT, "capabilities" TEXT, "allowsSensitiveData" INTEGER, "enabled" INTEGER DEFAULT 1, "priority" REAL DEFAULT 10, "secretName" TEXT, "timeoutSeconds" INTEGER, "health" TEXT, "lastChecked" TEXT, "manifest" TEXT, "instructions" TEXT, "sourceUrl" TEXT);
CREATE TABLE IF NOT EXISTS "AionRuns" ("id" TEXT PRIMARY KEY, "task" TEXT, "capability" TEXT, "sensitive" INTEGER, "status" TEXT, "attempt" INTEGER, "idempotencyKey" TEXT, "request" TEXT, "response" TEXT, "error" TEXT, "durationMs" INTEGER, "createdAt" TEXT);
CREATE TABLE IF NOT EXISTS "AionModels" ("id" TEXT PRIMARY KEY, "name" TEXT, "provider" TEXT, "baseUrl" TEXT, "model" TEXT, "secretName" TEXT, "location" TEXT, "allowProjectData" INTEGER, "paid" INTEGER, "roles" TEXT, "enabled" INTEGER DEFAULT 1, "priority" REAL DEFAULT 10, "health" TEXT, "lastLatencyMs" REAL, "lastChecked" TEXT, "lastMessage" TEXT);
CREATE TABLE IF NOT EXISTS "AionUsers" ("id" TEXT PRIMARY KEY, "name" TEXT NOT NULL, "email" TEXT NOT NULL UNIQUE, "passwordSalt" TEXT NOT NULL, "passwordHash" TEXT NOT NULL, "createdAt" TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS "AionSessions" ("id" TEXT PRIMARY KEY, "userId" TEXT NOT NULL, "tokenHash" TEXT NOT NULL UNIQUE, "expiresAt" INTEGER NOT NULL, "createdAt" TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS "AionMessagesAionProjects" ("aionMessagesId" TEXT NOT NULL, "aionProjectsId" TEXT NOT NULL, UNIQUE("aionMessagesId","aionProjectsId"));
CREATE TABLE IF NOT EXISTS "AionDecisionsAionProjects" ("aionDecisionsId" TEXT NOT NULL, "aionProjectsId" TEXT NOT NULL, UNIQUE("aionDecisionsId","aionProjectsId"));
CREATE TABLE IF NOT EXISTS "AionDocumentsAionProjects" ("aionDocumentsId" TEXT NOT NULL, "aionProjectsId" TEXT NOT NULL, UNIQUE("aionDocumentsId","aionProjectsId"));
CREATE TABLE IF NOT EXISTS "AionPlanTasksAionProjects" ("aionPlanTasksId" TEXT NOT NULL, "aionProjectsId" TEXT NOT NULL, UNIQUE("aionPlanTasksId","aionProjectsId"));
CREATE TABLE IF NOT EXISTS "AionCommentsAionDocuments" ("aionCommentsId" TEXT NOT NULL, "aionDocumentsId" TEXT NOT NULL, UNIQUE("aionCommentsId","aionDocumentsId"));
CREATE TABLE IF NOT EXISTS "AionPluginsAionRuns" ("aionRunsId" TEXT NOT NULL, "aionPluginsId" TEXT NOT NULL, UNIQUE("aionRunsId","aionPluginsId"));
CREATE TABLE IF NOT EXISTS "AionProjectsAionRuns" ("aionRunsId" TEXT NOT NULL, "aionProjectsId" TEXT NOT NULL, UNIQUE("aionRunsId","aionProjectsId"));
`;

const dataDir = process.env.AION_DATA_DIR?.trim() || join(homedir(), ".aion");
mkdirSync(dataDir, { recursive: true });
const database = new DatabaseSync(join(dataDir, "aion.sqlite"));
database.exec(schema);

function asIds(value: unknown): string[] {
  if (Array.isArray(value)) return value.map(String).filter(Boolean);
  return value == null || value === "" ? [] : [String(value)];
}
function parseValue(model: Model, key: string, value: any) {
  if (model.json?.includes(key)) {
    if (typeof value === "string") { try { return JSON.parse(value); } catch { return []; } }
    return value == null ? [] : value;
  }
  if (model.bool?.includes(key)) return value === true || value === 1 || value === "1";
  return value ?? (model.fields.includes(key) ? "" : undefined);
}
function getRecord(model: Model, id: string): Row | undefined {
  const row = database.prepare(`SELECT * FROM "${model.table}" WHERE "id" = ?`).get(id) as Row | undefined;
  if (!row) return undefined;
  const record: Row = { id: row.id };
  for (const field of model.fields) record[field] = parseValue(model, field, row[field]);
  for (const [field, rel] of Object.entries(model.relations ?? {})) {
    const links = database.prepare(`SELECT "${rel.target}" AS id FROM "${rel.join}" WHERE "${rel.owner}" = ?`).all(id) as Row[];
    record[field] = links.map((x) => String(x.id));
  }
  return record;
}
function encode(model: Model, field: string, value: any) {
  if (model.json?.includes(field)) return JSON.stringify(value ?? []);
  if (model.bool?.includes(field)) return value ? 1 : 0;
  if (Array.isArray(value) && !model.relations?.[field]) return JSON.stringify(value);
  return value ?? null;
}
function writeRelations(model: Model, id: string, record: Row) {
  for (const [field, rel] of Object.entries(model.relations ?? {})) {
    if (!(field in record)) continue;
    database.prepare(`DELETE FROM "${rel.join}" WHERE "${rel.owner}" = ?`).run(id);
    for (const targetId of asIds(record[field])) {
      database.prepare(`INSERT OR IGNORE INTO "${rel.join}" ("${rel.owner}","${rel.target}") VALUES (?,?)`).run(id, targetId);
    }
  }
}
function create(model: Model, record: Row) {
  const id = String(record.id || randomUUID());
  const values: Row = { ...record, id };
  if (model.fields.includes("createdAt") && !values.createdAt) values.createdAt = new Date().toISOString();
  const scalarKeys = model.fields.filter((key) => key in values && !model.relations?.[key]);
  const keys = ["id", ...scalarKeys.filter((key) => key !== "id")];
  const placeholders = keys.map(() => "?").join(",");
  const sql = `INSERT INTO "${model.table}" (${keys.map((key) => `"${key}"`).join(",")}) VALUES (${placeholders})`;
  database.prepare(sql).run(...keys.map((key) => key === "id" ? id : encode(model, key, values[key])));
  writeRelations(model, id, values);
  return getRecord(model, id)!;
}
function findAll(model: Model, options: Row = {}) {
  const filters = options.filters ?? {};
  const clauses: string[] = [];
  const params: any[] = [];
  for (const [field, value] of Object.entries(filters)) {
    const rel = model.relations?.[field];
    if (rel) {
      const ids = asIds(value);
      if (ids.length === 0) clauses.push("1 = 0");
      else {
        clauses.push(`EXISTS (SELECT 1 FROM "${rel.join}" l WHERE l."${rel.owner}" = t."id" AND l."${rel.target}" IN (${ids.map(() => "?").join(",")}))`);
        params.push(...ids);
      }
    } else {
      if (!model.fields.includes(field)) throw new Error(`Unknown field ${field} on ${model.table}`);
      clauses.push(`t."${field}" = ?`);
      params.push(encode(model, field, value));
    }
  }
  const where = clauses.length ? ` WHERE ${clauses.join(" AND ")}` : "";
  let order = "";
  const sorts = Array.isArray(options.sort) ? options.sort : [];
  if (sorts.length) {
    const parts = sorts.map((s: Row) => {
      if (!model.fields.includes(s.field)) throw new Error(`Unknown sort field ${s.field}`);
      return `t."${s.field}" ${String(s.direction).toLowerCase() === "desc" ? "DESC" : "ASC"}`;
    });
    order = ` ORDER BY ${parts.join(",")}`;
  }
  const limit = Math.max(1, Math.min(5000, Number(options.limit ?? 100)));
  const rows = database.prepare(`SELECT t."id" FROM "${model.table}" t${where}${order} LIMIT ${limit}`).all(...params) as Row[];
  let records = rows.map((row) => getRecord(model, String(row.id))!).filter(Boolean);
  if (Array.isArray(options.fields)) {
    const allowed = new Set(["id", ...options.fields]);
    records = records.map((record) => Object.fromEntries(Object.entries(record).filter(([key]) => allowed.has(key))));
  }
  return { records };
}
function findOne(model: Model, options: Row) {
  return findAll(model, { filters: { id: options.id }, limit: 1 }).records[0];
}
function update(model: Model, options: Row) {
  const id = String(options.id);
  const record = options.record ?? {};
  const keys = model.fields.filter((key) => key in record && !model.relations?.[key]);
  if (keys.length) {
    database.prepare(`UPDATE "${model.table}" SET ${keys.map((key) => `"${key}" = ?`).join(",")} WHERE "id" = ?`)
      .run(...keys.map((key) => encode(model, key, record[key])), id);
  }
  writeRelations(model, id, record);
  return getRecord(model, id);
}
function remove(model: Model, id: string) {
  for (const rel of Object.values(model.relations ?? {})) {
    database.prepare(`DELETE FROM "${rel.join}" WHERE "${rel.owner}" = ?`).run(id);
  }
  database.prepare(`DELETE FROM "${model.table}" WHERE "id" = ?`).run(id);
  return { id };
}
function modelApi(model: Model) {
  return {
    findAll: (options?: Row) => Promise.resolve(findAll(model, options)),
    findOne: (options: Row) => Promise.resolve(findOne(model, options)),
    create: ({ record }: { record: Row }) => Promise.resolve(create(model, record)),
    update: (options: Row) => Promise.resolve(update(model, options)),
    delete: ({ id }: { id: string }) => Promise.resolve(remove(model, id)),
    bulkCreate: ({ records }: { records: Row[] }) => {
      database.exec("BEGIN IMMEDIATE");
      try {
        const created = records.map((record) => create(model, record));
        database.exec("COMMIT");
        return Promise.resolve({ records: created });
      } catch (error) {
        database.exec("ROLLBACK");
        throw error;
      }
    },
  };
}

export const db: any = Object.fromEntries(Object.entries(models).map(([key, model]) => [key, modelApi(model)]));
db.sql = async ({ query, params = [] }: { query: string; params?: any[] }) => {
  const normalized = query
    .replace(/::text/gi, "")
    .replace(/\$([0-9]+)/g, "?$1")
    .replace(/now\(\)\s*-\s*interval\s+'24 hours'/gi, "datetime('now','-24 hours')");
  const statement = database.prepare(normalized);
  return { rows: statement.all(...params) };
};
db.auth = {
  findAllUsers: async ({ limit = 500 }: { limit?: number } = {}) => ({
    records: database.prepare('SELECT "id","name","email" FROM "AionUsers" ORDER BY "email" LIMIT ?').all(limit),
  }),
};

export function countUsers(): number {
  return Number((database.prepare('SELECT COUNT(*) AS count FROM "AionUsers"').get() as Row).count);
}
export function localUserByEmail(email: string): Row | undefined {
  return database.prepare('SELECT * FROM "AionUsers" WHERE lower("email") = lower(?)').get(email) as Row | undefined;
}
export function createLocalUser(user: Row) {
  database.prepare('INSERT INTO "AionUsers" ("id","name","email","passwordSalt","passwordHash","createdAt") VALUES (?,?,?,?,?,?)')
    .run(user.id, user.name, user.email, user.passwordSalt, user.passwordHash, new Date().toISOString());
  return { id: user.id, name: user.name, email: user.email };
}
export function createSession(id: string, userId: string, tokenHash: string, expiresAt: number) {
  database.prepare('INSERT INTO "AionSessions" ("id","userId","tokenHash","expiresAt","createdAt") VALUES (?,?,?,?,?)')
    .run(id, userId, tokenHash, expiresAt, new Date().toISOString());
}
export function localUserForSession(tokenHash: string): Row | undefined {
  return database.prepare(`SELECT u."id",u."name",u."email",m."role"
    FROM "AionSessions" s JOIN "AionUsers" u ON u."id" = s."userId"
    LEFT JOIN "AionMembers" m ON lower(m."email") = lower(u."email")
    WHERE s."tokenHash" = ? AND s."expiresAt" > ?`).get(tokenHash, Date.now()) as Row | undefined;
}
export function deleteSession(tokenHash: string) {
  database.prepare('DELETE FROM "AionSessions" WHERE "tokenHash" = ?').run(tokenHash);
}
export type AionModelsRecordType = Row & { name?: string; provider?: string; baseUrl?: string; model?: string; secretName?: string; location?: string; allowProjectData?: boolean; paid?: boolean; roles?: string[]; enabled?: boolean; priority?: number; health?: string; lastLatencyMs?: number; lastChecked?: string; lastMessage?: string };
export type AionPluginsRecordType = Row & { name?: string; kind?: string; baseUrl?: string; description?: string; capabilities?: string[]; allowsSensitiveData?: boolean; enabled?: boolean; priority?: number; secretName?: string; timeoutSeconds?: number; health?: string; lastChecked?: string; manifest?: string; instructions?: string; sourceUrl?: string };

export function closeDatabase() { database.close(); }
