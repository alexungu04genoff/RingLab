// Standalone, read-only consumer for the presentation. Run with Node.js 22.
import { createServer } from "node:http";

const origin = new URL(process.argv[2] ?? "http://127.0.0.1:5173");
if (!["localhost", "127.0.0.1"].includes(origin.hostname) || origin.protocol !== "http:") {
  throw new Error("Use a local RingLab HTTP origin.");
}
const api = new URL("/api/community/top-builds", origin.origin);

async function topThree() {
  const response = await fetch(api, {
    headers: { Accept: "application/json" },
    redirect: "error",
    signal: AbortSignal.timeout(6000),
  });
  if (!response.ok) throw new Error("Clasamentul nu este disponibil.");
  const { schemaVersion, ranking, items } = await response.json();
  if (schemaVersion !== 1 || ranking !== "best-rated" || !Array.isArray(items) ||
      items.length > 3 || items.some(item => item.build.visibility !== "PUBLIC")) {
    throw new Error("Răspuns incompatibil.");
  }
  return items;
}

// The client renders the server's order. It has no database connection or ranking logic.
function escapeHtml(text) {
  return String(text).replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
}

function page(items) {
  const rows = items.map(({ rank, build }) => `<tr>
    <td>${escapeHtml(rank)}</td>
    <th scope="row">${escapeHtml(build.title)}</th>
    <td>${escapeHtml(build.racer.name)}</td>
    <td>${escapeHtml(build.upvotes)} din ${escapeHtml(build.upvotes + build.downvotes)}</td>
  </tr>`).join("");
  return `<!doctype html>
<html lang="ro"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Clasamentul comunității</title>
<style>
*{box-sizing:border-box}body{margin:0;background:#f7faf6;color:#102e2a;font:clamp(16px,1.58vw,32px)/1.35 Arial,sans-serif}
main{width:88%;max-width:1620px;margin:6vh auto}header{color:#036653;font-weight:bold;letter-spacing:.08em;font-size:.8em}
h1{font-size:2.4em;letter-spacing:-.04em;margin:.65em 0 .25em}p{color:#375451;margin:0 0 2em}
table{width:100%;border-collapse:collapse;table-layout:fixed}td,th{padding:.86em .5em;text-align:left;overflow-wrap:anywhere}
thead th{background:#0b4d43;color:white;font-size:.83em}th:first-child{width:8%}thead th:nth-child(2){width:45%}
thead th:last-child{width:23%}td:first-child{font-size:1.55em;font-weight:700;color:#046d54}tr{border-bottom:1px solid #aac3bb}
footer{margin-top:2em;color:#335a51;font-size:.85em}code{color:#124f46}
@media(max-width:780px){main{width:95%}table{font-size:.77em}td,th{padding:.65em .2em}h1{font-size:1.8em}}
</style>
<main><header>CLUB DE CURSE &nbsp; / &nbsp; PAGINĂ INDEPENDENTĂ</header>
<h1>Clasamentul comunității</h1>
<p>Primele trei configurații publice după evaluările jucătorilor</p>
${rows ? `<table><thead><tr><th>Loc</th><th>Configurație</th><th>Pilot</th><th>Voturi favorabile</th></tr></thead>
<tbody>${rows}</tbody></table>` : "<p>Momentan nu există configurații eligibile.</p>"}
<footer>Date furnizate de RingLab prin <code>GET /api/community/top-builds</code></footer></main></html>`;
}

createServer(async (req, res) => {
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("Content-Security-Policy", "default-src 'none'; style-src 'unsafe-inline'");
  if (req.method !== "GET" || req.url !== "/") {
    res.writeHead(404).end();
    return;
  }
  try {
    const html = page(await topThree());
    res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" }).end(html);
  } catch {
    res.writeHead(503, { "Content-Type": "text/plain; charset=utf-8" })
      .end("Clasamentul nu este disponibil momentan.");
  }
}).listen(15495, "127.0.0.1", () => console.log("http://127.0.0.1:15495/"));
