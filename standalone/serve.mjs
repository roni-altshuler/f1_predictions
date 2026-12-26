import { createServer } from "node:http";
import { readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
export async function serve(port = 0) {
  const page = readFileSync(new URL("./dist/index.html", import.meta.url));
  const recovery = readFileSync(new URL("./dist/404.html", import.meta.url));
  const server = createServer((req, res) => {
    if (!["GET", "HEAD"].includes(req.method)) return res.writeHead(405).end();
    const path = req.url.split("?")[0];
    const valid = [
      "/",
      "/index.html",
      "/f1_predictions",
      "/f1_predictions/",
      "/f1_predictions/index.html",
    ].includes(path);
    res.writeHead(valid ? 200 : 404, {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
    });
    res.end(req.method === "HEAD" ? undefined : valid ? page : recovery);
  });
  await new Promise((resolve, reject) =>
    server.once("error", reject).listen(port, "127.0.0.1", resolve),
  );
  return { server, origin: "http://127.0.0.1:" + server.address().port };
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href)
  console.log((await serve(4173)).origin + "/");
