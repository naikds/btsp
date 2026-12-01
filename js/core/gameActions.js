function drawCard(targetZone) {
    state.selected = { type: null, id: null };

    if (state.zones.deck.length === 0) {
        alert('山札がありません！');
        return;
    }
    const cardId = state.zones.deck.shift();

    // 山札から引く際もフィールド（元々フィールドにいた扱いはないが安全のため）からの離脱チェック
    handleCardLeavingField(cardId);

    state.zones[targetZone].push(cardId);
    renderAll();
}

// --- カード移動の共通アクション ---
function moveCard(cardId, targetZone) {
    // フィールドにいたカードが別の場所（手札・トラッシュ・デッキなど）に移動する場合の離脱チェック
    const wasInField = state.zones.field1.includes(cardId) || state.zones.field2.includes(cardId);
    if (wasInField && (targetZone !== 'field1' && targetZone !== 'field2')) {
        handleCardLeavingField(cardId);
    }

    removeCardFromAllZones(cardId);

    state.zones[targetZone].push(cardId);

    state.selected = { type: null, id: null };
    renderAll();
}

// カードがフィールドから離れる、または別ゾーンへ移動するときの処理（コアとソウルコアの回収）
function handleCardLeavingField(cardId) {
    const card = findCardData(cardId);
    if (!card) return;

    if (card.core > 0) {
        state.core.reserve += card.core;
        card.core = 0;
    }

    // ソウルコアがこのカードに乗っていた場合、自動的にリザーブに戻す
    if (state.soulCore.location === cardId) {
        state.soulCore.location = 'reserve';
    }

    card.tapped = false;
    card.heavyTapped = false;
}


function moveAllTempCards(sourceZone, targetZone) {
    state.selected = { type: null, id: null };
    sourceZone.forEach(id => {
        handleCardLeavingField(id);
        targetZone.push(id);
    })
    sourceZone.length = 0;
    renderAll();
}

// --- コア増減ロジック ---
function setupCoreCounter(type) {
    //右クリックでcohiceの中身を配置
    document.getElementById(`zone-${type}`).addEventListener('pointerup', (e) => {
        e.preventDefault(); // ブラウザ標準の「名前を付けて保存」などのメニューを出さないようにする
        e.stopPropagation();
        if (state.core['choice'] > 0) {
            state.core[type] += state.core['choice'];
            state.core['choice'] = 0;
        }
        renderAll();
    });

    document.getElementById(`${type}-counter`).addEventListener('pointerup', (e) => {
        e.preventDefault();
        e.stopPropagation();
        if (state.core[type] > 0) {
            state.core[type]--;
            state.core['choice']++;
        }
        state.selected = { type: null, id: null };
        renderAll();
    });
}


function initGameElements() {
    //各ゾーンをクリア
    state.zones.deck = [];
    state.zones.hand = [];
    state.zones.field1 = [];
    state.zones.field2 = [];
    state.zones.temp = [];
    state.zones.free = [];
    state.zones.trash = [];
    state.zones.remove = [];

    // . コアとソウルコアの初期化
    state.core = {
        void:9999,
        choice: 0,
        reserve: 3,
        life: 5,
        trash: 0
    };
    state.soulCore = {
        location: 'reserve'
    };

    // 選択状態のクリア
    state.selected = { type: null, id: null };

    // 1. ソウルコアのDOMを最初に1回だけ作る
    if (!cachedSoulCoreElem) {
        cachedSoulCoreElem = document.createElement('div');
        cachedSoulCoreElem.id = 'soul-core';
        cachedSoulCoreElem.className = 'soul-core-elem';
        cachedSoulCoreElem.innerHTML = 'SOUL<br>CORE';
        cachedSoulCoreElem.addEventListener('pointerup', (e) => {
            e.stopPropagation();
            e.preventDefault();
            state.selected = { type: 'soul', id: null };
            renderAll();
        });
    }

    // 2. 40枚分のカードデータとDOMを生成する
    state.cards = [];
    state.cardConfigs.forEach(conf => {
        for (let i = 0; i < conf.count; i++) {
            const cardId = 'card-' + Math.random().toString(36).substr(2, 9);
            
            const cardData = {
                id: cardId,
                imgUrl: conf.imgUrl,
                core: 0,
                tapped: false,
                heavyTapped: false,
                lastTapTime: 0,
                element: null // ここにDOMを保持
            };

            // カードのDOMを生成してキャッシュ
            cardData.element = createCardElementOnce(cardData);
            state.cards.push(cardData);
            state.zones.deck.push(cardId);
        }
    });

 
    shuffleArray(state.zones.deck);
}

// ゾーン・コア・ソウルコア・選択状態を初期値に戻す（カード再生成はしない）
function resetBoardState() {
    state.zones.deck = [];
    state.zones.hand = [];
    state.zones.field1 = [];
    state.zones.field2 = [];
    state.zones.temp = [];
    state.zones.free = [];
    state.zones.trash = [];
    state.zones.remove = [];

    state.cards.forEach(card => {
        card.core = 0;
        card.tapped = false;
        card.heavyTapped = false;
        state.zones.deck.push(card.id);
    });

    shuffleArray(state.zones.deck);

    state.core = {
        void: 9999,
        choice: 0,
        reserve: 3,
        life: 5,
        trash: 0
    };
    state.soulCore = {
        location: 'reserve'
    };
    state.selected = { type: null, id: null };
}

// 初期4枚ドロー込みのゲーム開始（初回開始・リセット共通）
function startNewGame(initialHandCount = 4) {
    resetBoardState();
    renderAll();

    for (let i = 0; i < initialHandCount; i++) {
        drawCard('hand');
    }
}

// リフレッシュ処理（トラッシュ+1をリザーブへ、ソウルコア回収、フィールド回復、1ドロー）
function refreshTurn() {
    state.selected = { type: null, id: null };
    state.core.reserve += state.core.trash + 1;
    state.core.trash = 0;

    if (state.soulCore.location === 'trash') {
        state.soulCore.location = 'reserve';
    }

    const refreshFieldCards = (fieldArray) => {
        fieldArray.forEach(id => {
            const cardData = findCardData(id);
            if (!cardData) return;

            if (cardData.heavyTapped) {
                cardData.heavyTapped = false;
                cardData.tapped = true;
            } else if (cardData.tapped) {
                cardData.tapped = false;
            }
        });
    };

    refreshFieldCards(state.zones.field1);
    refreshFieldCards(state.zones.field2);

    drawCard('hand');
    renderAll();
}
