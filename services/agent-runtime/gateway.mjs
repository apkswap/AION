import { createServer } from "node:http";
import { Transform } from "node:stream";
import { timingSafeEqual } from "node:crypto";
import { pipeline } from "node:stream/promises";
import { authorizeModel } from "../../core/policy/model.mjs";

const MAX_REQUEST_BYTES = 256 * 1024;
const MAX_RESPONSE_BYTES = 1024 * 1024;
const MAX_MESSAGES = 64;
const MAX_UPSTREAM_REQUESTS = 8;
const MAX_OUTPUT_TOKENS = 768;
const UPSTREAM_TIMEOUT_MS = 180000;

function validateLoopbackEndpoint(endpoint) {
  let parsed;
  try {
    parsed = new URL(endpoint);
  } catch {
    throw new Error("Ollama endpoint must be a valid loopback URL.");
  }
  if (
    parsed.protocol !== "http:" ||
    !["127.0.0.1", "[::1]"].includes(parsed.hostname) ||
    parsed.username ||
    parsed.password ||
    parsed.pathname !== "/" ||
    parsed.search ||
    parsed.hash
  ) {
    throw new Error("Only a local loopback Ollama endpoint is permitted.");
  }
  return parsed.origin;
}

export async function createGateway(modelID, token, endpoint = "http://127.0.0.1:11434") {
  authorizeModel(modelID);
  if (typeof token !== "string" || token.length < 1) {
    throw new Error("A non-empty per-run gateway token is required.");
  }
  const upstreamOrigin = validateLoopbackEndpoint(endpoint);
  const known = Buffer.from("Bearer " + token);
  let allowedRequests = MAX_UPSTREAM_REQUESTS;

  const server = createServer({ maxHeaderSize: 16 * 1024 }, async (req, res) => {
    const received = Buffer.from(req.headers.authorization ?? "");
    if (known.length !== received.length || !timingSafeEqual(known, received)) {
      res.writeHead(401).end();
      return;
    }
    if (req.method !== "POST" || req.url !== "/v1/chat/completions") {
      res.writeHead(404).end();
      return;
    }
    if ((req.headers["content-type"] ?? "").split(";")[0].trim().toLowerCase() !== "application/json") {
      res.writeHead(415).end();
      return;
    }
    const declaredLength = Number(req.headers["content-length"]);
    if (Number.isFinite(declaredLength) && declaredLength > MAX_REQUEST_BYTES) {
      req.resume();
      res.writeHead(413).end();
      return;
    }

    const abort = new AbortController();
    res.on("close", () => abort.abort());
    try {
      const chunks = [];
      let size = 0;
      for await (const chunk of req) {
        size += chunk.length;
        if (size > MAX_REQUEST_BYTES) {
          req.resume();
          res.writeHead(413).end();
          return;
        }
        chunks.push(chunk);
      }

      let request;
      try {
        request = JSON.parse(Buffer.concat(chunks).toString("utf8"));
      } catch {
        res.writeHead(400).end();
        return;
      }
      if (!request || typeof request !== "object" || Array.isArray(request)) {
        res.writeHead(400).end();
        return;
      }
      if (request.model !== modelID) {
        res.writeHead(403).end();
        return;
      }
      if (
        !Array.isArray(request.messages) ||
        request.messages.length < 1 ||
        request.messages.length > MAX_MESSAGES ||
        request.messages.some((message) => !message || typeof message !== "object" || typeof message.role !== "string")
      ) {
        res.writeHead(400).end();
        return;
      }
      if (allowedRequests <= 0) {
        res.writeHead(429).end();
        return;
      }
      allowedRequests--;

      const requestedTokens = Number.isSafeInteger(request.max_tokens)
        ? request.max_tokens
        : MAX_OUTPUT_TOKENS;
      request.max_tokens = Math.max(1, Math.min(requestedTokens, MAX_OUTPUT_TOKENS));
      delete request.max_completion_tokens;
      request.reasoning_effort = "none";
      request.temperature = 0;

      const upstream = await fetch(upstreamOrigin + "/v1/chat/completions", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(request),
        redirect: "error",
        signal: AbortSignal.any([abort.signal, AbortSignal.timeout(UPSTREAM_TIMEOUT_MS)]),
      });

      res.writeHead(upstream.status, {
        "content-type": upstream.headers.get("content-type") ?? "application/json",
        "cache-control": "no-store",
        "x-content-type-options": "nosniff",
      });
      if (!upstream.body) {
        res.end();
        return;
      }

      let responseBytes = 0;
      const responseLimit = new Transform({
        transform(chunk, _encoding, callback) {
          responseBytes += chunk.length;
          if (responseBytes > MAX_RESPONSE_BYTES) {
            callback(new Error("Local model response exceeded the configured limit."));
            return;
          }
          callback(null, chunk);
        },
      });
      await pipeline(upstream.body, responseLimit, res);
    } catch {
      if (res.destroyed) return;
      if (!res.headersSent) {
        res.writeHead(502, {
          "content-type": "application/json",
          "cache-control": "no-store",
        });
        res.end(JSON.stringify({ error: { message: "Local Ollama request failed or exceeded its limits." } }));
      } else {
        res.destroy();
      }
    }
  });

  server.headersTimeout = 10_000;
  server.requestTimeout = 30_000;
  server.keepAliveTimeout = 5_000;
  server.maxHeadersCount = 32;

  await new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(0, "127.0.0.1", resolve);
  });

  return {
    url: "http://127.0.0.1:" + server.address().port + "/v1",
    close() {
      server.closeAllConnections();
      return new Promise((resolve) => server.close(resolve));
    },
  };
}
