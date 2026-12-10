// firebase.js からFirestoreの接続先を読み込む
import { db } from "./firebase.js";

// Firestoreでデータを保存するための機能を読み込む
import {
    collection,      // 保存先のコレクションを指定する
    addDoc,          // 新しいデータを追加する
    serverTimestamp,  // Firebase側の現在日時を記録する
    onSnapshot, // Firestoreのデータの変更を見守る
    doc,       // 特定の店舗データを指定する
    deleteDoc,  // 指定したデータを削除する
    updateDoc // 既存のデータを更新する
} from "https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js";

import { auth } from "./firebase.js";
import {
    GoogleAuthProvider,
    signInWithPopup,
    onAuthStateChanged
} from "https://www.gstatic.com/firebasejs/13.4.0/firebase-auth.js";

const loginButton = document.getElementById("login");
const loginStatus = document.getElementById("login-status");

// Googleアカウントでログインする
loginButton.addEventListener("click", async function () {
    const provider = new GoogleAuthProvider();

    try {
        await signInWithPopup(auth, provider);
    } catch (error) {
        console.error("ログインエラー：", error);
        loginStatus.textContent = "ログインできませんでした。";
    }
});

// ログイン状態に合わせて表示を変える
onAuthStateChanged(auth, function (user) {
    if (user) {
        loginStatus.textContent = `${user.displayName} でログイン中`;
    } else {
        loginStatus.textContent = "ログインしていません";
    }
});

//------------------------------------------------------------------------------------入力値の取得

// HTMLの店舗登録フォームを取得する
const shopForm = document.getElementById("shop-form");

// 編集中の店舗ID。新規登録のときは null
let editingShopId = null;

// Wi-Fiと電源のセレクトボックスで選んだ文字を、保存用の値に変換する関数
function toBoolean(value) {
    // "true" が選ばれたら、真偽値の true（あり）を返す
    if (value === "true") return true;

    // "false" が選ばれたら、真偽値の false（なし）を返す
    if (value === "false") return false;

    // それ以外は null（未確認）を返す
    return null;
}

// フォームの「保存する」ボタンが押されたときに実行する
shopForm.addEventListener("submit", async function (event) {
    // フォーム送信時のページ再読み込みを止める
    event.preventDefault();

    // ログインしていなければ、保存せずに処理を終える
    if (!auth.currentUser) {
        alert("先にGoogleでログインしてください。");
        return;
    }

    // HTMLの入力欄から、それぞれの値を取得する
    // .value は入力された値、.trim() は前後の空白を取り除く
    const name = document.getElementById("shop-name").value.trim();
    const area = document.getElementById("shop-area").value.trim();

    // Wi-Fiと電源の値を true / false / null に変換する
    const hasWifi = toBoolean(document.getElementById("shop-wifi").value);
    const hasPower = toBoolean(document.getElementById("shop-power").value);

    const googleMapsUrl = document.getElementById("shop-maps").value.trim();
    const comment = document.getElementById("shop-comment").value.trim();
    const verifiedDate = document.getElementById("shop-verified").value;

    // 保存するときの曜日名と、HTMLのidに使った曜日名を対応させる
    const days = {
        mon: "monday",
        tue: "tuesday",
        wed: "wednesday",
        thu: "thursday",
        fri: "friday",
        sat: "saturday",
        sun: "sunday"
    };

    // 曜日ごとの営業時間を入れる空のオブジェクトを用意する
    const openingHours = {};

    // 月曜日から日曜日まで、同じ処理を繰り返す
    for (const [day, inputName] of Object.entries(days)) {
        // その曜日の営業状況・開店時刻・閉店時刻を取得する
        const status = document.getElementById(`${inputName}-status`).value;
        const open = document.getElementById(`${inputName}-open`).value;
        const close = document.getElementById(`${inputName}-close`).value;

        // 「営業」なのに時刻が足りなければ、保存せず処理を終える
        if (status === "open" && (!open || !close)) {
            alert("「営業」を選んだ曜日の開店・閉店時刻を入力してください。");
            return;
        }

        // 営業日なら時刻を配列に入れ、定休日・未確認なら空の配列にする
        openingHours[day] = {
            status: status,
            periods: status === "open" ? [{ open: open, close: close }] : []
        };
    }

//-------------------------------------------------------------------------------------1店舗分にまとめる

    // 取得した値を、1店舗分のデータとしてまとめる
    const shop = {
        name: name,                    // 店名
        area: area,                    // 地域名
        hasWifi: hasWifi,              // Wi-Fi
        hasPower: hasPower,            // 電源
        openingHours: openingHours,    // 曜日ごとの営業時間
        googleMapsUrl: googleMapsUrl,  // Google MapsのURL
        comment: comment,              // コメント

        // 最終確認日があれば日本時間の午前0時として保存し、なければnull
        verifiedAt: verifiedDate
            ? new Date(`${verifiedDate}T00:00:00+09:00`)
            : null,

        // 更新日時をFirebase側の時刻で記録する
        updatedAt: serverTimestamp()
    };

    try {
        // 新規登録か編集かに応じて、Firestoreに保存する
        if (editingShopId) {
            // 編集中の店舗IDを使い、既存のデータを更新する
            await updateDoc(doc(db, "shops", editingShopId), shop);
        } else {
            // 新規登録のときだけ、登録日時を追加する
            shop.createdAt = serverTimestamp();
            await addDoc(collection(db, "shops"), shop);
        }

        // 次の保存は新規登録として扱う
        editingShopId = null;

        // 保存できたらメッセージを表示し、フォームを空に戻す
        alert("店舗を保存しました！");
        shopForm.reset();
    } catch (error) {
        // 保存に失敗した場合は、原因をコンソールに表示する
        console.error("保存エラー：", error);
        alert("保存できませんでした。コンソールを確認してください。");
    }
});

//------------------------------------------------------------------------------------管理画面に一覧を表示

// 管理画面でカフェ一覧を表示する場所
const adminShopList = document.getElementById("admin-shop-list");

// shopsコレクションの変更を見守る
onSnapshot(collection(db, "shops"), function (snapshot) {
    // 前に表示した一覧を消す
    adminShopList.textContent = "";

    if (snapshot.empty) {
        adminShopList.textContent = "まだカフェが登録されていません。";
        return;
    }

    // 店舗を1件ずつ一覧に追加する
    snapshot.forEach(function (shopDocument) {
        const shop = shopDocument.data();

        // 1店舗分の行を作る
        const item = document.createElement("div");
        item.textContent = `${shop.name}（${shop.area}）`;

        // 編集ボタンを作る
        const editButton = document.createElement("button");
        editButton.type = "button";
        editButton.textContent = "編集";

        editButton.addEventListener("click", function () {
            // どの店舗を編集中か覚えておく
            editingShopId = shopDocument.id;

            // 保存済みの内容をフォームに入れる
            document.getElementById("shop-name").value = shop.name || "";
            document.getElementById("shop-area").value = shop.area || "";
            document.getElementById("shop-wifi").value =
                shop.hasWifi === null ? "" : String(shop.hasWifi);
            document.getElementById("shop-power").value =
                shop.hasPower === null ? "" : String(shop.hasPower);
            document.getElementById("shop-maps").value = shop.googleMapsUrl || "";
            document.getElementById("shop-comment").value = shop.comment || "";

            // 曜日名とフォームのidを対応させる
            const days = {
                mon: "monday",
                tue: "tuesday",
                wed: "wednesday",
                thu: "thursday",
                fri: "friday",
                sat: "saturday",
                sun: "sunday"
            };

            // 保存済みの営業時間を各曜日に入れる
            for (const [day, inputName] of Object.entries(days)) {
                const hours = shop.openingHours?.[day];
                document.getElementById(`${inputName}-status`).value =
                    hours?.status || "unknown";
                document.getElementById(`${inputName}-open`).value =
                    hours?.periods?.[0]?.open || "";
                document.getElementById(`${inputName}-close`).value =
                    hours?.periods?.[0]?.close || "";
            }

            // 最終確認日を日本時間の日付にしてフォームに入れる
            const verifiedDate = shop.verifiedAt?.toDate();
            document.getElementById("shop-verified").value = verifiedDate
                ? new Intl.DateTimeFormat("sv-SE", {
                    timeZone: "Asia/Tokyo",
                    year: "numeric",
                    month: "2-digit",
                    day: "2-digit"
                }).format(verifiedDate)
                : "";

            // フォームまで移動する
            shopForm.scrollIntoView({ behavior: "smooth" });
        });

        item.appendChild(editButton);

        // 削除ボタンを作る
        const deleteButton = document.createElement("button");
        deleteButton.type = "button";
        deleteButton.textContent = "削除";

        // 押されたら確認し、OKの場合だけ削除する
        deleteButton.addEventListener("click", async function () {
            const confirmed = confirm(`${shop.name} を削除しますか？`);

            if (!confirmed) return;

            try {
                // shopDocument.id は、この店舗のFirestore上のID
                await deleteDoc(doc(db, "shops", shopDocument.id));
            } catch (error) {
                console.error("削除エラー：", error);
                alert("削除できませんでした。");
            }
        });

        // 店舗の行に削除ボタンを追加する
        item.appendChild(deleteButton);

        adminShopList.appendChild(item);
    });
}, function (error) {
    console.error("店舗一覧の読み込みエラー：", error);
    adminShopList.textContent = "店舗一覧を読み込めませんでした。";
});


//------------------------------------------------------------------------------------新規登録
// 「新しく登録する」ボタンを押したとき
document.getElementById("add-shop").addEventListener("click", function () {
  // 編集中の店舗を解除し、フォームを空に戻す
  editingShopId = null;
  shopForm.reset();

  // 入力フォームまで移動する
  shopForm.scrollIntoView({ behavior: "smooth" });
});