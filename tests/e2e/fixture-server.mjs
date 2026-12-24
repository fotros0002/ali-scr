import http from "node:http";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "fixtures");

http
  .createServer(async (req, res) => {
    const name = (req.url || "/").split("?")[0].replace(/^\//, "") || "index.html";
    try {
      const data = await readFile(path.join(root, name));
      res.writeHead(200, { "content-type": name.endsWith(".html") ? "text/html; charset=utf-8" : "application/octet-stream" });
      res.end(data);
    } catch {
      res.writeHead(404, { "content-type": "text/plain" });
      res.end("not found");
    }
  })
  .listen(8734, "127.0.0.1", () => console.log("fixture server listening on http://127.0.0.1:8734"));
