// --- ドラッグ＆状態プレビュー管理 ---
const INNER_ZONE_PADDING = 45;
const LONG_PRESS_DELAY_MS = 75;
const TAP_MOVE_THRESHOLD_PX = 5;

let hiddenCardIdDuringDrag = null;
let pendingDropZoneName = null;
let pendingCardState = null; // 'normal' | 'tapped' | 'heavy' | null
let highlightedDropZoneElem = null;
let pendingMobileDrag = null; // { pointerId, targetElem, startX, startY, snap, padding, timerId }

// --- 共通ヘルパー ---
function getCardElement(cardId) {
    if (!cardId) return null;
    return document.querySelector(`.card[data-card-id="${cardId}"]`);
}

function isFieldZone(zoneName) {
    return zoneName === 'field1' || zoneName === 'field2';
}

function isCardInField(cardId) {
    return state.zones.field1.includes(cardId) || state.zones.field2.includes(cardId);
}

function isSoulZone(zoneName) {
    return zoneName === 'soul-reserve' || zoneName === 'soul-trash';
}

function isMobileViewport() {
    return typeof window !== 'undefined' && window.matchMedia('(max-width: 768px)').matches;
}

function shouldDelayDragOnMobile(event) {
    return event?.pointerType === 'touch' || isMobileViewport();
}

function setCardDragActiveClass(cardId, active) {
    const cardElem = getCardElement(cardId);
    if (!cardElem) return;
    cardElem.classList.toggle('is-drag-active', Boolean(active));
}

function releasePointerCaptureSafely(event) {
    if (!event || typeof event.pointerId !== 'number') return;
    try {
        event.target?.releasePointerCapture?.(event.pointerId);
    } catch (err) {
        // キャプチャがすでに切れている場合のエラー対策
    }
}

function resetDragStateFlags(cardId = null) {
    clearPendingMobileDrag();
    setCardDragActiveClass(cardId ?? dragDataSnap?.cardData?.id ?? null, false);
    isDragging = false;
    hasMovedToDrag = false;
    dragDataSnap = null;
}

// --- スマホ向けドラッグ開始遅延管理 ---
function clearPendingMobileDrag() {
    if (!pendingMobileDrag) return;
    if (pendingMobileDrag.timerId !== null) {
        clearTimeout(pendingMobileDrag.timerId);
    }
    pendingMobileDrag = null;
}

function startPendingMobileDrag(event, snapshot, padding = INNER_ZONE_PADDING) {
    clearPendingMobileDrag();

    const pending = {
        pointerId: event.pointerId,
        targetElem: event.currentTarget || snapshot.imgWrapper,
        startX: event.clientX,
        startY: event.clientY,
        snap: snapshot,
        padding,
        timerId: null
    };

    pending.timerId = setTimeout(() => {
        if (!pendingMobileDrag || pendingMobileDrag !== pending) return;
        pendingMobileDrag = null;

        isDragging = true;
        hasMovedToDrag = false;
        dragStartX = pending.startX;
        dragStartY = pending.startY;
        dragDataSnap = pending.snap;

        const cardId = pending.snap?.cardData?.id;
        setCardDragActiveClass(cardId, true);

        try {
            pending.targetElem?.setPointerCapture?.(pending.pointerId);
        } catch (err) {
            // キャプチャ失敗時の安全対策
        }

        isLongPressActive = true;
        showInnerZoneGuide(pending.snap.imgWrapper, pending.padding);
    }, LONG_PRESS_DELAY_MS);

    pendingMobileDrag = pending;
}

// --- カードの向き・状態プレビュー ---
function applyCardVisualClasses(cardId, tapped, heavyTapped) {
    const cardElem = getCardElement(cardId);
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
    if (dragDataSnap?.cardData?.id === cardId) {
        applyCardVisualClasses(cardId, dragDataSnap.tapped, dragDataSnap.heavyTapped);
    }
}

function clearAllCardStatePreviews() {
    if (dragDataSnap?.cardData) {
        clearCardStatePreview(dragDataSnap.cardData.id);
    }
}

function resetCardStatePreview(cardId) {
    if (pendingCardState !== null) {
        pendingCardState = null;
        clearCardStatePreview(cardId);
    }
}

// --- ドラッグゴースト ---
function setCardGhostDimmed(cardId, isDimmed) {
    const cardElem = getCardElement(cardId);
    if (!cardElem) return;

    cardElem.style.opacity = isDimmed ? '0.25' : '';
    cardElem.style.visibility = '';
}

function positionDragGhost(ghost, clientX, clientY) {
    ghost.style.left = `${clientX}px`;
    ghost.style.top = `${clientY}px`;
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

    const cardElem = targetElem.closest?.('.card') || getCardElement(cardId);
    const imgElem = targetElem.querySelector?.('img') || dragDataSnap?.imgWrapper?.querySelector?.('img');

    const isTapped = Boolean(cardElem?.classList.contains('tapped') || dragDataSnap?.tapped);
    const isHeavyTapped = Boolean(cardElem?.classList.contains('heavy-tapped') || dragDataSnap?.heavyTapped);

    if (imgElem?.src) {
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
    positionDragGhost(ghost, clientX, clientY);
    ghost.style.display = 'block';
}

function moveDragGhost(clientX, clientY) {
    const ghost = document.getElementById('drag-card-ghost');
    if (!ghost || ghost.style.display === 'none') return;
    positionDragGhost(ghost, clientX, clientY);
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

// --- ドロップゾーンハイライト＆一時UIリセット ---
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

function resetDragTransientUI(cardId = null) {
    pendingDropZoneName = null;
    pendingCardState = null;
    clearHighlightedDropZone();
    hideDragGhost();
    hideInnerZoneGuide();

    if (cardId) {
        clearCardStatePreview(cardId);
    } else {
        clearAllCardStatePreviews();
    }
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
    const isSameZoneAsStart = dragDataSnap?.zone === currentZone;

    if (!isFieldZone(currentZone) || !isSameZoneAsStart) {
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

// --- ドラッグ中の判定ロジック ---
function findValidDropTarget(cursorX, cursorY, cardId) {
    const elementUnderCursor = document.elementFromPoint(cursorX, cursorY);
    if (!elementUnderCursor) return null;

    const targetDropZone = dropZones.find(zone => zone.elem && zone.elem.contains(elementUnderCursor));
    if (!targetDropZone) return null;

    const zName = targetDropZone.zoneName;
    const currentZone = getCurrentZoneName(cardId);
    const isValidMoveTarget = zName !== currentZone && !isSoulZone(zName);

    return isValidMoveTarget
        ? { zoneName: zName, elem: targetDropZone.elem }
        : null;
}

function detectInnerCardState(cursorX, cursorY, baseRect) {
    const dx = cursorX - baseRect.centerX;
    const dy = cursorY - baseRect.centerY;

    if (dx > baseRect.width / 3 && Math.abs(dy) < baseRect.height / 2) {
        return 'tapped';
    }
    if (dy > baseRect.height / 3 && Math.abs(dx) < baseRect.width / 2) {
        return 'heavy';
    }
    if (dy < -baseRect.height / 3 && Math.abs(dx) < baseRect.width / 2) {
        return 'normal';
    }
    return null;
}

function commitTapOrClickAction(dragCardData) {
    const inField = isCardInField(dragCardData.id);

    if (state.selected.type === 'soul' && inField) {
        state.soulCore.location = dragCardData.id;
        state.selected = { type: null, id: null };
        renderAll();
    } else if (state.core['choice'] > 0 && inField) {
        dragCardData.core += state.core['choice'];
        state.core['choice'] = 0;
        renderAll();
    } else {
        state.selected = { type: 'card', id: dragCardData.id };
        renderAll();
    }
}

function commitDragAction(dragCardData, dropZoneToCommit, stateToCommit, startZone) {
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
            } else if (!isSoulZone(dropZoneToCommit)) {
                moveCard(dragCardData.id, dropZoneToCommit);
                movedZone = true;
            }
        }
    }

    if (!movedZone && stateToCommit) {
        const currentZone = getCurrentZoneName(dragCardData.id);
        if (isFieldZone(currentZone) && startZone === currentZone) {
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

// --- ポインターイベント ---
document.addEventListener('pointermove', (e) => {
    if (!isDragging || !dragDataSnap) {
        if (pendingMobileDrag && pendingMobileDrag.pointerId === e.pointerId) {
            const movedX = Math.abs(e.clientX - pendingMobileDrag.startX);
            const movedY = Math.abs(e.clientY - pendingMobileDrag.startY);
            if (movedX >= TAP_MOVE_THRESHOLD_PX || movedY >= TAP_MOVE_THRESHOLD_PX) {
                clearPendingMobileDrag();
            }
        }
        return;
    }

    e.preventDefault();

    if (isLongPressActive && dragDataSnap?.imgWrapper) {
        showInnerZoneGuide(dragDataSnap.imgWrapper, INNER_ZONE_PADDING);
    }

    const baseRect = getPortraitBaseRect(dragDataSnap.imgWrapper);
    if (!baseRect) return;

    const cursorX = e.clientX;
    const cursorY = e.clientY;
    const dragCardData = dragDataSnap.cardData;

    const isOutsideSpace =
        cursorX < baseRect.left - INNER_ZONE_PADDING ||
        cursorX > baseRect.right + INNER_ZONE_PADDING ||
        cursorY < baseRect.top - INNER_ZONE_PADDING ||
        cursorY > baseRect.bottom + INNER_ZONE_PADDING;

    if (isOutsideSpace) {
        hasMovedToDrag = true;
        resetCardStatePreview(dragCardData.id);

        hideInnerZoneGuide();
        showDragGhost(dragDataSnap.imgWrapper, cursorX, cursorY);
        moveDragGhost(cursorX, cursorY);

        const validTarget = findValidDropTarget(cursorX, cursorY, dragCardData.id);
        pendingDropZoneName = validTarget ? validTarget.zoneName : null;
        setHighlightedDropZone(validTarget ? validTarget.elem : null);
        return;
    }

    pendingDropZoneName = null;
    clearHighlightedDropZone();
    hideDragGhost();

    if (dragDataSnap.zone !== getCurrentZoneName(dragCardData.id) || !isCardInField(dragCardData.id)) {
        resetCardStatePreview(dragCardData.id);
        return;
    }

    const nextState = detectInnerCardState(cursorX, cursorY, baseRect);
    if (nextState !== pendingCardState) {
        pendingCardState = nextState;
        setCardStatePreview(dragCardData.id, nextState);
    }
});

document.addEventListener('pointerup', (e) => {
    cancelLongPressTimer();

    if (!isDragging && pendingMobileDrag && pendingMobileDrag.pointerId === e.pointerId) {
        const tapCardData = pendingMobileDrag.snap?.cardData;
        const deltaX = Math.abs(e.clientX - pendingMobileDrag.startX);
        const deltaY = Math.abs(e.clientY - pendingMobileDrag.startY);
        clearPendingMobileDrag();

        if (tapCardData && deltaX < TAP_MOVE_THRESHOLD_PX && deltaY < TAP_MOVE_THRESHOLD_PX) {
            commitTapOrClickAction(tapCardData);
        }
        return;
    }

    if (isDragging && dragDataSnap?.cardData) {
        e.preventDefault();
        e.stopImmediatePropagation();

        const dragCardData = dragDataSnap.cardData;
        const startZone = dragDataSnap.zone;
        const dropZoneToCommit = pendingDropZoneName;
        const stateToCommit = pendingCardState;

        resetDragTransientUI(dragCardData.id);

        const deltaX = Math.abs(e.clientX - dragStartX);
        const deltaY = Math.abs(e.clientY - dragStartY);

        if (deltaX < TAP_MOVE_THRESHOLD_PX && deltaY < TAP_MOVE_THRESHOLD_PX) {
            commitTapOrClickAction(dragCardData);
        } else {
            commitDragAction(dragCardData, dropZoneToCommit, stateToCommit, startZone);
        }

        releasePointerCaptureSafely(e);
    } else {
        resetDragTransientUI();
    }

    resetDragStateFlags();
}, true);

document.addEventListener('pointercancel', (e) => {
    cancelLongPressTimer();
    resetDragTransientUI(dragDataSnap?.cardData?.id ?? null);
    releasePointerCaptureSafely(e);
    resetDragStateFlags(dragDataSnap?.cardData?.id ?? null);
});

// --- スマホ確認用：画面左上の簡易デバッグ表示 ---
let dragDebugCancelCount = 0;
let dragDebugLastEvent = 'init';

function ensureDragDebugOverlay() {
    let el = document.getElementById('drag-debug-overlay');
    if (el) return el;

    el = document.createElement('div');
    el.id = 'drag-debug-overlay';
    el.style.cssText = [
        'position: fixed',
        'top: 4px',
        'left: 4px',
        'z-index: 10000',
        'background: rgba(0, 0, 0, 0.8)',
        'color: #0f0',
        'font-size: 11px',
        'line-height: 1.35',
        'padding: 4px 6px',
        'border-radius: 4px',
        'pointer-events: none',
        'font-family: monospace',
        'white-space: pre'
    ].join(';');
    document.body.appendChild(el);
    return el;
}

function updateDragDebugOverlay(extra = '') {
    const el = ensureDragDebugOverlay();
    const zone = dragDataSnap?.zone ?? pendingMobileDrag?.snap?.zone ?? '-';
    const cardId = dragDataSnap?.cardData?.id ?? pendingMobileDrag?.snap?.cardData?.id ?? '-';
    const hasClass = cardId !== '-' ? Boolean(getCardElement(cardId)?.classList.contains('is-drag-active')) : false;

    el.textContent = [
        `evt: ${dragDebugLastEvent}${extra ? ' (' + extra + ')' : ''}`,
        `zone: ${zone} | drag: ${Boolean(isDragging)} | lp: ${Boolean(isLongPressActive)}`,
        `pending: ${Boolean(pendingMobileDrag)} | activeCls: ${hasClass} | cancel: ${dragDebugCancelCount}`
    ].join('\n');
}

// 既存イベントに状態更新を差し込む
document.addEventListener('pointermove', () => {
    dragDebugLastEvent = 'move';
    updateDragDebugOverlay();
}, { passive: true });

document.addEventListener('pointerup', () => {
    dragDebugLastEvent = 'up';
    updateDragDebugOverlay();
}, true);

document.addEventListener('pointercancel', (e) => {
    dragDebugCancelCount += 1;
    dragDebugLastEvent = 'cancel';
    updateDragDebugOverlay(`pid=${e.pointerId}`);
}, true);

const _origStartPendingMobileDrag = startPendingMobileDrag;
startPendingMobileDrag = function (...args) {
    dragDebugLastEvent = 'pendStart';
    updateDragDebugOverlay();
    const res = _origStartPendingMobileDrag.apply(this, args);
    setTimeout(() => {
        dragDebugLastEvent = 'timerFired';
        updateDragDebugOverlay();
    }, LONG_PRESS_DELAY_MS + 10);
    return res;
};