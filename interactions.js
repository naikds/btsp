// --- ドラッグ＆ドロップ風 クリック移動ゾーンの定義 ---
const dropZones = [
    { elem: document.getElementById('zone-hand'), zoneName: 'hand' },
    { elem: document.getElementById('zone-field1'), zoneName: 'field1' },
    { elem: document.getElementById('zone-field2'), zoneName: 'field2' },
    { elem: document.getElementById('zone-temp'), zoneName: 'temp' },
    { elem: document.getElementById('zone-free'), zoneName: 'free' },
    { elem: document.getElementById('zone-reserve'), zoneName: 'soul-reserve' },
    { elem: document.getElementById('zone-trash'), zoneName: 'soul-trash' },
    { elem: document.getElementById('zone-card-trash'), zoneName: 'card-trash' },
    { elem: document.getElementById('zone-remove'), zoneName: 'remove' }
];

document.getElementById('back-btn').addEventListener('pointerup', () => {
    document.getElementById('setup-container').style.display = 'block';
    document.getElementById('playmat').style.display = 'none';
});

//共有画面系
document.getElementById('shared-btn').addEventListener('pointerup', () => {
    sharedWindow = window.open('shared.html', 'sharedView');
});

// ② 子ウィンドウから「準備できたよ！」と呼ばれる関数
window.onChildReady = function () {
    console.log("子から準備完了の合図を受け取りました！初期データを送ります。");

    // 準備ができた瞬間に、初期データを安全に送る
    if (sharedWindow && !sharedWindow.closed) {
        const clone_cards = [];
        state.cards.forEach(card => {
            const c_card = {
                id: card.id,
                imgUrl: card.imgUrl,
            }
            clone_cards.push(c_card);
        });
        sharedWindow.initSharedBoard(clone_cards);
    }
};

['void', 'reserve', 'life', 'trash'].forEach(setupCoreCounter);

document.addEventListener('pointermove', (e) => {
    e.preventDefault();
    if (!isDragging) return;

    if (isLongPressActive && dragDataSnap?.imgWrapper) {
        showInnerZoneGuide(dragDataSnap.imgWrapper, INNER_ZONE_PADDING);
    }

    // カードの向きに依存しない縦長基準の矩形を取得
    const baseRect = getPortraitBaseRect(dragDataSnap.imgWrapper);
    if (!baseRect) return;

    const cursorX = e.clientX;
    const cursorY = e.clientY;

    // カードの周囲に設ける「空間（余白）」の幅(px)
    const padding = INNER_ZONE_PADDING;

    // 内側空間（縦長カード＋指定の余白）の境界値
    const innerLeft = baseRect.left - padding;
    const innerRight = baseRect.right + padding;
    const innerTop = baseRect.top - padding;
    const innerBottom = baseRect.bottom + padding;

    // 空間の外に出ているかどうかの判定（カード移動モード）
    const isOutsideSpace = cursorX < innerLeft || cursorX > innerRight || cursorY < innerTop || cursorY > innerBottom;

    let dragCardData = dragDataSnap.cardData;

if (isOutsideSpace) {
        hasMovedToDrag = true;
        hideInnerZoneGuide();
        showDragGhost(dragDataSnap.imgWrapper, cursorX, cursorY);
        moveDragGhost(cursorX, cursorY);

        pendingDropZoneName = null;
        let nextHighlightElem = null;

        const elementUnderCursor = document.elementFromPoint(cursorX, cursorY);
        if (elementUnderCursor) {
            const targetDropZone = dropZones.find(zone => zone.elem.contains(elementUnderCursor));
            if (targetDropZone) {
                const zName = targetDropZone.zoneName;
                const currentZone = getCurrentZoneName(dragCardData.id);
                const isValidMoveTarget =
                    zName !== currentZone &&
                    zName !== 'soul-reserve' &&
                    zName !== 'soul-trash';

                if (isValidMoveTarget) {
                    pendingDropZoneName = zName;
                    nextHighlightElem = targetDropZone.elem;
                }
            }
        }

        setHighlightedDropZone(nextHighlightElem);
        return;
    }

    // 内側空間に戻った場合はゴースト・移動候補・ハイライトをクリア
    pendingDropZoneName = null;
    clearHighlightedDropZone();
    hideDragGhost();

    // 移動前のフィールドと違う場合は元の状態を引き継いで変化させない
    if (dragDataSnap.zone !== getCurrentZoneName(dragCardData.id)) {
        return;
    }

    // --- ここからは「空間内」にいる場合の判定 ---
    const isInField = state.zones.field1.includes(dragCardData.id) || state.zones.field2.includes(dragCardData.id);
    if (!isInField) return; // フィールド外のカードは状態変化させない

    // 縦長基準の中心からの相対位置
    const dx = cursorX - baseRect.centerX;
    const dy = cursorY - baseRect.centerY;

    let changed = false;

    // 空間内の右側 ➔ 疲労
    if (dx > baseRect.width / 3 && Math.abs(dy) < baseRect.height / 2) {
        if (!dragCardData.tapped || dragCardData.heavyTapped) {
            dragCardData.tapped = true;
            dragCardData.heavyTapped = false;
            changed = true;
        }
    }
    // 空間内の下側 ➔ 重疲労
    else if (dy > baseRect.height / 3 && Math.abs(dx) < baseRect.width / 2) {
        if (dragCardData.tapped || !dragCardData.heavyTapped) {
            dragCardData.tapped = false;
            dragCardData.heavyTapped = true;
            changed = true;
        }
    }
    // 空間内の上側 ➔ 回復
    else if (dy < -baseRect.height / 3 && Math.abs(dx) < baseRect.width / 2) {
        if (dragCardData.tapped || dragCardData.heavyTapped) {
            dragCardData.tapped = false;
            dragCardData.heavyTapped = false;
            changed = true;
        }
    }

    if (changed) {
        renderAll();
    }
});

document.addEventListener('pointerup', (e) => {
    //e.stopPropagation();
    e.preventDefault();
    cancelLongPressTimer();
    hideDragGhost();
    clearHighlightedDropZone();

    if (isDragging) {
        e.stopImmediatePropagation();

        let dragCardData = dragDataSnap.cardData;

        const deltaX = Math.abs(e.clientX - dragStartX);
        const deltaY = Math.abs(e.clientY - dragStartY);

        // ほとんど動かさずに離した場合は単一タップ（選択 / コア操作）
        if (deltaX < 5 && deltaY < 5) {
            const isInField = state.zones.field1.includes(dragCardData.id) || state.zones.field2.includes(dragCardData.id);
            if (state.selected.type === 'soul' && isInField) {
                state.soulCore.location = dragCardData.id;
                state.selected = { type: null, id: null };
                renderAll();
            } else if (state.core['choice'] > 0 && isInField) {
                dragCardData.core += state.core['choice'];
                state.core['choice'] = 0;
                renderAll();
            } else {
                state.selected = { type: 'card', id: dragCardData.id };
                renderAll();
            }
        } else if (hasMovedToDrag) {
            if (!['field1', 'field2'].includes(getCurrentZoneName(dragCardData.id))) {
                handleCardLeavingField(dragCardData.id);
                renderAll();
            }
        }

        try {
            e.target.releasePointerCapture(e.pointerId);
        } catch (err) {
            // キャプチャがすでに切れている場合のエラー対策
        }

        const dropZoneToCommit = pendingDropZoneName;
        pendingDropZoneName = null;
        clearHighlightedDropZone();
        hideDragGhost();

        if (hasMovedToDrag && dropZoneToCommit && dragDataSnap?.cardData) {
            const dragCardData = dragDataSnap.cardData;
            const currentZone = getCurrentZoneName(dragCardData.id);

            if (dropZoneToCommit !== currentZone) {
                if (dropZoneToCommit === 'card-trash') {
                    moveCard(dragCardData.id, 'trash');
                } else if (dropZoneToCommit === 'remove') {
                    moveCard(dragCardData.id, 'remove');
                } else if (dropZoneToCommit !== 'soul-reserve' && dropZoneToCommit !== 'soul-trash') {
                    moveCard(dragCardData.id, dropZoneToCommit);
                }
            }
        }
    }

    isDragging = false;
    hasMovedToDrag = false;
    dragDataSnap = null;
}, true);

document.addEventListener('pointercancel', (e) => {
    e.preventDefault();
    cancelLongPressTimer();
    endingDropZoneName = null;
    hideDragGhost();
    clearHighlightedDropZone();

    try {
        e.target.releasePointerCapture(e.pointerId);
    } catch (err) {
        // キャプチャがすでに切れている場合のエラー対策
    }
    isDragging = false;
    hasMovedToDrag = false;
    dragDataSnap = null;
});

document.getElementById('reset-game-btn').addEventListener('pointerup', (e) => {
    e.preventDefault();

    // 1. 各ゾーンをクリアして、全カードを再び山札（deck）に戻す
    state.zones.deck = [];
    state.zones.hand = [];
    state.zones.field1 = [];
    state.zones.field2 = [];
    state.zones.temp = [];
    state.zones.free = [];
    state.zones.trash = [];
    state.zones.remove = [];

    // マスターリストから全カードIDを山札に再登録
    state.cards.forEach(card => {
        // カードのコアやタップ状態もリセット
        card.core = 0;
        card.tapped = false;
        card.heavyTapped = false;
        state.zones.deck.push(card.id);
    });

    // 2. 山札をもう一度バラバラにする（最初の並び替え）
    shuffleArray(state.zones.deck);

    // 3. コアとソウルコアの初期化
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

    // 4. 選択状態のクリア
    state.selected = { type: null, id: null };

    // 5. 再描画
    renderAll();

    // 6. 初期手札（4枚）を配る
    for (let i = 0; i < 4; i++) {
        drawCard('hand');
    }
});

const actionBtn = document.querySelectorAll('[data-act]');
actionBtn.forEach(button => {
    switch (button.dataset.act) {
        case "draw":
            button.addEventListener('pointerup', () => drawCard('hand'));
            break;
        case "flip":
            button.addEventListener('pointerup', () => drawCard('temp'));
            break;
        case "deck-to-bottom":
            button.addEventListener('pointerup', () => {
                if (state.selected.type !== 'card') {
                    alert('山札の下へ送るカードを選択してください！');
                    return;
                }
                moveCard(state.selected.id, 'deck');
            });
            break;
        case "refresh":
            button.addEventListener('pointerup', () => {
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
                            // 重疲労 → 疲労へ1段階戻る
                            cardData.heavyTapped = false;
                            cardData.tapped = true;
                        } else if (cardData.tapped) {
                            // 疲労 → 回復
                            cardData.tapped = false;
                        }
                    });
                };
                refreshFieldCards(state.zones.field1);
                refreshFieldCards(state.zones.field2);

                drawCard('hand');

                renderAll();
            });
            break;
    }
});

// --- ゾーンごとの一括操作ボタン ---
document.getElementById('temp-to-hand-btn').addEventListener('pointerup', () => {
    moveAllTempCards(state.zones.temp, state.zones.hand);
});

document.getElementById('temp-to-trash-btn').addEventListener('pointerup', () => {
    moveAllTempCards(state.zones.temp, state.zones.trash);
});

document.getElementById('temp-to-bottom-btn').addEventListener('pointerup', () => {
    moveAllTempCards(state.zones.temp, state.zones.deck);
});

document.getElementById('free-to-trash-btn').addEventListener('pointerup', () => {
    moveAllTempCards(state.zones.free, state.zones.trash);
});

document.getElementById('free-to-bottom-btn').addEventListener('pointerup', () => {
    moveAllTempCards(state.zones.free, state.zones.deck);
});




dropZones.forEach(zone => {
    zone.elem.addEventListener('pointerup', (e) => {
        e.preventDefault();
        const isBackground = (
            e.target === zone.elem ||
            e.target.classList.contains('zone-title') ||
            e.target.id.includes('content') ||
            e.target.id.includes('holder') ||
            e.target.id.includes('container')
        );

        if (!isBackground) return;

        if (zone.zoneName === 'card-trash' || zone.zoneName === 'remove') {
            if (state.selected.type === 'card') {
                moveCard(state.selected.id, zone.zoneName === 'card-trash' ? 'trash' : 'remove');
            } else {
                openModal(zone.zoneName);
            }
            return;
        }

        if (zone.zoneName === 'soul-reserve' || zone.zoneName === 'soul-trash') {
            if (state.selected.type === 'soul') {
                state.soulCore.location = (zone.zoneName === 'soul-reserve') ? 'reserve' : 'trash';
                state.selected = { type: null, id: null };
                renderAll();
            }
            return;
        }

        if (state.selected.type === 'card') {
            moveCard(state.selected.id, zone.zoneName);
        }
    });
});



// 状態が変わったときにカードの見た目だけを更新する関数
function updateCardStateVisual(cardData, isInField) {
    const card = cardData.element;

    // tapped, in-field, selected の切り替え
    if (cardData.tapped && isInField) card.classList.add('tapped');
    else card.classList.remove('tapped');

    //重疲労の場合はタップより優先される
    if (cardData.heavyTapped && isInField) card.classList.add('heavy-tapped');
    else card.classList.remove('heavy-tapped');

    if (isInField) card.classList.add('in-field');
    else card.classList.remove('in-field');

    if (state.selected.type === 'card' && state.selected.id === cardData.id) {
        card.classList.add('selected');
    } else {
        card.classList.remove('selected');
    }

    // コアバッジのテキスト更新
    const coreBadgeSpan = card.querySelector('.core-badge span');
    if (coreBadgeSpan) {
        let coreText = `C:${cardData.core}`;
        if (state.soulCore.location === cardData.id) {
            coreText += `<span class="soul-core-badge">+1</span>`;
        }
        coreBadgeSpan.innerHTML = coreText;
    }
}


document.getElementById('card-preview-modal').addEventListener('pointerup', (e) => {
    const previewImg = document.getElementById('card-preview-modal');
    previewImg.style.display = 'none';

    if (sharedWindow && !sharedWindow.closed) {
        sharedWindow.closePreviewModal();
    }
});


// --- モーダル関連（トラッシュ・除外ゾーン一覧） ---
function openModal(mode) {
    state.modal.mode = mode;
    state.modal.selectedId = null;
    document.getElementById('list-modal').style.display = 'flex';
    renderModal();
}

function closeModal() {
    document.getElementById('list-modal').style.display = 'none';
}

document.getElementById('close-modal-btn').addEventListener('pointerup', closeModal);

function updateModalToolbarState() {
    const hasSelection = state.modal.selectedId !== null;
    document.getElementById('modal-to-hand-btn').disabled = !hasSelection;
    document.getElementById('modal-to-field-btn').disabled = !hasSelection;
    document.getElementById('modal-to-deck-btn').disabled = !hasSelection;
    document.getElementById('modal-to-free-btn').disabled = !hasSelection;

    const statusText = document.getElementById('modal-selection-status');
    if (hasSelection) {
        statusText.innerText = 'カード選択中 (上のボタンで移動先を選択)';
        statusText.style.color = '#4CAF50';
    } else {
        statusText.innerText = 'カードを選択してください';
        statusText.style.color = '#ffeb3b';
    }
}

// モーダルからの移動ボタン
document.getElementById('modal-to-hand-btn').addEventListener('pointerup', () => moveCardFromModal('hand'));
document.getElementById('modal-to-field-btn').addEventListener('pointerup', () => moveCardFromModal('field1'));
document.getElementById('modal-to-deck-btn').addEventListener('pointerup', () => moveCardFromModal('deck'));
document.getElementById('modal-to-free-btn').addEventListener('pointerup', () => moveCardFromModal('free'));

function moveCardFromModal(targetZone) {
    const cardId = state.modal.selectedId;
    if (!cardId) return;

    handleCardLeavingField(cardId);

    const sourceList = (state.modal.mode === 'card-trash') ? state.zones.trash : state.zones.remove;
    const index = sourceList.indexOf(cardId); // IDのインデックスを探す

    if (index !== -1) {
        sourceList.splice(index, 1); // 配列からIDを削除
        state.modal.selectedId = null;

        state.zones[targetZone].push(cardId);

        renderAll();
        renderModal();
    }
}

// プレイマットの背景クリックで選択解除
document.getElementById('playmat').addEventListener('pointerup', (e) => {
    e.preventDefault();
    if (e.target.id === 'playmat') {
        state.selected = { type: null, id: null };
        renderAll();
    }
});

//効いてた。各エリアのズームとかは起きなくなった。カード上のズームだけおきる。テストいる
//テストの結果300だと足りない500でもギリ起こる。600で不都合ないと思いたい
let lastTouchEnd = 0;
document.addEventListener('touchend', function (event) {
    const now = (new Date()).getTime();
    if (now - lastTouchEnd <= 600) {
        event.preventDefault();
    }
    lastTouchEnd = now;
}, { passive: false });

const INNER_ZONE_PADDING = 45;
const LONG_PRESS_DELAY_MS = 200;

// カードの向きに依存しない「縦長基準の矩形（現在位置の中心 ＋ 縦長サイズ）」を取得
function getPortraitBaseRect(targetElem) {
    const cardElem = targetElem?.closest?.('.card') || targetElem;
    if (!cardElem) return null;

    const rect = cardElem.getBoundingClientRect();
    const centerX = rect.left + rect.width / 2;
    const centerY = rect.top + rect.height / 2;

    // 常に縦長（幅 <= 高さ）になるよう固定
    const baseWidth = Math.min(rect.width, rect.height);
    const baseHeight = Math.max(rect.width, rect.height);

    return {
        left: centerX - baseWidth / 2,
        top: centerY - baseHeight / 2,
        right: centerX + baseWidth / 2,
        bottom: centerY + baseHeight / 2,
        width: baseWidth,
        height: baseHeight,
        centerX,
        centerY
    };
}

function showInnerZoneGuide(targetElem, padding = INNER_ZONE_PADDING) {
    const guide = document.getElementById('inner-zone-guide');
    if (!guide || !targetElem) return;

    const cardId = dragDataSnap?.cardData?.id;
    const currentZone = cardId ? getCurrentZoneName(cardId) : null;
    const isInField = currentZone === 'field1' || currentZone === 'field2';
    const isSameZoneAsStart = dragDataSnap?.zone === currentZone;

    // フィールド外、または別ゾーンへ移動済みの場合はガイド枠ごと非表示にする
    if (!isInField || !isSameZoneAsStart) {
        hideInnerZoneGuide();
        return;
    }

    guide.classList.remove('outside-field');

    const baseRect = getPortraitBaseRect(targetElem);
    if (!baseRect) {
        hideInnerZoneGuide();
        return;
    }

    guide.style.left = `${baseRect.left - padding}px`;
    guide.style.top = `${baseRect.top - padding}px`;
    guide.style.width = `${baseRect.width + padding * 2}px`;
    guide.style.height = `${baseRect.height + padding * 2}px`;
    guide.style.display = 'block';
}

function hideInnerZoneGuide() {
    const guide = document.getElementById('inner-zone-guide');
    if (!guide) return;
    guide.style.display = 'none';
}

function startLongPressTimer(targetElem, padding = INNER_ZONE_PADDING) {
    cancelLongPressTimer();
    longPressTimer = setTimeout(() => {
        longPressTimer = null;
        if (isDragging && targetElem) {
            isLongPressActive = true;
            showInnerZoneGuide(targetElem, padding);
        }
    }, LONG_PRESS_DELAY_MS);
}

function cancelLongPressTimer() {
    if (longPressTimer !== null) {
        clearTimeout(longPressTimer);
        longPressTimer = null;
    }
    isLongPressActive = false;
    hideInnerZoneGuide();
}

let hiddenCardIdDuringDrag = null;
let pendingDropZoneName = null;

function setCardGhostDimmed(cardId, isDimmed) {
    if (!cardId) return;
    const cardElem = document.querySelector(`.card[data-card-id="${cardId}"]`);
    if (cardElem) {
        cardElem.style.opacity = isDimmed ? '0.35' : '';
        cardElem.style.visibility = '';
    }
}

function showDragGhost(targetElem, clientX, clientY) {
    const ghost = document.getElementById('drag-card-ghost');
    if (!ghost || !targetElem) return;

    const baseRect = getPortraitBaseRect(targetElem);
    if (!baseRect) return;

    const cardId = dragDataSnap?.cardData?.id ?? null;
    if (hiddenCardIdDuringDrag && hiddenCardIdDuringDrag !== cardId) {
        setCardGhostDimmed(hiddenCardIdDuringDrag, false);
    }
    hiddenCardIdDuringDrag = cardId;
    setCardGhostDimmed(hiddenCardIdDuringDrag, true);

    const imgElem = targetElem.querySelector?.('img') || dragDataSnap?.imgWrapper?.querySelector?.('img');
    if (imgElem && imgElem.src) {
        ghost.innerHTML = `<img src="${imgElem.src}" alt="">`;
    } else {
        ghost.innerHTML = '';
    }

    ghost.style.width = `${baseRect.width}px`;
    ghost.style.height = `${baseRect.height}px`;
    ghost.style.left = `${clientX}px`;
    ghost.style.top = `${clientY}px`;
    ghost.style.display = 'block';
}

function moveDragGhost(clientX, clientY) {
    const ghost = document.getElementById('drag-card-ghost');
    if (!ghost || ghost.style.display === 'none') return;
    ghost.style.left = `${clientX}px`;
    ghost.style.top = `${clientY}px`;
}

function hideDragGhost() {
    const ghost = document.getElementById('drag-card-ghost');
    if (ghost) {
        ghost.style.display = 'none';
        ghost.innerHTML = '';
    }

    if (hiddenCardIdDuringDrag) {
        setCardGhostDimmed(hiddenCardIdDuringDrag, false);
        hiddenCardIdDuringDrag = null;
    }
}

let highlightedDropZoneElem = null;

function setHighlightedDropZone(targetElem) {
    if (highlightedDropZoneElem && highlightedDropZoneElem !== targetElem) {
        highlightedDropZoneElem.classList.remove('drag-drop-target');
        highlightedDropZoneElem = null;
    }

    if (targetElem && highlightedDropZoneElem !== targetElem) {
        targetElem.classList.add('drag-drop-target');
        highlightedDropZoneElem = targetElem;
    }
}

function clearHighlightedDropZone() {
    if (highlightedDropZoneElem) {
        highlightedDropZoneElem.classList.remove('drag-drop-target');
        highlightedDropZoneElem = null;
    }
}
