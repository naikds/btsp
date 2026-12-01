// --- カード拡大プレビューモーダル ---
document.getElementById('card-preview-modal').addEventListener('pointerup', () => {
    const previewModal = document.getElementById('card-preview-modal');
    previewModal.style.display = 'none';

    if (sharedWindow && !sharedWindow.closed) {
        closeSharedPreviewModal();
    }
});

// --- トラッシュ・除外ゾーン一覧モーダル ---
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

function renderModal() {
    const mode = state.modal.mode;
    const targetList = (mode === 'card-trash') ? state.zones.trash : state.zones.remove;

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
        card.className = 'card in-field';
        if (state.modal.selectedId === cardData.id) card.classList.add('selected');

        const imgWrapper = document.createElement('div');
        imgWrapper.className = 'card-img-wrapper';
        const img = document.createElement('img');
        img.src = cardData.imgUrl;
        imgWrapper.appendChild(img);
        card.appendChild(imgWrapper);

        card.addEventListener('pointerup', (e) => {
            e.preventDefault();
            if (state.modal.selectedId === cardData.id) {
                state.modal.selectedId = null;
            } else {
                state.modal.selectedId = cardData.id;
            }
            renderModal();
        });

        container.appendChild(card);
    });

    updateModalToolbarState();
}

document.getElementById('modal-to-hand-btn').addEventListener('pointerup', () => moveCardFromModal('hand'));
document.getElementById('modal-to-field-btn').addEventListener('pointerup', () => moveCardFromModal('field1'));
document.getElementById('modal-to-deck-btn').addEventListener('pointerup', () => moveCardFromModal('deck'));
document.getElementById('modal-to-free-btn').addEventListener('pointerup', () => moveCardFromModal('free'));

function moveCardFromModal(targetZone) {
    const cardId = state.modal.selectedId;
    if (!cardId) return;

    handleCardLeavingField(cardId);

    const sourceList = (state.modal.mode === 'card-trash') ? state.zones.trash : state.zones.remove;
    const index = sourceList.indexOf(cardId);

    if (index !== -1) {
        sourceList.splice(index, 1);
        state.modal.selectedId = null;

        state.zones[targetZone].push(cardId);

        renderAll();
        renderModal();
    }
}