import { createServer } from "node:http";

const origin = new URL(process.argv[2] ?? "http://127.0.0.1:5173");
if (origin.protocol !== "http:" || !["localhost", "127.0.0.1"].includes(origin.hostname)) {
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
  return validateRanking(await response.json());
}

function validateRanking(snapshot) {
  if (
    snapshot?.schemaVersion !== 1 ||
    snapshot.ranking !== "best-rated" ||
    !Array.isArray(snapshot.items) ||
    snapshot.items.length > 3 ||
    !snapshot.items.every(isPublicEntry)
  ) {
    throw new Error("Răspuns incompatibil.");
  }
  return snapshot.items;
}

function isPublicEntry(item) {
  const build = item?.build;
  return (
    build?.visibility === "PUBLIC" &&
    Number.isInteger(item.rank) && item.rank >= 1 && item.rank <= 3 &&
    typeof build.title === "string" &&
    typeof build.racer?.name === "string" &&
    Number.isSafeInteger(build.upvotes) && build.upvotes >= 0 &&
    Number.isSafeInteger(build.downvotes) && build.downvotes >= 0
  );
}

function escapeHtml(text) {
  return String(text)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");
}

function rankingRow({ rank, build }) {
  const totalVotes = build.upvotes + build.downvotes;
  return `<tr>
    <td>${rank}</td>
    <th scope="row">${escapeHtml(build.title)}</th>
    <td>${escapeHtml(build.racer.name)}</td>
    <td>${build.upvotes} din ${totalVotes}</td>
  </tr>`;
}

function rankingTable(items) {
  if (items.length === 0) return "<p>Momentan nu există configurații eligibile.</p>";
  return `<table>
    <thead>
      <tr>
        <th>Loc</th>
        <th>Configurație</th>
        <th>Pilot</th>
        <th>Voturi favorabile</th>
      </tr>
    </thead>
    <tbody>
      ${items.map(rankingRow).join("\n")}
    </tbody>
  </table>`;
}

function page(items) {
  return `<!doctype html>
<html lang="ro">
  <head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width,initial-scale=1">
    <title>Clasamentul comunității</title>
    <style>${styles}</style>
  </head>
  <body>
    <main>
      <header>CLUB DE CURSE &nbsp; / &nbsp; PAGINĂ INDEPENDENTĂ</header>
      <h1>Clasamentul comunității</h1>
      <p>Primele trei configurații publice după evaluările jucătorilor</p>
      ${rankingTable(items)}
      <footer>Date furnizate de RingLab prin <code>GET /api/community/top-builds</code></footer>
    </main>
  </body>
</html>`;
}

const styles = `
  * {
    box-sizing: border-box;
  }

  body {
    margin: 0;
    background: #f7faf6;
    color: #102e2a;
    font: clamp(16px, 1.58vw, 32px)/1.35 Arial, sans-serif;
  }

  main {
    width: 88%;
    max-width: 1620px;
    margin: 6vh auto;
  }

  header {
    color: #036653;
    font-weight: bold;
    letter-spacing: .08em;
    font-size: .8em;
  }

  h1 {
    font-size: 2.4em;
    letter-spacing: -.04em;
    margin: .65em 0 .25em;
  }

  p {
    color: #375451;
    margin: 0 0 2em;
  }

  table {
    width: 100%;
    border-collapse: collapse;
    table-layout: fixed;
  }

  td, th {
    padding: .86em .5em;
    text-align: left;
    overflow-wrap: anywhere;
  }

  thead th {
    background: #0b4d43;
    color: white;
    font-size: .83em;
  }

  th:first-child {
    width: 8%;
  }

  thead th:nth-child(2) {
    width: 45%;
  }

  thead th:last-child {
    width: 23%;
  }

  td:first-child {
    font-size: 1.55em;
    font-weight: 700;
    color: #046d54;
  }

  tr {
    border-bottom: 1px solid #aac3bb;
  }

  footer {
    margin-top: 2em;
    color: #335a51;
    font-size: .85em;
  }

  code {
    color: #124f46;
  }

  @media (max-width: 780px) {
    main {
      width: 95%;
    }

    table {
      font-size: .77em;
    }

    td, th {
      padding: .65em .2em;
    }

    h1 {
      font-size: 1.8em;
    }
  }
`;

createServer(async (req, res) => {
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("Content-Security-Policy", "default-src 'none'; style-src 'unsafe-inline'");
  if (req.method !== "GET" || req.url !== "/") {
    res.writeHead(404).end();
    return;
  }

  try {
    const items = await topThree();
    const html = page(items);
    res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" }).end(html);
  } catch {
    res.writeHead(503, { "Content-Type": "text/plain; charset=utf-8" })
      .end("Clasamentul nu este disponibil momentan.");
  }
}).listen(15495, "127.0.0.1", () => console.log("http://127.0.0.1:15495/"));
