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
            addText(card, "p", `Wi-Fi：${availability(shop.hasWifi)}`);
            addText(card, "p", `電源：${availability(shop.hasPower)}`);
            addText(card, "h4", "営業時間");

            // 曜日ごとの営業時間を表示する
            for (const [day, label] of Object.entries(dayNames)) {
                const hours = shop.openingHours?.[day];
                let text = "未確認";

                if (hours?.status === "closed") {
                    text = "定休日";
                } else if (hours?.status === "open") {
                    text = (hours.periods || [])
                        .map(period => `${period.open}〜${period.close}`)
                        .join(" / ") || "未確認";
                }

                addText(card, "p", `${label}：${text}`);
            }

            //-------------------------------------------------------------Youtubeの表示場所

            // 関連動画を表示するボタンと表示場所を作る
            const videoButton = document.createElement("button");
            videoButton.type = "button";
            videoButton.textContent = "関連動画を見る";

            const videoList = document.createElement("div");

            // ボタンを押したときに動画を検索する
            videoButton.addEventListener("click", async function () {
                videoButton.disabled = true;
                videoList.textContent = "動画を検索しています…";

                try {
                    // 店名と地域名を使って関連動画を取得する
                    const videos = await searchVideos(shop.name, shop.area);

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

                        const thumbnail = document.createElement("img");
                        thumbnail.src = video.snippet.thumbnails.default.url;
                        thumbnail.alt = "";

                        const title = document.createElement("p");
                        title.textContent = video.snippet.title;

                        const channel = document.createElement("p");
                        channel.textContent = video.snippet.channelTitle;

                        link.appendChild(thumbnail);
                        link.appendChild(title);
                        link.appendChild(channel);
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
            card.appendChild(videoList);

            //-------------------------------------------------------------Mapの表示場所

            // URLがある場合はGoogle Mapsへのリンクを作る
            if (shop.googleMapsUrl) {
                try {
                    const url = new URL(shop.googleMapsUrl);

                    if (url.protocol === "https:" || url.protocol === "http:") {
                        const link = window.document.createElement("a");
                        link.href = url.href;
                        link.textContent = "Google Mapsで見る";
                        link.target = "_blank";
                        link.rel = "noopener noreferrer";
                        card.appendChild(link);
                    }
                } catch (error) {
                    console.error("URLを確認してください：", error);
                }
            }

            addText(card, "p", `コメント：${shop.comment || ""}`);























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
