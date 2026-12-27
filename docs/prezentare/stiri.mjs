import { createServer } from "node:http";

const host = "127.0.0.1:15496";
const path = "/ISteamNews/GetNewsForApp/v2/";
let offline = false;

function controlPage() {
  return `<!doctype html>
<html lang="ro">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>RingLab • Sursa știrilor</title>
<style>
  body{margin:0;display:flex;flex-direction:column;height:100dvh;background:#102640;color:white;font:16px system-ui}
  header{display:flex;align-items:center;justify-content:center;flex-wrap:wrap;gap:12px;padding:12px}
  button{font:600 15px system-ui;padding:9px 16px;border:0;border-radius:8px;cursor:pointer;background:#fff;color:#102640}
  strong{color:${offline ? "#ffd096" : "#69e5ca"}}
  iframe{flex:1;border:0;width:100%}
</style>
<header>
  <span>RingLab local · <strong>${offline ? "Întrerupere simulată (HTTP 503)" : "Conexiune directă la Steam"}</strong></span>
  <form method="post" action="/${offline ? "live" : "offline"}">
    <button>${offline ? "Restabilește conexiunea" : "Simulează o întrerupere"}</button>
  </form>
</header>
<iframe title="RingLab" src="http://127.0.0.1:5174/"></iframe>
</html>`;
}

createServer(async (req, res) => {
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("X-Frame-Options", "DENY");
  if (req.headers.host !== host) return res.writeHead(403).end();
  if (req.method === "POST" && ["/live", "/offline"].includes(req.url)) {
    if (req.headers.origin !== "http://" + host) return res.writeHead(403).end();
    offline = req.url === "/offline";
    return res.writeHead(303, { Location: "/" }).end();
  }
  if (req.method !== "GET") return res.writeHead(405).end();
  if (req.url === "/") {
    return res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" }).end(controlPage());
  }
  const endpoint = req.url.split("?")[0];
  if (endpoint !== path && endpoint !== path.slice(0, -1)) return res.writeHead(404).end();
  if (offline) return res.writeHead(503).end();
  try {
    const upstream = await fetch("https://api.steampowered.com" + path + "?appid=2486820&count=5&maxlength=200", {
      redirect: "error", signal: AbortSignal.timeout(2800),
    });
    if (!upstream.ok) return res.writeHead(upstream.status).end();
    const body = await upstream.text();
    res.writeHead(200, { "Content-Type": "application/json" }).end(body);
  } catch {
    res.writeHead(502).end();
  }
}).listen(15496, "127.0.0.1", () => console.log("http://" + host + "/"));
