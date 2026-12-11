// Google MapsのURLからOGP情報を取得するテスト
const mapsUrl = "https://maps.app.goo.gl/aee2whW6PSf88y6T6";
const response = await fetch(mapsUrl, { headers: { "User-Agent": "facebookexternalhit/1.1" } });
if (!response.ok) throw new Error(`ページを取得できませんでした：${response.status}`);
const html = await response.text();
function getOgp(property) {
  const pattern = new RegExp(`<meta\\s+content="([^"]*)"\\s+property="${property}"`, "i");
  const result = html.match(pattern);
  return result ? result[1] : "";
}
console.log("タイトル：", getOgp("og:title"));
console.log("説明：", getOgp("og:description"));
console.log("画像URL：", getOgp("og:image"));
