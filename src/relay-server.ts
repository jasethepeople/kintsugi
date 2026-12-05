import path from "node:path";
import { handleRelayRequest } from "./relay-http";
import { ContentRelay } from "./relay";
import { FileContentStore } from "./store";

const port = Number(process.env.PORT ?? 4174);
if (!Number.isInteger(port) || port < 1 || port > 65_535) throw new Error("PORT must be an integer from 1 to 65535");
const directory = process.env.KINTSUGI_STORE ?? path.resolve(import.meta.dir, "../.store");
const relay = new ContentRelay(new FileContentStore(directory));
const server = Bun.serve({
  hostname: "127.0.0.1",
  port,
  fetch(request) {
    return handleRelayRequest(request, relay);
  },
});

console.log(`KINTSUGI relay listening at http://127.0.0.1:${server.port}; content store: ${directory}`);
