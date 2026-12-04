// --- 1. 画像プレビュー＆分割線表示ボタン ---
document.getElementById('preview-btn').addEventListener('click', () => {
    const fileInput = document.getElementById('deck-image-input');
    if (fileInput.files.length === 0) {
        alert('デッキ画像を選択してください');
        return;
    }

    const file = fileInput.files[0];
    const reader = new FileReader();
    reader.onload = function (e) {
        const img = new Image();
        img.onload = function () {
            state.loadedImage = img;

            let values = { cols: parseInt(document.getElementById('grid-cols').value),
             rows: parseInt(document.getElementById('grid-rows').value), 
             topOffset: parseInt(document.getElementById('top-offset')?.value) ,
              decks: [] };

            showSplitPreview(img,values);
        };
        img.src = e.target.result;
    };
    reader.readAsDataURL(file);
});

document.getElementById("deck-load-btn").addEventListener("click", async () => {
    const fileInput = document.getElementById("deck-image-input");
    if (fileInput.files.length === 0) {
        alert("デッキ画像を選択してください");
        return;
    }

    const deckLoadBtn = document.getElementById("deck-load-btn");
    const file = fileInput.files[0];

    deckLoadBtn.disabled = true;

    try {
        // 1. ハッシュ化（file から直接計算）
        const hash = await calcSha256Hex(file);

        // 2. GASで照会
        const lookupResult = await fetchValueByKey(hash);
        console.log("GAS照会結果:", lookupResult);

        if (lookupResult.found) {
            showLookupToast("登録済みの設定を読み込みました", "found");
        } else {
            showLookupToast("未登録の画像です", "not-found");
        }

        // 必要であれば照会結果を state や画面に反映
        const matchedValue = lookupResult.found ? lookupResult.value : null;

        // 3. 画像を読み込んでから showSplitPreview(img) を呼ぶ
        const dataUrl = await readFileAsDataUrl(file);
        const img = await loadImageFromDataUrl(dataUrl);
        state.loadedImage = img;

        let values = { cols: parseInt(document.getElementById('grid-cols').value),
             rows: parseInt(document.getElementById('grid-rows').value), 
             topOffset: parseInt(document.getElementById('top-offset')?.value) ,
              decks: [] };
        if(matchedValue){
            values = parseJsonValue(matchedValue);
        }
        showSplitPreview(img, values);
    } catch (err) {
        console.error(err);
        alert("ハッシュ化または照会中にエラーが発生しました: " + err.message);
    } finally {
        deckLoadBtn.disabled = false;
    }
});

document.getElementById('register-deck-btn').addEventListener('pointerup', async () => {
    if (state.loadedImage) {
            const fileInput = document.getElementById("deck-image-input");
            const file = fileInput.files[0];
        try {
            const hash = await calcSha256Hex(file);
            const deckData = state.cardConfigs.map(conf => conf.count).join(',');

            let values = { cols: parseInt(document.getElementById('grid-cols').value),
             rows: parseInt(document.getElementById('grid-rows').value), 
             topOffset: parseInt(document.getElementById('top-offset')?.value) ,
              decks: deckData.split(',').map(x => parseInt(x)) };

            await saveValueByKey(hash, values);

            showLookupToast("デッキの登録に成功しました。", "found");
        }catch (err) {
            showLookupToast("デッキの登録に失敗しました。", "error" );
        }
    }
});


function showSplitPreview(img,values={cols:5,rows:3,topOffset:50,decks:[]}) {
    const cols = values.cols;
    const rows = values.rows;
    const topOffset = values.topOffset;
    const canvas = document.getElementById('canvas-preview');
    const ctx = canvas.getContext('2d');

    document.getElementById('grid-cols').value = cols;
    document.getElementById('grid-rows').value = rows;
    document.getElementById('top-offset').value = topOffset;

    canvas.width = img.width;
    canvas.height = img.height;
    ctx.drawImage(img, 0, 0);

    // 分割線を描画
    ctx.strokeStyle = 'rgba(255, 0, 0, 0.8)';
    ctx.lineWidth = Math.max(2, img.width / 300);

    const pWidth = img.width / cols;
    // カードエリアの高さを基準に高さを算出
    const cardAreaHeight = img.height - topOffset;
    const pHeight = cardAreaHeight / rows;

    for (let c = 1; c < cols; c++) {
        ctx.beginPath();
        ctx.moveTo(c * pWidth, topOffset);
        ctx.lineTo(c * pWidth, img.height);
        ctx.stroke();
    }
    for (let r = 1; r < rows; r++) {
        ctx.beginPath();
        ctx.moveTo(0, topOffset + (r * pHeight));
        ctx.lineTo(img.width, topOffset + (r * pHeight));
        ctx.stroke();
    }

    const overlaysContainer = document.getElementById('grid-overlays');
    overlaysContainer.innerHTML = '';
    state.cardConfigs = [];

    const tempCanvas = document.createElement('canvas');
    const tempCtx = tempCanvas.getContext('2d');
    tempCanvas.width = pWidth;
    tempCanvas.height = pHeight;

    for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
            tempCtx.clearRect(0, 0, pWidth, pHeight);
            // 切り出し元のY座標に topOffset を加算
            const sourceX = c * pWidth;
            const sourceY = topOffset + (r * pHeight);
            tempCtx.drawImage(img, sourceX, sourceY, pWidth, pHeight, 0, 0, pWidth, pHeight);

            const dataUrl = tempCanvas.toDataURL();

            const isWhite = isCellMostlyWhite5Points(tempCtx, pWidth, pHeight, 210);
            const initialCount = isWhite ? 0 : 3;
            const rawDbCount = values?.decks?.[r * cols + c];
            const dbCount = (rawDbCount !== undefined && rawDbCount !== null)
                ? Number(rawDbCount)
                : initialCount;
            const configObj = { imgUrl: dataUrl, count: dbCount };
            state.cardConfigs.push(configObj);

            const cellDiv = document.createElement('div');
            cellDiv.className = 'grid-overlay-cell';
            cellDiv.style.left = (c * 100 / cols) + '%';
            // cellDiv.style.top = (r * 100 / rows) + '%';
            cellDiv.style.top = ((topOffset + (r * pHeight)) / img.height) * 100 + '%';
            cellDiv.style.width = (100 / cols) + '%';
            // cellDiv.style.height = (100 / rows) + '%';
            cellDiv.style.height = (pHeight / img.height) * 100 + '%';

            const badge = document.createElement('div');
            badge.className = 'grid-counter-badge';

            const btnMinus = document.createElement('button');
            btnMinus.innerText = '-';
            const countSpan = document.createElement('span');
            countSpan.innerText = configObj.count;
            const btnPlus = document.createElement('button');
            btnPlus.innerText = '+';

            btnMinus.addEventListener('pointerup', (e) => {
                state.selected = { type: null, id: null };
                e.preventDefault();
                if (configObj.count > 0) {
                    configObj.count--;
                    countSpan.innerText = configObj.count;
                    updateTotalCount();
                }
            });
            btnPlus.addEventListener('pointerup', (e) => {
                e.preventDefault();
                configObj.count++;
                countSpan.innerText = configObj.count;
                updateTotalCount();
            });

            badge.appendChild(btnMinus);
            badge.appendChild(countSpan);
            badge.appendChild(btnPlus);
            cellDiv.appendChild(badge);
            overlaysContainer.appendChild(cellDiv);
        }
    }

    updateTotalCount();
    document.getElementById('preview-section').style.display = 'block';
}

function updateTotalCount() {
    let total = state.cardConfigs.reduce((sum, conf) => sum + conf.count, 0);
    const totalValElem = document.getElementById('total-count-val');
    const infoElem = document.getElementById('deck-total-info');

    totalValElem.innerText = total;
    infoElem.className = (total >= 40) ? 'valid' : 'invalid';
}

// --- 4. 「決定」ボタンでゲーム開始 ---
document.getElementById('start-game-btn').addEventListener('pointerup', () => {
    let total = state.cardConfigs.reduce((sum, conf) => sum + conf.count, 0);
    if (total < 40) {
        alert(`デッキの合計枚数が40枚以上ではありません（現在 ${total} 枚）。バトスピのデッキは40枚以上にする必要があります！`);
        return;
    }

    if(total > 40){
        let conf = window.confirm(`デッキの合計枚数が【 ${total} 枚】です。よろしいですか？`)
        if(!conf) return;
    }

    initGameElements();

    document.getElementById('setup-container').style.display = 'none';
    document.getElementById('playmat').style.display = 'block';

    //共有情報を初期化
    sharedComplate = false;

    renderAll();

    for (let i = 0; i < 4; i++) {
        drawCard('hand');
    }
});

//OCRテスト
/**
 * 指定点を中心とする円形エリアの平均RGBを取得する
 */
function sampleCircleAverageRGB(ctx, cx, cy, radius, maxW, maxH) {
    const startX = Math.max(0, Math.floor(cx - radius));
    const endX = Math.min(maxW - 1, Math.ceil(cx + radius));
    const startY = Math.max(0, Math.floor(cy - radius));
    const endY = Math.min(maxH - 1, Math.ceil(cy + radius));

    if (endX < startX || endY < startY) {
        return { r: 255, g: 255, b: 255 };
    }

    const width = endX - startX + 1;
    const height = endY - startY + 1;
    const imageData = ctx.getImageData(startX, startY, width, height).data;

    let sumR = 0, sumG = 0, sumB = 0, count = 0;
    const rSq = radius * radius;

    for (let y = startY; y <= endY; y++) {
        for (let x = startX; x <= endX; x++) {
            const dx = x - cx;
            const dy = y - cy;
            if (dx * dx + dy * dy <= rSq) {
                const idx = ((y - startY) * width + (x - startX)) * 4;
                const alpha = imageData[idx + 3];
                // 透過ピクセルは白背景とみなす
                if (alpha === 0) {
                    sumR += 255;
                    sumG += 255;
                    sumB += 255;
                } else {
                    sumR += imageData[idx];
                    sumG += imageData[idx + 1];
                    sumB += imageData[idx + 2];
                }
                count++;
            }
        }
    }

    if (count === 0) return { r: 255, g: 255, b: 255 };
    return {
        r: sumR / count,
        g: sumG / count,
        b: sumB / count
    };
}

/**
 * 中心＋中心と四隅の中間（計5点）が白かどうかを判定する
 * @returns {boolean} 5点すべて白なら true
 */
function isCellMostlyWhite5Points(ctx, width, height, whiteThreshold = 242) {
    const points = [
        { x: width * 0.5,  y: height * 0.5 },  // 中心
        { x: width * 0.25, y: height * 0.25 }, // 中心〜左上の中間
        { x: width * 0.75, y: height * 0.25 }, // 中心〜右上の中間
        { x: width * 0.25, y: height * 0.75 }, // 中心〜左下の中間
        { x: width * 0.75, y: height * 0.75 }  // 中心〜右下の中間
    ];

    const radius = Math.max(3, Math.min(width, height) * 0.045);

    return points.every(pt => {
        const { r, g, b } = sampleCircleAverageRGB(ctx, pt.x, pt.y, radius, width, height);
        return r >= whiteThreshold && g >= whiteThreshold && b >= whiteThreshold;
    });
}
