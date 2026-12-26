import { readFile } from "node:fs/promises";
import { createServer } from "node:http";
import { Readable } from "node:stream";
import { createTaskSelectionHandler } from "./taskSelectionHandler.js";
import { createTaskSelectionModel } from "./taskSelectionModel.js";

const env = process.env;
const pathFile = env.LOCK_IN_FULL_STACK_PATH_FILE;
let fullStackPath;
if (pathFile) {
  try {
    fullStackPath = JSON.parse(await readFile(pathFile, "utf8"));
  } catch {
    throw new Error("LOCK_IN_FULL_STACK_PATH_FILE must point to a readable JSON file.");
  }
}

const handle = createTaskSelectionHandler({
  supabaseUrl: env.SUPABASE_URL ?? env.VITE_SUPABASE_URL,
  supabaseKey: env.SUPABASE_PUBLISHABLE_KEY ?? env.VITE_SUPABASE_PUBLISHABLE_KEY,
  fullStackPath,
  model: createTaskSelectionModel({
    endpoint: env.LOCK_IN_MODEL_ENDPOINT,
    apiKey: env.LOCK_IN_MODEL_API_KEY,
    model: env.LOCK_IN_MODEL_NAME,
  }),
});

const host = env.LOCK_IN_AGENT_HOST || "127.0.0.1";
const port = Number(env.LOCK_IN_AGENT_PORT ?? 4174);
createServer(async (req, res) => {
  try {
    const options = { method: req.method, headers: req.headers };
    if (req.method !== "GET" && req.method !== "HEAD") {
      options.body = Readable.toWeb(req);
      options.duplex = "half";
    }
    const result = await handle(new Request(new URL(req.url, "http://localhost"), options));
    if (/^[0-9a-f]{40}$/.test(env.RENDER_GIT_COMMIT)) {
      res.setHeader("X-Lock-In-Commit", env.RENDER_GIT_COMMIT);
    }
    res.writeHead(result.status, Object.fromEntries(result.headers));
    res.end(await result.text());
  } catch {
    res.writeHead(400, { "Content-Type": "application/json", "Cache-Control": "no-store" });
    res.end(JSON.stringify({ error: "INVALID_REQUEST" }));
  }
}).listen(port, host, () => {
  console.log(`Task selection agent listening on ${host}:${port}`);
});
