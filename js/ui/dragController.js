// --- ドラッグ＆状態プレビュー管理 ---
const INNER_ZONE_PADDING = 45;
const LONG_PRESS_DELAY_MS = 200;

let hiddenCardIdDuringDrag = null;
let pendingDropZoneName = null;
let pendingCardState = null; // 'normal' | 'tapped' | 'heavy' | null
let highlightedDropZoneElem = null;

function applyCardVisualClasses(cardId, tapped, heavyTapped) {
    if (!cardId) return;
    const cardElem = document.querySelector(`.card[data-card-id="${cardId}"]`);
    if (!cardElem) return;

    cardElem.classList.toggle('tapped', Boolean(tapped));
    cardElem.classList.toggle('heavy-tapped', Boolean(heavyTapped));
}

function setCardStatePreview(cardId, nextState) {
    if (!cardId) return;

    if (nextState === 'tapped') {
        applyCardVisualClasses(cardId, true, false);
    } else if (nextState === 'heavy') {
        applyCardVisualClasses(cardId, false, true);
    } else if (nextState === 'normal') {
        applyCardVisualClasses(cardId, false, false);
    } else {
        clearCardStatePreview(cardId);
    }
}

function clearCardStatePreview(cardId) {
    if (!cardId) return;
    if (dragDataSnap && dragDataSnap.cardData && dragDataSnap.cardData.id === cardId) {
        applyCardVisualClasses(cardId, dragDataSnap.tapped, dragDataSnap.heavyTapped);
    }
}

function clearAllCardStatePreviews() {
    if (dragDataSnap && dragDataSnap.cardData) {
        clearCardStatePreview(dragDataSnap.cardData.id);
    }
}

function setCardGhostDimmed(cardId, isDimmed) {
    if (!cardId) return;
    const cardElem = document.querySelector(`.card[data-card-id="${cardId}"]`);
    if (cardElem) {
        cardElem.style.opacity = isDimmed ? '0.25' : '';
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

    const cardElem = targetElem.closest?.('.card') || (cardId ? document.querySelector(`.card[data-card-id="${cardId}"]`) : null);
    const imgElem = targetElem.querySelector?.('img') || dragDataSnap?.imgWrapper?.querySelector?.('img');

    const isTapped = Boolean(cardElem?.classList.contains('tapped') || dragDataSnap?.tapped);
    const isHeavyTapped = Boolean(cardElem?.classList.contains('heavy-tapped') || dragDataSnap?.heavyTapped);

    if (imgElem && imgElem.src) {
        const rotateClass = isHeavyTapped ? 'heavy-tapped' : (isTapped ? 'tapped' : '');
        ghost.innerHTML = `
            <div class="card ghost-card ${rotateClass}" style="width: 100%; height: 100%; pointer-events: none;">
                <div class="card-img-wrapper">
                    <img src="${imgElem.src}" alt="">
                </div>
            </div>
        `;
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

function ensureCardPointerCaptured() {
    const targetElem = dragDataSnap?.imgWrapper;
    const pointerId = dragDataSnap?.pointerId;
    if (!targetElem || typeof pointerId !== 'number') return;

    try {
        if (!targetElem.hasPointerCapture?.(pointerId)) {
            targetElem.setPointerCapture(pointerId);
        }
    } catch (err) {
        // 要素がDOMから外れている場合などのエラー対策
    }
}

function releaseCardPointerCaptured() {
    const targetElem = dragDataSnap?.imgWrapper;
    const pointerId = dragDataSnap?.pointerId;
    if (!targetElem || typeof pointerId !== 'number') return;

    try {
        if (targetElem.hasPointerCapture?.(pointerId)) {
            targetElem.releasePointerCapture(pointerId);
        }
    } catch (err) {
        // キャプチャ解除済みの場合のエラー対策
    }
}

function getTargetScrollContainer() {
    if (dragDataSnap?.scrollContainer) {
        return dragDataSnap.scrollContainer;
    }
    const cardElem = dragDataSnap?.imgWrapper?.closest?.('.card') || null;
    return cardElem?.closest?.('.temp-cards-container, .free-area-cards, .field-area-container, .hand-area') || null;
}

function lockParentScrollContainer() {
    const scrollContainer = getTargetScrollContainer();
    if (scrollContainer) {
        scrollContainer.classList.add('scroll-locked');
    }
}

function unlockParentScrollContainer() {
    const scrollContainer = getTargetScrollContainer();
    if (scrollContainer) {
        scrollContainer.classList.remove('scroll-locked');
    }
    document.querySelectorAll('.scroll-locked').forEach(elem => {
        elem.classList.remove('scroll-locked');
    });
}


function resetDragTransientUI(cardId = null) {
    pendingDropZoneName = null;
    pendingCardState = null;
    clearHighlightedDropZone();
    hideDragGhost();
    hideInnerZoneGuide();
    unlockParentScrollContainer();
    if (cardId) {
        clearCardStatePreview(cardId);
    } else {
        clearAllCardStatePreviews();
    }

    const targetCardElem =
        (cardId && document.querySelector(`.card[data-card-id="${cardId}"]`)) ||
        dragDataSnap?.imgWrapper?.closest?.('.card') ||
        null;
    if (targetCardElem) {
        targetCardElem.classList.remove('action-armed');
    }

    releaseCardPointerCaptured();
}

// --- 縦長基準矩形・長押しガイド ---
function getPortraitBaseRect(targetElem) {
    const cardElem = targetElem?.closest?.('.card') || targetElem;
    if (!cardElem) return null;

    const rect = cardElem.getBoundingClientRect();
    const centerX = rect.left + rect.width / 2;
    const centerY = rect.top + rect.height / 2;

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

const SCROLL_THRESHOLD_PX = 6;
let isCardActionArmed = false;

function armCardAction(targetElem, padding = INNER_ZONE_PADDING) {
    isCardActionArmed = true;
    isLongPressActive = true;


    const cardElem = targetElem?.closest?.('.card') || null;
    if (cardElem) {
        cardElem.classList.add('action-armed');
    }
    lockParentScrollContainer();
    ensureCardPointerCaptured();

    if (targetElem) {
        showInnerZoneGuide(targetElem, padding);
    }
}

function startLongPressTimer(targetElem, padding = INNER_ZONE_PADDING) {
    cancelLongPressTimer();
    isCardActionArmed = false;
    longPressTimer = setTimeout(() => {
        longPressTimer = null;
        if (isDragging && targetElem) {
            armCardAction(targetElem, padding);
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
    if (!isCardActionArmed) {
        unlockParentScrollContainer();
    }
}

// --- ポインター移動（ドラッグ中のゴースト追従・ゾーンハイライト・状態プレビュー） ---
document.addEventListener('pointermove', (e) => {
    if (!isDragging || !dragDataSnap) return;

    const cursorX = e.clientX;
    const cursorY = e.clientY;

    // 【タイマー前】スクロール制御のみ（疲労・ドラッグには入らない）
    if (!isCardActionArmed) {
        const dxFromStart = cursorX - dragStartX;
        const dyFromStart = cursorY - dragStartY;

        if (Math.hypot(dxFromStart, dyFromStart) >= SCROLL_THRESHOLD_PX) {
            cancelLongPressTimer();
            releaseCardPointerCaptured();
        }
        return;
    }

    e.preventDefault();
    ensureCardPointerCaptured();

    if (isLongPressActive && dragDataSnap?.imgWrapper) {
        showInnerZoneGuide(dragDataSnap.imgWrapper, INNER_ZONE_PADDING);
    }

    const baseRect = getPortraitBaseRect(dragDataSnap.imgWrapper);
    if (!baseRect) return;

    const padding = INNER_ZONE_PADDING;

    const innerLeft = baseRect.left - padding;
    const innerRight = baseRect.right + padding;
    const innerTop = baseRect.top - padding;
    const innerBottom = baseRect.bottom + padding;

    const isOutsideSpace = cursorX < innerLeft || cursorX > innerRight || cursorY < innerTop || cursorY > innerBottom;
    const dragCardData = dragDataSnap.cardData;

    if (isOutsideSpace) {
        hasMovedToDrag = true;

        if (pendingCardState !== null) {
            pendingCardState = null;
            clearCardStatePreview(dragCardData.id);
        }

        hideInnerZoneGuide();
        showDragGhost(dragDataSnap.imgWrapper, cursorX, cursorY);
        moveDragGhost(cursorX, cursorY);

        pendingDropZoneName = null;
        let nextHighlightElem = null;

        const elementUnderCursor = document.elementFromPoint(cursorX, cursorY);
        if (elementUnderCursor) {
            const targetDropZone = dropZones.find(zone => zone.elem && zone.elem.contains(elementUnderCursor));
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

    pendingDropZoneName = null;
    clearHighlightedDropZone();
    hideDragGhost();

    if (dragDataSnap.zone !== getCurrentZoneName(dragCardData.id)) {
        if (pendingCardState !== null) {
            pendingCardState = null;
            clearCardStatePreview(dragCardData.id);
        }
        return;
    }

    const isInField = state.zones.field1.includes(dragCardData.id) || state.zones.field2.includes(dragCardData.id);
    if (!isInField) {
        if (pendingCardState !== null) {
            pendingCardState = null;
            clearCardStatePreview(dragCardData.id);
        }
        return;
    }

    const dx = cursorX - baseRect.centerX;
    const dy = cursorY - baseRect.centerY;

    let nextState = null;

    if (dx > baseRect.width / 3 && Math.abs(dy) < baseRect.height / 2) {
        nextState = 'tapped';
    } else if (dy > baseRect.height / 3 && Math.abs(dx) < baseRect.width / 2) {
        nextState = 'heavy';
    } else if (dy < -baseRect.height / 3 && Math.abs(dx) < baseRect.width / 2) {
        nextState = 'normal';
    }

    if (nextState !== pendingCardState) {
        pendingCardState = nextState;
        setCardStatePreview(dragCardData.id, nextState);
    }
});

// --- ポインター離脱時（ゾーン移動および状態変更の確定） ---
document.addEventListener('pointerup', (e) => {
    cancelLongPressTimer();

    if (isDragging && dragDataSnap?.cardData) {
        e.preventDefault();
        e.stopImmediatePropagation();

        const dragCardData = dragDataSnap.cardData;
        const dropZoneToCommit = pendingDropZoneName;
        const stateToCommit = pendingCardState;

        resetDragTransientUI(dragCardData.id);

        const deltaX = Math.abs(e.clientX - dragStartX);
        const deltaY = Math.abs(e.clientY - dragStartY);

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
        } else {
            let movedZone = false;

            if (hasMovedToDrag && dropZoneToCommit) {
                const currentZone = getCurrentZoneName(dragCardData.id);
                if (dropZoneToCommit !== currentZone) {
                    if (dropZoneToCommit === 'card-trash') {
                        moveCard(dragCardData.id, 'trash');
                        movedZone = true;
                    } else if (dropZoneToCommit === 'remove') {
                        moveCard(dragCardData.id, 'remove');
                        movedZone = true;
                    } else if (dropZoneToCommit !== 'soul-reserve' && dropZoneToCommit !== 'soul-trash') {
                        moveCard(dragCardData.id, dropZoneToCommit);
                        movedZone = true;
                    }
                }
            }

            if (!movedZone && stateToCommit) {
                const currentZone = getCurrentZoneName(dragCardData.id);
                const isInField = currentZone === 'field1' || currentZone === 'field2';

                if (isInField && dragDataSnap.zone === currentZone) {
                    if (stateToCommit === 'tapped') {
                        dragCardData.tapped = true;
                        dragCardData.heavyTapped = false;
                    } else if (stateToCommit === 'heavy') {
                        dragCardData.tapped = false;
                        dragCardData.heavyTapped = true;
                    } else if (stateToCommit === 'normal') {
                        dragCardData.tapped = false;
                        dragCardData.heavyTapped = false;
                    }
                    renderAll();
                }
            }
        }

        try {
            e.target.releasePointerCapture(e.pointerId);
        } catch (err) {
            // キャプチャがすでに切れている場合のエラー対策
        }
    } else {
        resetDragTransientUI();
    }

    isDragging = false;
    hasMovedToDrag = false;
    dragDataSnap = null;
    isCardActionArmed = false;
}, true);

document.addEventListener('pointercancel', (e) => {
    cancelLongPressTimer();
    resetDragTransientUI(dragDataSnap?.cardData?.id ?? null);

    try {
        e.target.releasePointerCapture(e.pointerId);
    } catch (err) {
        // キャプチャがすでに切れている場合のエラー対策
    }

    isDragging = false;
    hasMovedToDrag = false;
    dragDataSnap = null;
    isCardActionArmed = false;
});