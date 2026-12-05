import { canonicalize, parseJsonStrict } from "./canonical";
import { messageId } from "./hash";
import { ContentRelay } from "./relay";

const maxBodyBytes = 1_048_576;

export async function handleRelayRequest(request: Request, relay: ContentRelay): Promise<Response> {
  const url = new URL(request.url);
  if (request.method === "GET" && url.pathname === "/health") return Response.json({ ok: true });
  if (request.method === "POST" && url.pathname === "/messages") {
    const raw = await request.text();
    if (Buffer.byteLength(raw, "utf8") > maxBodyBytes) return Response.json({ error: "message exceeds 1 MiB" }, { status: 413 });
    let message: unknown;
    try { message = parseJsonStrict(raw); } catch { return Response.json({ error: "invalid JSON" }, { status: 400 }); }
    if (!message || typeof message !== "object" || Array.isArray(message)) return Response.json({ error: "message must be an object" }, { status: 400 });
    try { canonicalize(message); } catch { return Response.json({ error: "message is not canonicalizable" }, { status: 400 }); }
    const id = messageId(message as Parameters<typeof messageId>[0]);
    relay.put(message as Parameters<typeof relay.put>[0]);
    return Response.json({ id }, { status: 201, headers: { "Cache-Control": "no-store" } });
  }
  const match = /^\/messages\/([0-9a-f]{64})$/.exec(url.pathname);
  if (request.method === "GET" && match) {
    const message = relay.get(match[1]);
    return message ? Response.json(message, { headers: { "Cache-Control": "public, max-age=31536000, immutable", "ETag": `"${match[1]}"` } }) : Response.json({ error: "not found" }, { status: 404 });
  }
  return Response.json({ error: "not found" }, { status: 404 });
}
