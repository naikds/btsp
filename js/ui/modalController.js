// --- カード拡大プレビューモーダル ---
document.getElementById('card-preview-modal').addEventListener('pointerup', () => {
    const previewModal = document.getElementById('card-preview-modal');
    previewModal.style.display = 'none';

    if (sharedWindow && !sharedWindow.closed) {
        closeSharedPreviewModal();
    }
});

// --- トラッシュ・除外ゾーン一覧モーダル ---
function getSelectedModalIds() {
    if (!Array.isArray(state.modal.selectedIds)) {
        state.modal.selectedIds = state.modal.selectedId ? [state.modal.selectedId] : [];
    }
    return state.modal.selectedIds;
}

function openModal(mode) {
    state.modal.mode = mode;
    state.modal.selectedId = null;
    state.modal.selectedIds = [];
    document.getElementById('list-modal').style.display = 'flex';
    renderModal();
}

function closeModal() {
    document.getElementById('list-modal').style.display = 'none';
}

document.getElementById('close-modal-btn').addEventListener('pointerup', closeModal);

function updateModalToolbarState() {
    const selectedIds = getSelectedModalIds();
    const count = selectedIds.length;
    const hasSelection = count > 0;
    const isTrashMode = state.modal.mode === 'card-trash';

    document.getElementById('modal-to-hand-btn').disabled = !hasSelection;
    document.getElementById('modal-to-field-btn').disabled = !hasSelection;
    document.getElementById('modal-to-deck-btn').disabled = !hasSelection;
    document.getElementById('modal-to-free-btn').disabled = !hasSelection;

    const toRemoveBtn = document.getElementById('modal-to-remove-btn');
    if (toRemoveBtn) {
        toRemoveBtn.style.display = isTrashMode ? '' : 'none';
        toRemoveBtn.disabled = !hasSelection || !isTrashMode;
    }

    const statusText = document.getElementById('modal-selection-status');
    if (hasSelection) {
        statusText.innerText = `${count}枚選択中 (上のボタンで移動先を選択)`;
        statusText.style.color = '#4CAF50';
    } else {
        statusText.innerText = 'カードを選択してください（複数選択可）';
        statusText.style.color = '#ffeb3b';
    }
}

function renderModal() {
    const mode = state.modal.mode;
    const targetList = (mode === 'card-trash') ? state.zones.trash : state.zones.remove;
    const selectedIds = getSelectedModalIds();

    // ゾーンから消えたIDが残らないように同期
    state.modal.selectedIds = selectedIds.filter(id => targetList.includes(id));

    const titleElem = document.getElementById('modal-title');
    titleElem.innerHTML = `${mode === 'card-trash' ? 'カードトラッシュ' : '除外ゾーン'}一覧 (<span id="modal-count">${targetList.length}</span>枚)`;

    const container = document.getElementById('modal-cards-container');
    container.innerHTML = '';

    if (targetList.length === 0) {
        container.innerHTML = `<p style="color:#aaa;">${mode === 'card-trash' ? 'トラッシュ' : '除外'}にカードはありません。</p>`;
    }

    targetList.forEach(cardId => {
        const cardData = findCardData(cardId);
        if (!cardData) return;

        const card = document.createElement('div');
        card.className = 'card';
        if (state.modal.selectedIds.includes(cardData.id)) {
            card.classList.add('selected');
        }

        const imgWrapper = document.createElement('div');
        imgWrapper.className = 'card-img-wrapper';
        const img = document.createElement('img');
        img.src = cardData.imgUrl;
        imgWrapper.appendChild(img);
        card.appendChild(imgWrapper);

        card.addEventListener('pointerup', (e) => {
            e.preventDefault();
            const idx = state.modal.selectedIds.indexOf(cardData.id);
            if (idx !== -1) {
                state.modal.selectedIds.splice(idx, 1);
            } else {
                state.modal.selectedIds.push(cardData.id);
            }
            renderModal();
        });

        container.appendChild(card);
    });

    updateModalToolbarState();
}

document.getElementById('modal-to-hand-btn').addEventListener('pointerup', () => moveCardsFromModal('hand'));
document.getElementById('modal-to-field-btn').addEventListener('pointerup', () => moveCardsFromModal('field1'));
document.getElementById('modal-to-deck-btn').addEventListener('pointerup', () => moveCardsFromModal('deck'));
document.getElementById('modal-to-free-btn').addEventListener('pointerup', () => moveCardsFromModal('free'));
document.getElementById('modal-to-remove-btn')?.addEventListener('pointerup', () => moveCardsFromModal('remove'));

function moveCardsFromModal(targetZone) {
    const selectedIds = [...getSelectedModalIds()];
    if (selectedIds.length === 0) return;

    const sourceList = (state.modal.mode === 'card-trash') ? state.zones.trash : state.zones.remove;
    let movedCount = 0;

    selectedIds.forEach(cardId => {
        const index = sourceList.indexOf(cardId);
        if (index !== -1) {
            handleCardLeavingField(cardId);
            sourceList.splice(index, 1);
            state.zones[targetZone].push(cardId);
            movedCount++;
        }
    });

    if (movedCount > 0) {
        state.modal.selectedId = null;
        state.modal.selectedIds = [];
        renderAll();
        renderModal();
    }
}