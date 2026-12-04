
// --- アプリケーションの状態（Single Source of Truth） ---
let state = {
    cardConfigs: [],       // デッキ構築時の設定
    cards: [],             // 生成された全カードデータのマスターリスト
    zones: {
        deck: [],              // 山札（カードIDの配列）
        hand: [],          // 手札（カードIDの配列）
        field1: [],         // フィールド（カードIDの配列）
        field2: [],         // フィールド（カードIDの配列）
        temp: [],          // めくり置き場（カードIDの配列）
        free: [],          // 一時置き場（カードIDの配列）
        trash: [],         // カードトラッシュ（カードデータの配列）
        remove: []         // 除外ゾーン（カードデータの配列）
    },
    core: {
        void: 9999,
        reserve: 3,
        life: 5,
        trash: 0,
        choice: 0
    },
    soulCore: {
        location: 'reserve', // 'reserve', 'trash', または カードID
    },
    selected: {
        type: null,          // 'card' または 'soul'
        id: null             // 選択されたカードID または null
    },
    modal: {
        mode: 'card-trash',  // 'card-trash' または 'remove'
        selectedId: null     // モーダル内で選択中のカードID
    },
    loadedImage: null
};

let sharedWindow = null; 
let sharedComplate = false;

// --- グローバルまたは状態オブジェクトにソウルコアのDOMを持たせる ---
let cachedSoulCoreElem = null;

//カードのドラック用
let isDragging = false;
let hasMovedToDrag = false;
let dragStartX = 0;
let dragStartY = 0;
let dragDataSnap = null;

// 長押しガイド用
let longPressTimer = null;
let isLongPressActive = false;


// --- カード検索ヘルパー ---
function findCardData(id) {
    return state.cards.find(c => c.id === id);
}

function shuffleArray(array) {
    for (let i = array.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [array[i], array[j]] = [array[j], array[i]];
    }
}

// カードの現在のゾーンを調べるヘルパー
function getCurrentZoneName(cardId){
    for (const [zoneName, array] of Object.entries(state.zones)) {
        if (array.includes(cardId)) return zoneName;
    }
    return null;
}

function removeCardFromAllZones(cardId) {
    Object.keys(state.zones).forEach(zoneName => {
        state.zones[zoneName] = state.zones[zoneName].filter(id => id !== cardId);
    });
}
