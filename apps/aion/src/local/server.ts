import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import { randomBytes, randomUUID, scryptSync, timingSafeEqual, createHash } from "node:crypto";
import { createReadStream, existsSync, statSync } from "node:fs";
import { extname, join, normalize, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { db, countUsers, localUserByEmail, createLocalUser, createSession, localUserForSession, deleteSession } from "./db";
import { AionError, type EndpointDefinition } from "./endpoint";

import addComment from "../api/addComment";
import createProject from "../api/createProject";
import documentAction from "../api/documentAction";
import executeManagerTask from "../api/executeManagerTask";
import getContext from "../api/getContext";
import getDashboard from "../api/getDashboard";
import getDocument from "../api/getDocument";
import getMe from "../api/getMe";
import getProject from "../api/getProject";
import getStatus from "../api/getStatus";
import importSkill from "../api/importSkill";
import listDocuments from "../api/listDocuments";
import listExecutions from "../api/listExecutions";
import listRuns from "../api/listRuns";
import members from "../api/members";
import models from "../api/models";
import plugins from "../api/plugins";
import regenerateDocs from "../api/regenerateDocs";
import runTask from "../api/runTask";
import saveDecision from "../api/saveDecision";
import saveTask from "../api/saveTask";
import sendAnswer from "../api/sendAnswer";
import testModel from "../api/testModel";
import testPlugin from "../api/testPlugin";
import updateProject from "../api/updateProject";

const endpoints: Record<string, EndpointDefinition> = {
  addComment, createProject, documentAction, executeManagerTask, getContext, getDashboard,
  getDocument, getMe, getProject, getStatus, importSkill, listDocuments, listExecutions,
  listRuns, members, models, plugins, regenerateDocs, runTask, saveDecision, saveTask,
  sendAnswer, testModel, testPlugin, updateProject,
};

const SESSION_COOKIE = "aion_session";
const SESSION_MS = 7 * 24 * 60 * 60 * 1000;
const LOGIN_WINDOW_MS = 15 * 60 * 1000;
const LOGIN_LOCK_MS = 10 * 60 * 1000;
const LOGIN_LIMIT = 12;
const failedLogins = new Map<string, { count: number; windowStartedAt: number; lockedUntil: number }>();

function loginBucket(req: IncomingMessage) {
  return req.socket.remoteAddress || "local";
}
function assertLoginAllowed(bucket: string) {
  const now = Date.now();
  const entry = failedLogins.get(bucket);
  if (!entry) return;
  if (entry.lockedUntil > now) {
    throw new AionError({ code: "RATE_LIMITED", message: "Too many sign-in attempts", userFacingMessage: "Too many attempts. Wait a few minutes before trying again." });
  }
  if (now - entry.windowStartedAt > LOGIN_WINDOW_MS) failedLogins.delete(bucket);
}
function recordLoginFailure(bucket: string) {
  const now = Date.now();
  let entry = failedLogins.get(bucket);
  if (!entry || now - entry.windowStartedAt > LOGIN_WINDOW_MS) {
    entry = { count: 0, windowStartedAt: now, lockedUntil: 0 };
  }
  entry.count += 1;
  if (entry.count >= LOGIN_LIMIT) entry.lockedUntil = now + LOGIN_LOCK_MS;
  failedLogins.set(bucket, entry);
}
function clearLoginFailures(bucket: string) {
  failedLogins.delete(bucket);
}
const webDir = process.env.AION_WEB_DIR?.trim() || join(fileURLToPath(new URL(".", import.meta.url)), "web");
const mime: Record<string, string> = {
  ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8", ".svg": "image/svg+xml", ".png": "image/png",
  ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".webp": "image/webp",
  ".woff": "font/woff", ".woff2": "font/woff2", ".ico": "image/x-icon",
  ".json": "application/json; charset=utf-8", ".txt": "text/plain; charset=utf-8",
};

function sendJson(res: ServerResponse, status: number, body: unknown, headers: Record<string, string> = {}) {
  res.writeHead(status, {
    "content-type": "application/json; charset=utf-8",
    "cache-control": "no-store",
    "x-content-type-options": "nosniff",
    ...headers,
  });
  res.end(JSON.stringify(body));
}
function cookieValue(req: IncomingMessage, name: string) {
  const raw = req.headers.cookie ?? "";
  for (const part of raw.split(";")) {
    const [key, ...value] = part.trim().split("=");
    if (key === name) return decodeURIComponent(value.join("="));
  }
  return "";
}
function sessionHash(token: string) {
  return createHash("sha256").update(token).digest("hex");
}
function currentUser(req: IncomingMessage) {
  const token = cookieValue(req, SESSION_COOKIE);
  if (!token) return null;
  const user = localUserForSession(sessionHash(token));
  return user ? { id: String(user.id), name: String(user.name), email: String(user.email), role: String(user.role ?? "Reviewer") } : null;
}
async function readJson(req: IncomingMessage, maxBytes = 1024 * 1024): Promise<any> {
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of req) {
    const data = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
    size += data.length;
    if (size > maxBytes) throw new AionError({ code: "BAD_REQUEST", message: "Request body too large", userFacingMessage: "The submitted data is too large." });
    chunks.push(data);
  }
  if (!chunks.length) return {};
  try { return JSON.parse(Buffer.concat(chunks).toString("utf8")); }
  catch { throw new AionError({ code: "BAD_REQUEST", message: "Invalid JSON", userFacingMessage: "The request was not valid JSON." }); }
}
function userPayload(user: any) {
  return { id: String(user.id), name: String(user.name ?? ""), email: String(user.email ?? ""), role: String(user.role ?? "Reviewer") };
}
function setSessionCookie(res: ServerResponse, token: string) {
  res.setHeader("set-cookie", `${SESSION_COOKIE}=${encodeURIComponent(token)}; HttpOnly; SameSite=Strict; Path=/; Max-Age=${Math.floor(SESSION_MS / 1000)}`);
}
function clearSessionCookie(res: ServerResponse) {
  res.setHeader("set-cookie", `${SESSION_COOKIE}=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0`);
}
function validateCredentials(email: string, password: string) {
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new AionError({ code: "BAD_REQUEST", message: "Invalid email", userFacingMessage: "Enter a valid email address." });
  if (password.length < 12 || password.length > 256) throw new AionError({ code: "BAD_REQUEST", message: "Weak password", userFacingMessage: "Use a password with at least 12 characters." });
}
function passwordDigest(password: string, salt: string) {
  return scryptSync(password, salt, 64).toString("hex");
}
function verifyPassword(password: string, salt: string, expected: string) {
  const actual = Buffer.from(passwordDigest(password, salt), "hex");
  const target = Buffer.from(expected, "hex");
  return actual.length === target.length && timingSafeEqual(actual, target);
}
function startSession(res: ServerResponse, user: any) {
  const token = randomBytes(32).toString("base64url");
  createSession(randomUUID(), String(user.id), sessionHash(token), Date.now() + SESSION_MS);
  setSessionCookie(res, token);
  return userPayload(user);
}

async function authRoute(req: IncomingMessage, res: ServerResponse, path: string) {
  if (req.method === "GET" && path === "/api/auth/status") {
    return sendJson(res, 200, { setupRequired: countUsers() === 0 });
  }
  if (req.method === "GET" && path === "/api/auth/me") {
    const user = currentUser(req);
    return user ? sendJson(res, 200, { user }) : sendJson(res, 401, { error: { message: "Sign in required." } });
  }
  if (req.method !== "POST") return sendJson(res, 405, { error: { message: "Method not allowed." } });
  const input = await readJson(req, 32 * 1024);
  const email = String(input.email ?? "").trim().toLowerCase();
  const password = String(input.password ?? "");
  if (path === "/api/auth/logout") {
    const token = cookieValue(req, SESSION_COOKIE);
    if (token) deleteSession(sessionHash(token));
    clearSessionCookie(res);
    return sendJson(res, 200, { ok: true });
  }
  if (path === "/api/auth/setup") {
    if (countUsers() > 0) return sendJson(res, 409, { error: { message: "Owner setup has already been completed." } });
    validateCredentials(email, password);
    const name = String(input.name ?? "").trim().slice(0, 120);
    if (!name) return sendJson(res, 400, { error: { message: "Enter your name." } });
    const salt = randomBytes(16).toString("hex");
    const user = createLocalUser({ id: randomUUID(), name, email, passwordSalt: salt, passwordHash: passwordDigest(password, salt) });
    await db.aionMembers.create({ record: { email, role: "CEO" } });
    return sendJson(res, 201, { user: startSession(res, { ...user, role: "CEO" }) });
  }
  if (path === "/api/auth/register") {
    validateCredentials(email, password);
    if (localUserByEmail(email)) return sendJson(res, 409, { error: { message: "An account already exists. Sign in instead." } });
    const invited = (await db.aionMembers.findAll({ filters: { email }, limit: 1 })).records[0];
    if (!invited) return sendJson(res, 403, { error: { message: "This email has not been invited to AION. Ask the CEO to add it first." } });
    const name = String(input.name ?? "").trim().slice(0, 120);
    if (!name) return sendJson(res, 400, { error: { message: "Enter your name." } });
    const salt = randomBytes(16).toString("hex");
    const user = createLocalUser({ id: randomUUID(), name, email, passwordSalt: salt, passwordHash: passwordDigest(password, salt) });
    return sendJson(res, 201, { user: startSession(res, { ...user, role: invited.role }) });
  }
  if (path === "/api/auth/login") {
    const bucket = loginBucket(req);
    assertLoginAllowed(bucket);
    validateCredentials(email, password);
    const stored = localUserByEmail(email);
    if (!stored || !verifyPassword(password, String(stored.passwordSalt), String(stored.passwordHash))) {
      recordLoginFailure(bucket);
      return sendJson(res, 401, { error: { message: "Email or password is incorrect." } });
    }
    const member = (await db.aionMembers.findAll({ filters: { email }, limit: 1 })).records[0];
    if (!member) {
      recordLoginFailure(bucket);
      return sendJson(res, 403, { error: { message: "This account no longer has access to AION." } });
    }
    clearLoginFailures(bucket);
    return sendJson(res, 200, { user: startSession(res, { ...stored, role: member.role }) });
  }
  return sendJson(res, 404, { error: { message: "Authentication route not found." } });
}

async function serveStatic(req: IncomingMessage, res: ServerResponse, pathname: string) {
  const decoded = decodeURIComponent(pathname);
  const candidate = resolve(webDir, "." + normalize(decoded));
  if (candidate !== webDir && !candidate.startsWith(webDir + sep)) {
    res.writeHead(400); res.end("Bad request"); return;
  }
  let file = candidate;
  if (!existsSync(file) || statSync(file).isDirectory()) file = join(webDir, "index.html");
  if (!existsSync(file)) { res.writeHead(503, { "content-type": "text/plain; charset=utf-8" }); res.end("AION web resources are missing. Rebuild the desktop package."); return; }
  res.writeHead(200, {
    "content-type": mime[extname(file).toLowerCase()] ?? "application/octet-stream",
    "cache-control": file.endsWith("index.html") ? "no-store" : "private, max-age=3600",
    "x-content-type-options": "nosniff",
    "referrer-policy": "no-referrer",
    "x-frame-options": "DENY",
  });
  createReadStream(file).pipe(res);
}

async function handle(req: IncomingMessage, res: ServerResponse) {
  try {
    const url = new URL(req.url ?? "/", "http://127.0.0.1");
    if (url.pathname.startsWith("/api/")) {
      const expectedHost = `127.0.0.1:${requestedPort}`;
      if (req.headers.host !== expectedHost) return sendJson(res, 403, { error: { message: "Invalid local host." } });
      const origin = req.headers.origin;
      if (origin && origin !== localOrigin) return sendJson(res, 403, { error: { message: "Cross-origin requests are not allowed." } });
      if (req.method === "POST" && origin !== localOrigin) return sendJson(res, 403, { error: { message: "A same-origin request is required." } });
    }
    if (url.pathname.startsWith("/api/auth/")) return await authRoute(req, res, url.pathname);
    if (url.pathname.startsWith("/api/")) {
      if (req.method !== "POST") return sendJson(res, 405, { error: { message: "Method not allowed." } });
      const user = currentUser(req);
      if (!user) return sendJson(res, 401, { error: { message: "Sign in required." } });
      const name = url.pathname.slice("/api/".length);
      const endpoint = endpoints[name];
      if (!endpoint) return sendJson(res, 404, { error: { message: "AION endpoint not found." } });
      const rawInput = await readJson(req);
      const input = endpoint.inputSchema ? endpoint.inputSchema.parse(rawInput) : rawInput;
      const result = await endpoint.execute({ input, context: { user } });
      return sendJson(res, 200, result);
    }
    if (req.method !== "GET" && req.method !== "HEAD") return sendJson(res, 405, { error: { message: "Method not allowed." } });
    return await serveStatic(req, res, url.pathname);
  } catch (error) {
    const err = error as any;
    const code = String(err.code ?? "");
    const status = code === "UNAUTHORIZED" ? 401 : code === "FORBIDDEN" ? 403 : code === "NOT_FOUND" ? 404 : code === "BAD_REQUEST" ? 400 : code === "RATE_LIMITED" ? 429 : err.name === "ZodError" ? 400 : 500;
    const message = err.userFacingMessage || (err.name === "ZodError" ? "The submitted data is not valid." : err.message || "AION encountered an unexpected error.");
    if (!res.headersSent) sendJson(res, status, { error: { code: code || "INTERNAL_ERROR", message } });
    else res.destroy();
  }
}

const requestedPort = Math.max(1024, Math.min(65535, Number(process.env.AION_PORT || 18765)));
const localOrigin = `http://127.0.0.1:${requestedPort}`;
const server = createServer((req, res) => { void handle(req, res); });
server.requestTimeout = 30_000;
server.headersTimeout = 35_000;
server.keepAliveTimeout = 5_000;
server.listen(requestedPort, "127.0.0.1", () => {
  const address = server.address();
  if (!address || typeof address === "string") {
    process.stderr.write("AION local server could not determine its address.\n");
    process.exit(1);
  }
  process.stdout.write(`AION_SERVER_READY http://127.0.0.1:${address.port}\n`);
});
