// Firebaseの接続先と、Firestoreから読み込む機能
import { db } from "./firebase.js";
import {
    collection,
    getDocs
} from "https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js";

// Youtubeと接続
import { searchVideos } from "./youtube.js";
//-------------------------------------------------------------一覧を表示

// カフェ一覧を表示する場所を取得する
const shopList = document.getElementById("shop-list");
// 絞り込みに使う入力欄を取得する
const areaSelect = document.getElementById("area");
const wifiSelect = document.getElementById("wifi");
const powerSelect = document.getElementById("power");
const clearButton = document.getElementById("clear-filters");

// 曜日の名前
const dayNames = {
    mon: "月",
    tue: "火",
    wed: "水",
    thu: "木",
    fri: "金",
    sat: "土",
    sun: "日"
};

// Wi-Fi・電源の値を表示用の文字に変換する
function availability(value) {
    if (value === true) return "あり";
    if (value === false) return "なし";
    return "未確認";
}

// htmlの要素を作り、文字を入れて、指定した場所に追加する
function addText(parent, tagName, text) {
    const element = document.createElement(tagName);
    element.textContent = text;
    parent.appendChild(element);
}

// アイコンと説明を一行にまとめる
function addInfo(parent, iconName, text) {
    const row = document.createElement("p");
    row.className = "shop-info";
    const icon = document.createElement("span");
    icon.className = "material-symbols-rounded";
    icon.setAttribute("aria-hidden", "true");
    icon.textContent = iconName;
    const label = document.createElement("span");
    label.textContent = text;
    row.append(icon, label);
    parent.appendChild(row);
}

// 同じ営業時間の曜日をまとめ、未確認と定休日は区別する
function summarizeHours(hours) {
    const groups = new Map();
    const closed = [];
    const unknown = [];
    for (const [day, label] of Object.entries(dayNames)) {
        const entry = hours?.[day];
        if (entry?.status === "closed") { closed.push(label); continue; }
        if (entry?.status !== "open" || !entry.periods?.length) { unknown.push(label); continue; }
        const time = entry.periods.map(p => `${p.open}〜${p.close}`).join(" / ");
        if (!groups.has(time)) groups.set(time, []);
        groups.get(time).push(label);
    }
    const times = [...groups].map(([time, days]) => `${days.join("・")}：${time}`);
    if (unknown.length) times.push(`${unknown.join("・")}：未確認`);
    return { times: times.join("　") || "営業時間未確認", closed: closed.length ? `${closed.join("・")}曜定休` : unknown.length ? "定休日未確認" : "定休日なし" };
}

// displayShopsは、Firestoreからカフェ情報を読み込んで、画面に表示するための関数
async function displayShops() {
    try {
        // shopsコレクションのデータを取得する
        const snapshot = await getDocs(collection(db, "shops"));

        if (snapshot.empty) {
            shopList.textContent = "まだカフェが登録されていません。";
            return;
        }

        // 取得した店舗データから、重複しない地域の一覧を作る
        const areas = [...new Set(
            snapshot.docs.map(doc => doc.data().area).filter(Boolean)
        )];

        // 地域を選択肢に追加する
        areas.forEach(function (area) {
            const option = document.createElement("option");
            option.value = area;
            option.textContent = area;
            areaSelect.appendChild(option);
        });


        // 取得した店舗を1件ずつ表示する
        snapshot.forEach(function (shopDocument) {
            const shop = shopDocument.data();
            const card = window.document.createElement("article");

            addText(card, "h3", shop.name);
            addText(card, "p", `地域：${shop.area}`);
            const hoursSummary = summarizeHours(shop.openingHours);
            addInfo(card, "schedule", hoursSummary.times);
            addInfo(card, "block", hoursSummary.closed);
            addInfo(card, "bolt", `電源：${availability(shop.hasPower)}`);
            addInfo(card, "wifi", `Wi-Fi：${availability(shop.hasWifi)}`);
            const comment = document.createElement("p");
            comment.className = "shop-comment";
            comment.textContent = shop.comment || "";
            card.appendChild(comment);

            //-------------------------------------------------------------Youtubeの表示場所

            // 関連動画を表示するボタンと表示場所を作る
            const videoButton = document.createElement("button");
            videoButton.type = "button";
            videoButton.className = "video-toggle";
            videoButton.textContent = "関連動画";
            videoButton.setAttribute("aria-expanded", "false");

            const videoPanel = document.createElement("div");
            videoPanel.className = "video-panel";
            videoPanel.inert = true;
            const videoList = document.createElement("div");
            videoList.className = "video-list";
            videoPanel.appendChild(videoList);
            let videosLoaded = false;

            // 初めて開いたときだけ検索し、閉じても取得済みの動画を残す
            videoButton.addEventListener("click", async function () {
                if (videoPanel.classList.contains("is-open")) {
                    videoPanel.classList.remove("is-open");
                    videoPanel.inert = true;
                    videoButton.setAttribute("aria-expanded", "false");
                    return;
                }
                videoPanel.classList.add("is-open");
                videoPanel.inert = false;
                videoButton.setAttribute("aria-expanded", "true");
                if (videosLoaded) return;
                videoButton.disabled = true;
                videoList.textContent = "動画を検索しています…";

                try {
                    // 店名と地域名を使って関連動画を取得する
                    const videos = await searchVideos(shop.name, shop.area);
                    videosLoaded = true;

                    videoList.textContent = "";

                    if (videos.length === 0) {
                        videoList.textContent = "関連動画が見つかりませんでした。";
                        return;
                    }

                    // 取得した動画を1件ずつ表示する
                    videos.forEach(function (video) {
                        const link = document.createElement("a");
                        link.href = `https://www.youtube.com/watch?v=${encodeURIComponent(video.id.videoId)}`;
                        link.target = "_blank";
                        link.rel = "noopener noreferrer";
                        link.setAttribute("aria-label", `${video.snippet.title}（YouTubeで開く）`);

                        const thumbnail = document.createElement("img");
                        thumbnail.src = video.snippet.thumbnails.default.url;
                        thumbnail.alt = "";

                        link.appendChild(thumbnail);
                        videoList.appendChild(link);
                    });
                } catch (error) {
                    console.error("動画の取得エラー：", error);
                    videoList.textContent = "動画を表示できませんでした。";
                } finally {
                    // エラー時も、もう一度試せるようにする
                    videoButton.disabled = false;
                }
            });

            card.appendChild(videoButton);
            card.appendChild(videoPanel);

            //-------------------------------------------------------------Mapの表示場所

            // URLがある場合はGoogle Mapsへのリンクを作る
            if (shop.googleMapsUrl) {
                try {
                    const url = new URL(shop.googleMapsUrl);

                    if (url.protocol === "https:" || url.protocol === "http:") {
                        const link = window.document.createElement("a");
                        link.href = url.href;
                        link.target = "_blank";
                        link.rel = "noopener noreferrer";
                        link.className = "maps-card";
                        const mapText = document.createElement("span");
                        mapText.className = "maps-card-text";
                        const mapName = document.createElement("strong");
                        mapName.textContent = shop.name;
                        const mapArea = document.createElement("span");
                        mapArea.textContent = shop.area || "";
                        const mapLabel = document.createElement("span");
                        mapLabel.textContent = "Google Mapsで見る ↗";
                        mapText.append(mapName, mapArea, mapLabel);
                        const mapIcon = document.createElement("span");
                        mapIcon.className = "maps-card-image";
                        mapIcon.setAttribute("aria-hidden", "true");
                        const symbol = document.createElement("span");
                        symbol.className = "material-symbols-rounded";
                        symbol.textContent = "location_on";
                        mapIcon.appendChild(symbol);
                        link.append(mapText, mapIcon);
                        // ローカルのOGPサーバーから、Mapsリンクの情報を取得する
                        fetch(`http://127.0.0.1:3000/ogp?url=${encodeURIComponent(shop.googleMapsUrl)}`)
                            .then(response => {
                                if (!response.ok) throw new Error("OGP情報を取得できませんでした。");
                                return response.json();
                            })
                            .then(ogp => {
                                if (ogp.title) mapName.textContent = ogp.title;
                                if (ogp.description) mapArea.textContent = ogp.description;
                                if (ogp.image) {
                                    const image = document.createElement("img");
                                    image.src = ogp.image;
                                    image.alt = `${shop.name}の画像`;
                                    mapIcon.textContent = "";
                                    mapIcon.appendChild(image);
                                }
                            })
                            .catch(error => console.error("OGPエラー：", error));
                        card.insertBefore(link, videoButton);
                    }
                } catch (error) {
                    console.error("URLを確認してください：", error);
                }
            }
























            shopList.appendChild(card);
            // このカードがどの店舗のデータかを覚えておく
            card.shopData = shop;
        });
    } catch (error) {
        console.error("店舗の読み込みエラー：", error);
        shopList.textContent = "店舗情報を読み込めませんでした。";
    }
}

// ページを開いたときに店舗を読み込む
displayShops();


//-------------------------------------------------------------絞り込み
// 読み込んで一覧に並べたカフェから、選んだ条件に合うものを絞り込む関数
function filterShops() {
    const selectedArea = areaSelect.value;
    const selectedWifi = wifiSelect.value;
    const selectedPower = powerSelect.value;

    // 一覧の中のカフェカードを1件ずつ確認する
    const cards = shopList.querySelectorAll("article");

    cards.forEach(function (card) {
        const shop = card.shopData;

        // 「指定なし」なら条件を満たす。それ以外は値を比較する
        const matchesArea = !selectedArea || shop.area === selectedArea;
        const matchesWifi = !selectedWifi || shop.hasWifi === (selectedWifi === "true");
        const matchesPower = !selectedPower || shop.hasPower === (selectedPower === "true");

        // 3つすべてが一致したときだけ表示する
        card.hidden = !(matchesArea && matchesWifi && matchesPower);
    });
}

// 選択肢が変更されたら絞り込みを実行する
areaSelect.addEventListener("change", filterShops);
wifiSelect.addEventListener("change", filterShops);
powerSelect.addEventListener("change", filterShops);

// 「条件をクリア」を押したら3つの条件を初期状態に戻す
clearButton.addEventListener("click", function () {
    areaSelect.value = "";
    wifiSelect.value = "";
    powerSelect.value = "";
    filterShops();
});
