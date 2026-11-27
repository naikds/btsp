const GAS_URL = "https://script.google.com/macros/s/AKfycbzHvs8MxOMLQiIk6q3U0DtSBfR2UdSxgQR-VW7Q26XTjhtqRzr37H38gDI6YfqMRDy0/exec";
// GAS側で API_TOKEN を設定している場合はここにも入れる（未設定なら ""）
const GAS_TOKEN = "";

// File（または Blob）から SHA-256 の16進数文字列（64文字）を生成
async function calcSha256Hex(file) {
    const buffer = await file.arrayBuffer();
    const hashBuffer = await crypto.subtle.digest("SHA-256", buffer);
    const bytes = new Uint8Array(hashBuffer);
    return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

// GASへキーを照会
async function fetchValueByKey(key) {
    const url = new URL(GAS_URL);
    url.searchParams.set("key", key);
    if (GAS_TOKEN) {
        url.searchParams.set("token", GAS_TOKEN);
    }

    const res = await fetch(url.toString(), { method: "GET" });
    if (!res.ok) {
        throw new Error(`HTTPエラー: ${res.status}`);
    }
    return await res.json();
}

// DataURL から HTMLImageElement を読み込むヘルパー
function loadImageFromDataUrl(dataUrl) {
    return new Promise((resolve, reject) => {
        const img = new Image();
        img.onload = () => resolve(img);
        img.onerror = () => reject(new Error("画像の読み込みに失敗しました"));
        img.src = dataUrl;
    });
}

// FileReader を Promise 化するヘルパー
function readFileAsDataUrl(file) {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = (e) => resolve(e.target.result);
        reader.onerror = () => reject(new Error("ファイルの読み込みに失敗しました"));
        reader.readAsDataURL(file);
    });
}