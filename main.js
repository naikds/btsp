window.addEventListener('DOMContentLoaded', () => {
    // 必要であれば初期画面の表示状態や起動ログをここにまとめる
    // ※ デバッグ用に自動開始したい場合は testStart() を呼ぶ（本番ではコメントアウト推奨）
    // testStart();
});

function testStart() {

    function createWhiteImage(width, height) {
        // 一時的にCanvasを作成
        const c = document.createElement('canvas');
        c.width = width;
        c.height = height;
        const ctx = c.getContext('2d');

        // 真っ白に塗る
        ctx.fillStyle = 'white';
        ctx.fillRect(0, 0, width, height);

        // Canvasの内容をData URL（base64）に変換
        const dataUrl = c.toDataURL('image/png');

        // 新しいImageオブジェクトを作成し、そのData URLをソースとして設定
        const img = new Image();
        img.src = dataUrl;
        return img;
    }

    showSplitPreview(createWhiteImage(1201, 1362));

    initGameElements();

    document.getElementById('setup-container').style.display = 'none';
    document.getElementById('playmat').style.display = 'block';

    renderAll();

    for (let i = 0; i < 4; i++) {
        drawCard('hand');
    }
}
