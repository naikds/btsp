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

// GASへキーとvalueを登録・上書き（POST）
async function saveValueByKey(key, value) {
    const normalizedKey = String(key ?? "").trim();
    if (!normalizedKey) {
        throw new Error("key が空です");
    }

    const serializedValue = typeof value === "string"
        ? value
        : JSON.stringify(value ?? "");

    // プリフライト（OPTIONS）を避けるため text/plain で送信
    const res = await fetch(GAS_URL, {
        method: "POST",
        headers: {
            "Content-Type": "text/plain;charset=utf-8"
        },
        body: JSON.stringify({
            key: normalizedKey,
            value: serializedValue,
            token: GAS_TOKEN
        })
    });

    if (!res.ok) {
        throw new Error(`HTTPエラー: ${res.status}`);
    }

    const data = await res.json();
    if (!data.ok) {
        throw new Error(data.error || "GAS登録エラー");
    }
    return data;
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

// JSON文字列（またはオブジェクト）をキー固定なしでそのままオブジェクト化
function parseJsonValue(rawValue) {
    if (rawValue === null || rawValue === undefined || rawValue === "") {
        return null;
    }

    if (typeof rawValue === "object") {
        return rawValue;
    }

    if (typeof rawValue !== "string") {
        return null;
    }

    try {
        const parsed = JSON.parse(rawValue);
        // プリミティブ値（数値・真偽値など）も含め、パースできたものをそのまま返す
        return parsed;
    } catch (err) {
        console.warn("JSONのパースに失敗しました:", err);
        return null;
    }
}

let lookupToastTimer = null;

function showLookupToast(text, type = "info", durationMs = 2500) {
    const el = document.getElementById("lookup-toast");
    if (!el) return;

    if (lookupToastTimer) {
        clearTimeout(lookupToastTimer);
        lookupToastTimer = null;
    }

    el.textContent = text;
    el.dataset.type = type;
    el.style.display = "block";

    lookupToastTimer = setTimeout(() => {
        el.style.display = "none";
        lookupToastTimer = null;
    }, durationMs);
}

//以下トースト用
{/* <div id="lookup-toast" style="display: none;"></div> */}

// #lookup-toast {
//     position: fixed;
//     top: 20px;
//     left: 50%;
//     transform: translateX(-50%);
//     z-index: 9999;
//     padding: 10px 18px;
//     border-radius: 8px;
//     background: rgba(30, 30, 30, 0.92);
//     color: #fff;
//     font-size: 14px;
//     box-shadow: 0 4px 12px rgba(0, 0, 0, 0.25);
//     pointer-events: none; /* 背後のボタン操作を邪魔しない */
// }

// #lookup-toast[data-type="found"] {
//     background: rgba(22, 101, 52, 0.95);
// }

// #lookup-toast[data-type="not-found"] {
//     background: rgba(30, 64, 175, 0.95);
// }

// #lookup-toast[data-type="error"] {
//     background: rgba(153, 27, 27, 0.95);
// }