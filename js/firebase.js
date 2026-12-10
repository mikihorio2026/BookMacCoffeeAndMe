// Firebaseから必要な機能を読み込む
import { initializeApp } from "https://www.gstatic.com/firebasejs/13.4.0/firebase-app.js";
import { getFirestore } from "https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js";
import { getAuth } from "https://www.gstatic.com/firebasejs/13.4.0/firebase-auth.js";

// config.local.js に書いた設定を使ってFirebaseを初期化する
const app = initializeApp(window.APP_CONFIG.firebase);

// Firestoreと認証機能を、他のJavaScriptから使えるようにする
export const db = getFirestore(app);
export const auth = getAuth(app);