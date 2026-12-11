import http from "node:http";

// Google MapsのURLと転送先だけを受け付ける
const allowedHosts = ["maps.app.goo.gl", "maps.google.com", "www.google.com", "www.google.co.jp"];

function getOgp(html, property) {
  const pattern = new RegExp(`<meta\\s+content="([^"]*)"\\s+property="${property}"`, "i");
  const result = html.match(pattern);
  return result ? result[1] : "";
}

const server = http.createServer(async function (request, response) {
  response.setHeader("Access-Control-Allow-Origin", "http://127.0.0.1:5502");
  response.setHeader("Content-Type", "application/json; charset=utf-8");
  try {
    const requestUrl = new URL(request.url, "http://127.0.0.1:3000");
    const mapsUrl = requestUrl.searchParams.get("url");
    if (request.method !== "GET" || requestUrl.pathname !== "/ogp" || !mapsUrl) {
      response.writeHead(400);
      response.end(JSON.stringify({ error: "URLを指定してください。" }));
      return;
    }
    let currentUrl = new URL(mapsUrl);
    for (let i = 0; i < 5; i++) {
      if (currentUrl.protocol !== "https:" || !allowedHosts.includes(currentUrl.hostname)) {
        throw new Error("許可されていないURLです。");
      }
      const result = await fetch(currentUrl, {
        redirect: "manual",
        headers: { "User-Agent": "facebookexternalhit/1.1" }
      });
      if (result.status >= 300 && result.status < 400) {
        const location = result.headers.get("location");
        if (!location) throw new Error("転送先が見つかりません。");
        currentUrl = new URL(location, currentUrl);
        continue;
      }
      if (!result.ok) throw new Error("Google Mapsの情報を取得できませんでした。");
      const html = await result.text();
      response.end(JSON.stringify({
        title: getOgp(html, "og:title"),
        description: getOgp(html, "og:description"),
        image: getOgp(html, "og:image")
      }));
      return;
    }
    throw new Error("URLの転送が多すぎます。");
  } catch (error) {
    console.error("OGP取得エラー：", error);
    response.writeHead(500);
    response.end(JSON.stringify({ error: "OGPを取得できませんでした。" }));
  }
});

server.listen(3000, "127.0.0.1", function () {
  console.log("OGPサーバーを起動しました： http://127.0.0.1:3000");
});
