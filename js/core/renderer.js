// --- 描画エンジン（Render） ---
function renderAll() {
    renderCores();
    renderDeckCount();
    renderCountsDisplay();
    renderZones();
    renderSoulCore();
    renderModal();
    sendToShared();

    if (typeof hiddenCardIdDuringDrag === 'string' && hiddenCardIdDuringDrag) {
        const targetCard = document.querySelector(`.card[data-card-id="${hiddenCardIdDuringDrag}"]`);
        if (targetCard) {
            targetCard.style.opacity = '0.35';
        }
    }
}


function renderCores() {
    ['reserve', 'life', 'trash'].forEach(type => {
        document.getElementById(`${type}-count`).innerText = state.core[type];
    });
    document.querySelectorAll('[data-num="choice-count"]').forEach(x => {
        x.innerHTML = state.core["choice"];
    });
}


function renderDeckCount() {
    document.querySelectorAll('[data-num="deck-count"]').forEach(x => {
        x.innerText = state.zones.deck.length;
    });
}

function renderCountsDisplay() {
    document.getElementById('card-trash-count').innerText = state.zones.trash.length;
    document.getElementById('remove-count').innerText = state.zones.remove.length;
}

function renderZones() {
    const zoneContainers = {
        hand: document.getElementById('zone-hand'),
        field1: document.getElementById('field1-cards-container'),
        field2: document.getElementById('field2-cards-container'),
        temp: document.getElementById('temp-cards-container'),
        free: document.getElementById('free-cards-container')
    };

    Object.keys(zoneContainers).forEach(zoneName => {
        const container = zoneContainers[zoneName];
        container.innerHTML = ''; // コンテナのクリアは行うが、DOM自体は使い回す

        state.zones[zoneName].forEach(cardId => {
            const cardData = findCardData(cardId);
            if (!cardData || !cardData.element) return;

            const isInField = (zoneName === 'field1' || zoneName === 'field2');

            // 1. クラスの状態を最新にする
            updateCardStateVisual(cardData, isInField);

            // 2. 既存のDOM要素をコンテナに配置（移動）する
            container.appendChild(cardData.element);
        });
    });
}


function renderSoulCore() {
    if (!cachedSoulCoreElem) return;

    // 選択状態のクラス切り替え
    if (state.selected.type === 'soul') {
        cachedSoulCoreElem.classList.add('selected');
    } else {
        cachedSoulCoreElem.classList.remove('selected');
    }

    // もしソウルコアがカードの上にある場合
    if (typeof state.soulCore.location === 'string' && state.soulCore.location.startsWith('card-')) {
        const cardData = findCardData(state.soulCore.location);
        if (cardData && cardData.element) {
            // カード内のui要素にアタッチするなどの処理
            const ui = cardData.element.querySelector('.card-ui');
            if (ui && !ui.contains(cachedSoulCoreElem)) {
                ui.appendChild(cachedSoulCoreElem);
            }
        }
        return;
    }

    // リザーブまたはトラッシュのホルダーに配置する場合
    if (state.soulCore.location === 'reserve') {
        const holder = document.getElementById('reserve-soul-holder');
        if (holder && !holder.contains(cachedSoulCoreElem)) {
            holder.appendChild(cachedSoulCoreElem);
        }
    } else if (state.soulCore.location === 'trash') {
        const holder = document.getElementById('trash-soul-holder');
        if (holder && !holder.contains(cachedSoulCoreElem)) {
            holder.appendChild(cachedSoulCoreElem);
        }
    }
}

function createCardElementOnce(cardData) {
    const card = document.createElement('div');
    card.className = 'card';
    card.id = cardData.id;
    card.dataset.cardId = cardData.id;

    const imgWrapper = document.createElement('div');
    imgWrapper.className = 'card-img-wrapper';
    const img = document.createElement('img');
    img.src = cardData.imgUrl;
    imgWrapper.appendChild(img);
    card.appendChild(imgWrapper);

    const ui = document.createElement('div');
    ui.className = 'card-ui';
    card.appendChild(ui);

    // コアバッジ
    const coreBadge = document.createElement('div');
    coreBadge.className = 'core-badge';
    coreBadge.innerHTML = `<span>C:0</span>`;
    
    ui.addEventListener('pointerup', (e) => {
        state.selected = { type: null, id: null };
        e.preventDefault();
        if (cardData.core > 0) {
            cardData.core--;
            state.core['choice']++;
            renderAll();
        }
    });
    ui.appendChild(coreBadge);
    
    imgWrapper.addEventListener('pointerdown', (e) => {
        e.stopPropagation();
        e.target.setPointerCapture(e.pointerId);

        const scrollContainer = imgWrapper.closest(
            '.hand-area, .field-area-container, .temp-cards-container, .free-area-cards'
        );

        isDragging = true;
        hasMovedToDrag = false;
        dragStartX = e.clientX;
        dragStartY = e.clientY;
        dragDataSnap = {
            cardData:cardData,
            imgWrapper:imgWrapper,
            pointerId: e.pointerId,
            scrollContainer: scrollContainer,
            startScrollLeft: scrollContainer ? scrollContainer.scrollLeft : 0,
            tapped:cardData.tapped,
            heavyTapped:cardData.heavyTapped,
            zone:getCurrentZoneName(card.id),
            core:cardData.core,
            soulCore:state.soulCore.location
        };
        startLongPressTimer(imgWrapper, 45);
    });

    // 右クリックプレビュー
    card.addEventListener('contextmenu', (e) => {
        e.preventDefault();

        const previewModal = document.getElementById('card-preview-modal');
        const previewImg = document.getElementById('card-preview-img');
        previewImg.src = cardData.imgUrl;
        previewModal.style.display = 'flex';

        if (sharedWindow && !sharedWindow.closed && getCurrentZoneName(cardData.id) !== 'hand') {
            showSharedPreviewModal(cardData.imgUrl)
        }
    });

    return card;
}