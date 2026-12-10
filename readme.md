# 制作アプリのタイトル
本とMacとコーヒーと私

## 制作アプリの説明（40文字程度）

## 工夫した点、こだわった点
```javascript
{
  name: "カフェの名前",
  area: "福岡",
  hasWifi: true,
  hasPower: null,
  googleMapsUrl: "https://maps.google.com/...",
  websiteUrl: "",
  comment: "静かに読書を楽しめる",
  verifiedAt: null
}
```
## 次回トライしたこと（または機能）

## 備考（感想、シェアしたいこと等なんでも）

### Firebaseの接続

- `js/config.local.js`：Firebaseの設定値を保存する。Gitには含めない。
- `js/firebase.js`：設定値を使ってFirebaseを初期化し、Firestoreと認証機能をほかのJavaScriptで使えるようにする。
- `js/admin.js`：管理画面で店舗情報を登録・編集する。
- `js/script.js`：閲覧画面で店舗情報を表示・検索する。

`firebase.js` の `getFirestore(app)` は、初期化したFirebaseアプリのFirestoreを使うための指定。

### フォームを保存する流れ

ページを開く → 入力する → 保存ボタンを押す → 入力値を取得する → Firestoreに保存する。

入力値を取得する処理は `addEventListener("submit", ...)` の中に書く。保存ボタンが押されたときに取得することで、その時点の入力内容を使える。

### addTextとcard

渡した順番で対応する。

関数を作るときに、受け取る順番をこう決めている。

```js
function addText(parent, tagName, text) {
```

`parent`、`tagName`、`text` は、関数に渡された値を関数の中で使うための仮の名前（引数）です。

呼び出すときに：

```js
addText(card, "h3", shop.name);
```

と書くと、順番にこう対応する。

```text
parent  ← card               入れる場所
tagName ← "h3"               作る要素の種類
text    ← shop.name          Firestoreから取得した店名
```

`parent` などの名前で判断しているのではなく、左から何番目かで渡される。

`shop` はFirestoreから取得した1店舗分のデータで、`shop.name` はその中の店名。店舗ごとに異なる名前が表示される。

`card` は、少し下のこのコードで作っている。

```js
const card = window.document.createElement("article");
```

これは、カフェ1件分をまとめるための `<article>` という箱を作り、`card` という変数に入れている。

そのあと `addText` で店名や地域を `card` の中に入れて、最後にここで一覧に追加する。

```js
shopList.appendChild(card);
```

つまり、流れはこう。

```text
card（カフェ1件分の箱）を作る
  ↓
箱の中に店名や地域を入れる
  ↓
完成した箱をカフェ一覧に追加する
```

### Firestoreの書き込み権限を確認する

ルール プレイグラウンドを使い、店舗の新規作成を許可する人・拒否する人を確認する。シミュレーションなので、実際の店舗データは作成されない。

#### 共通の準備

1. Firebaseコンソールで「Firestore」→「ルール」を開き、「ルール プレイグラウンド」を開く。
2. 「シミュレーション タイプ」で `create` を選ぶ。
3. 「ロケーション」の入力欄に `shops/test` と入力する。

#### 1. ログインしていない人

1. 「認証済み」をオフにして「実行」を押す。
2. 「シミュレートされた書き込みが拒否されました」と表示されれば成功。

#### 2. 管理者以外のログインユーザー

1. 「認証済み」をオンにする。
2. 「Firebase UID」に管理者とは違う文字（例：`test-user`）を入力する。
3. 「実行」を押し、書き込みが拒否されれば成功。

#### 3. 管理者

1. 「認証済み」をオンにしたまま、「Firebase UID」に管理者のUIDを入力する。
2. 「実行」を押し、書き込みが許可されれば成功。

管理者のUIDはFirebaseコンソールの「Authentication」→「ユーザー」で確認できる。今回の確認は `shops/test` に対する作成のシミュレーションで、編集・削除やほかの場所すべてを検証したものではない。
