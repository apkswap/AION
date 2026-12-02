import { createServer } from "node:http";
import { timingSafeEqual } from "node:crypto";
import { pipeline } from "node:stream/promises";
import { authorizeModel } from "../../core/policy/model.mjs";

export async function createGateway(modelID, token, endpoint = "http://127.0.0.1:11434") {
  authorizeModel(modelID);
  const known = Buffer.from(`Bearer ${token}`);
  let allowedRequests = 8;
  const server = createServer(async (req, res) => {
    const received = Buffer.from(req.headers.authorization ?? "");
    if (known.length !== received.length || !timingSafeEqual(known, received)) {
      res.writeHead(401).end();
      return;
    }
    if (req.method !== "POST" || req.url !== "/v1/chat/completions") {
      res.writeHead(404).end();
      return;
    }

    const abort = new AbortController();
    res.on("close", () => abort.abort());
    try {
      const chunks = [];
      let size = 0;
      for await (const chunk of req) {
        size += chunk.length;
        if (size > 262144) {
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
      if (request?.model !== modelID) {
        res.writeHead(403).end();
        return;
      }
      if (allowedRequests <= 0) {
        res.writeHead(429).end();
        return;
      }
      allowedRequests--;
      request.max_tokens = Math.min(request.max_tokens ?? 768, 768);
      request.reasoning_effort = "none";
      request.temperature = 0;
      const upstream = await fetch(`${endpoint}/v1/chat/completions`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(request),
        redirect: "error",
        signal: AbortSignal.any([abort.signal, AbortSignal.timeout(180000)]),
      });
      res.writeHead(upstream.status, {
        "content-type": upstream.headers.get("content-type") ?? "application/json",
      });
      if (upstream.body) await pipeline(upstream.body, res);
      else res.end();
    } catch {
      if (!res.headersSent) res.writeHead(502, { "content-type": "application/json" });
      if (!res.destroyed) res.end(JSON.stringify({ error: { message: "Local Ollama request failed." } }));
    }
  });
  await new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(0, "127.0.0.1", resolve);
  });
  return {
    url: `http://127.0.0.1:${server.address().port}/v1`,
    close() {
      server.closeAllConnections();
      return new Promise((resolve) => server.close(resolve));
    },
  };
}
