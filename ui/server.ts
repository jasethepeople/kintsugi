import { readFile } from "node:fs/promises";
import path from "node:path";
import { defects } from "../src/flags";
import { verifySerializedChain } from "../src/protocol";

const root = path.resolve(import.meta.dir, "..");
const documents = new Set(["PROMPT-ERRATA.md", "ERRATA.md", "TRUST.md", "MISTAKES.md", "HONESTY.md", "META-ERRATA.md", "SPEC.md"]);
const json = (value: unknown, status = 200) => Response.json(value, { status, headers: { "cache-control": "no-store" } });

const server = Bun.serve({
  hostname: "127.0.0.1",
  port: Number(process.env.PORT ?? 4173),
  async fetch(request) {
    const url = new URL(request.url);
    if (request.method === "GET" && url.pathname === "/") return new Response(Bun.file(path.join(import.meta.dir, "index.html")));
    if (request.method === "GET" && url.pathname === "/api/status") return json({ profile: Object.values(defects).some(Boolean) ? "BROKEN — educational only" : "FIXED — still not security-certified", defects });
    if (request.method === "GET" && url.pathname === "/api/document") {
      const name = url.searchParams.get("name") ?? "";
      if (!documents.has(name)) return json({ error: "document not available" }, 404);
      return json({ name, content: await readFile(path.join(root, name), "utf8") });
    }
    if (request.method === "GET" && url.pathname.startsWith("/api/exploit/")) {
      const name = url.pathname.slice("/api/exploit/".length);
      if (!/^\d{2}\.md$/.test(name)) return json({ error: "invalid exploit" }, 400);
      return json({ content: await readFile(path.join(root, "EXPLOITS", name), "utf8") });
    }
    if (request.method === "GET" && url.pathname.startsWith("/api/patch/")) {
      const name = url.pathname.slice("/api/patch/".length);
      if (!/^\d{2}\.json$/.test(name)) return json({ error: "invalid patch" }, 400);
      return json({ patch: JSON.parse(await readFile(path.join(root, "PATCHES", name), "utf8")) });
    }
    if (request.method === "GET" && url.pathname === "/api/report") {
      const name = url.searchParams.get("name") ?? "";
      if (!new Set(["gate.json", "mutation.json", "hidden.json", "positive.json"]).has(name)) return json({ error: "report not available" }, 404);
      try { return json(JSON.parse(await readFile(path.join(root, "reports", name), "utf8"))); }
      catch { return json({ error: "report has not been generated; run make scoreboard" }, 404); }
    }
    if (request.method === "POST" && url.pathname === "/api/verify") {
      let body: { chainText?: unknown; pinnedPublisher?: unknown; nowMs?: unknown };
      try { body = await request.json() as typeof body; } catch { return json({ error: "request body must be JSON" }, 400); }
      if (typeof body.chainText !== "string" || typeof body.pinnedPublisher !== "string") return json({ error: "chainText and an out-of-band pinnedPublisher are required" }, 400);
      const nowMs = typeof body.nowMs === "number" && Number.isSafeInteger(body.nowMs) ? body.nowMs : Date.now();
      return json(verifySerializedChain(body.chainText, body.pinnedPublisher, nowMs));
    }
    return json({ error: "not found" }, 404);
  },
});

console.log(`KINTSUGI UI listening at http://127.0.0.1:${server.port} (${Object.values(defects).some(Boolean) ? "BROKEN profile — never use real data" : "fixed profile"})`);
