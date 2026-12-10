// 一度検索した結果を、このページを開いている間だけ覚えておく
const videoCache = new Map();

// 店名と地域名を使ってYouTubeの動画を探す
export async function searchVideos(name, area) {
  const apiKey = window.APP_CONFIG.youtubeApiKey;

  if (!apiKey) {
    throw new Error("YouTube APIキーが設定されていません。");
  }

  // 同じ検索の結果があれば、APIを呼ばずにそれを使う
  const query = `${name} ${area} カフェ`;
  if (videoCache.has(query)) {
    return videoCache.get(query);
  }

  // YouTube APIに送る検索条件
  const params = new URLSearchParams({
    part: "snippet",
    type: "video",
    maxResults: "3",
    q: query,
    key: apiKey
  });

  const response = await fetch(
    `https://www.googleapis.com/youtube/v3/search?${params}`
  );

  if (!response.ok) {
    throw new Error("YouTubeの動画を取得できませんでした。");
  }

  const data = await response.json();

  // 取得できた結果を覚えておく
  videoCache.set(query, data.items);
  return data.items;
}