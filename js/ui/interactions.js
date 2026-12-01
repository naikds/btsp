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

['void', 'reserve', 'life', 'trash'].forEach(setupCoreCounter);


document.getElementById('reset-game-btn').addEventListener('pointerup', (e) => {
    e.preventDefault();
    startNewGame(4);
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
                refreshTurn();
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

    if (cardData.tapped && isInField) card.classList.add('tapped');
    else card.classList.remove('tapped');

    if (cardData.heavyTapped && isInField) card.classList.add('heavy-tapped');
    else card.classList.remove('heavy-tapped');

    if (isInField) card.classList.add('in-field');
    else card.classList.remove('in-field');

    if (state.selected.type === 'card' && state.selected.id === cardData.id) {
        card.classList.add('selected');
    } else {
        card.classList.remove('selected');
    }

    const coreBadgeSpan = card.querySelector('.core-badge span');
    if (coreBadgeSpan) {
        let coreText = `C:${cardData.core}`;
        if (state.soulCore.location === cardData.id) {
            coreText += `<span class="soul-core-badge">+1</span>`;
        }
        coreBadgeSpan.innerHTML = coreText;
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

// ダブルタップズーム抑制
let lastTouchEnd = 0;
document.addEventListener('touchend', function (event) {
    const now = (new Date()).getTime();
    if (now - lastTouchEnd <= 600) {
        event.preventDefault();
    }
    lastTouchEnd = now;
}, { passive: false });