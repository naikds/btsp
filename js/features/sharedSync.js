// --- 画面共有ウィンドウ連携 ---
document.getElementById('shared-btn')?.addEventListener('pointerup', () => {
    sharedWindow = window.open('shared.html', 'sharedView');
});

// 子ウィンドウから「準備できたよ！」と呼ばれる関数
window.onChildReady = function () {
    console.log("子から準備完了の合図を受け取りました！初期データを送ります。");

    if (sharedWindow && !sharedWindow.closed) {
        initShared();
    }
};

function sendToShared() {
    // ウィンドウが存在して、かつ閉じられていない時だけ送る
    if (sharedWindow && !sharedWindow.closed) {
        if (!sharedComplate) {
            initShared();
        }
        let sendData = {
            zones: {
                deck: state.zones.deck,              // 山札（カードIDの配列）
                hand: state.zones.hand,              // 手札（カードIDの配列）
                field1: state.zones.field1,          // フィールド（カードIDの配列）
                field2: state.zones.field2,          // フィールド（カードIDの配列）
                temp: state.zones.temp,              // めくり置き場（カードIDの配列）
                free: state.zones.free,               // 一時置き場（カードIDの配列）
                trash: state.zones.trash,         // カードトラッシュ（カードデータの配列）
                remove: state.zones.remove         // 除外ゾーン（カードデータの配列）
            },
            core: {
                void: state.core.void,
                reserve: state.core.reserve,
                life: state.core.life,
                trash: state.core.trash,
                choice: state.core.choice
            },
            soulCore: {
                location: state.soulCore.location,   // 'reserve', 'trash', または カードID
            },
            modal: {
                mode: 'card-trash',                  // 'card-trash' または 'remove'
                selectedId: null                     // モーダル内で選択中のカードID
            },
            cards: state.cards.map(x => ({
                id: x.id,
                core: x.core,
                tapped: x.tapped,
                heavyTapped: x.heavyTapped
            })),
            handCount: state.zones.hand.length
        };

        sharedWindow.updateSharedBoard(sendData);
    }
}

function initShared() {
    const clone_cards = [];
    state.cards.forEach(card => {
        const c_card = {
            id: card.id,
            imgUrl: card.imgUrl,
        };
        clone_cards.push(c_card);
    });
    sharedComplate = true;
    sharedWindow.initSharedBoard(clone_cards);
}

function showSharedPreviewModal(imgUrl) {
    if (sharedWindow && !sharedWindow.closed && typeof sharedWindow.showPreviewModal === 'function') {
        sharedWindow.showPreviewModal(imgUrl);
    }
}

function closeSharedPreviewModal() {
    if (sharedWindow && !sharedWindow.closed && typeof sharedWindow.closePreviewModal === 'function') {
        sharedWindow.closePreviewModal();
    }
}