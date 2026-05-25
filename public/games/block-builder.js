window.GameHub_blockbuilder = (() => {
    let canvas, ctx, onScore;
    let grid, selectedColor, cellSize, cols, rows, blockCount;
    const PALETTE = ['#e74c3c', '#f39c12', '#f1c40f', '#2ecc71', '#00cec9', '#6c5ce7', '#e056a0', '#fff', '#888', '#333'];
    const PALETTE_H = 40;
    const ZOOM_LEVELS = [8, 12, 16, 20, 25, 32, 40, 50];
    let zoomIndex = 4; // default cellSize = 25

    function init(c, cx, cb) { canvas = c; ctx = cx; onScore = cb; }

    function recalcGrid(newCellSize) {
        const oldGrid = grid;
        const oldCols = cols;
        const oldRows = rows;

        cellSize = newCellSize;
        cols = Math.floor(canvas.width / cellSize);
        rows = Math.floor((canvas.height - PALETTE_H - 10) / cellSize);

        grid = [];
        blockCount = 0;
        for (let y = 0; y < rows; y++) {
            grid[y] = [];
            for (let x = 0; x < cols; x++) {
                const val = (oldGrid && y < oldRows && x < oldCols) ? oldGrid[y][x] : null;
                grid[y][x] = val;
                if (val) blockCount++;
            }
        }
    }

    function zoomIn() {
        if (zoomIndex > 0) { zoomIndex--; recalcGrid(ZOOM_LEVELS[zoomIndex]); draw(); }
    }

    function zoomOut() {
        if (zoomIndex < ZOOM_LEVELS.length - 1) { zoomIndex++; recalcGrid(ZOOM_LEVELS[zoomIndex]); draw(); }
    }

    function start() {
        zoomIndex = 4;
        cellSize = ZOOM_LEVELS[zoomIndex];
        cols = Math.floor(canvas.width / cellSize);
        rows = Math.floor((canvas.height - PALETTE_H - 10) / cellSize);
        grid = [];
        for (let y = 0; y < rows; y++) {
            grid[y] = [];
            for (let x = 0; x < cols; x++) grid[y][x] = null;
        }
        selectedColor = PALETTE[0];
        blockCount = 0;
        canvas.addEventListener('mousedown', handleClick);
        canvas.addEventListener('mousemove', handleDrag);
        canvas.addEventListener('contextmenu', handleRightClick);
        draw();
    }

    function stop() {
        canvas.removeEventListener('mousedown', handleClick);
        canvas.removeEventListener('mousemove', handleDrag);
        canvas.removeEventListener('contextmenu', handleRightClick);
    }

    let isDrawing = false;
    let eraseMode = false;

    function getGridPos(e) {
        const rect = canvas.getBoundingClientRect();
        const scaleX = canvas.width / rect.width;
        const scaleY = canvas.height / rect.height;
        const mx = (e.clientX - rect.left) * scaleX, my = (e.clientY - rect.top) * scaleY;
        return { mx, my, gx: Math.floor(mx / cellSize), gy: Math.floor((my - PALETTE_H - 5) / cellSize) };
    }

    function handleClick(e) {
        const { mx, my, gx, gy } = getGridPos(e);

        // Palette click
        if (my < PALETTE_H) {
            const pw = canvas.width / PALETTE.length;
            const idx = Math.floor(mx / pw);
            if (idx >= 0 && idx < PALETTE.length) {
                selectedColor = PALETTE[idx];
                draw();
            }
            return;
        }

        if (gy >= 0 && gy < rows && gx >= 0 && gx < cols) {
            if (e.button === 0) {
                isDrawing = true; eraseMode = false;
                if (!grid[gy][gx]) blockCount++;
                grid[gy][gx] = selectedColor;
            }
            draw();
        }
    }

    function handleDrag(e) {
        if (!isDrawing && !(e.buttons & 1)) return;
        if (e.buttons === 0) { isDrawing = false; return; }
        const { gx, gy, my } = getGridPos(e);
        if (my < PALETTE_H) return;
        if (gy >= 0 && gy < rows && gx >= 0 && gx < cols) {
            if (e.buttons & 2) {
                if (grid[gy][gx]) blockCount--;
                grid[gy][gx] = null;
            } else {
                if (!grid[gy][gx]) blockCount++;
                grid[gy][gx] = selectedColor;
            }
            draw();
        }
    }

    function handleRightClick(e) {
        e.preventDefault();
        const { gx, gy, my } = getGridPos(e);
        if (my < PALETTE_H) return;
        if (gy >= 0 && gy < rows && gx >= 0 && gx < cols) {
            if (grid[gy][gx]) blockCount--;
            grid[gy][gx] = null;
            draw();
        }
    }

    document.addEventListener('mouseup', () => { isDrawing = false; });

    function draw() {
        ctx.fillStyle = '#0a0a14';
        ctx.fillRect(0, 0, canvas.width, canvas.height);

        // Palette
        const pw = canvas.width / PALETTE.length;
        PALETTE.forEach((c, i) => {
            ctx.fillStyle = c;
            ctx.fillRect(i * pw + 2, 2, pw - 4, PALETTE_H - 4);
            if (c === selectedColor) {
                ctx.strokeStyle = '#fff';
                ctx.lineWidth = 3;
                ctx.strokeRect(i * pw + 2, 2, pw - 4, PALETTE_H - 4);
                ctx.lineWidth = 1;
            }
        });

        // Grid
        const offsetY = PALETTE_H + 5;
        for (let y = 0; y < rows; y++) {
            for (let x = 0; x < cols; x++) {
                const cx = x * cellSize, cy = offsetY + y * cellSize;
                if (grid[y][x]) {
                    ctx.fillStyle = grid[y][x];
                    ctx.fillRect(cx, cy, cellSize, cellSize);
                }
                ctx.strokeStyle = 'rgba(255,255,255,0.04)';
                ctx.strokeRect(cx, cy, cellSize, cellSize);
            }
        }

        // Block count & grid info
        ctx.fillStyle = '#666';
        ctx.font = "12px 'Inter', sans-serif";
        ctx.fillText(blockCount + ' blocks | ' + cols + 'x' + rows + ' grid', 8, canvas.height - 8);
        ctx.fillText('Left click: place | Right click: erase', canvas.width - 250, canvas.height - 8);
    }

    function downloadArt() {
        const offsetY = PALETTE_H + 5;
        const artW = cols * cellSize;
        const artH = rows * cellSize;

        const tmpCanvas = document.createElement('canvas');
        tmpCanvas.width = artW;
        tmpCanvas.height = artH;
        const tmpCtx = tmpCanvas.getContext('2d');

        // Transparent background — only draw placed blocks
        for (let y = 0; y < rows; y++) {
            for (let x = 0; x < cols; x++) {
                if (grid[y][x]) {
                    tmpCtx.fillStyle = grid[y][x];
                    tmpCtx.fillRect(x * cellSize, y * cellSize, cellSize, cellSize);
                }
            }
        }

        tmpCanvas.toBlob(blob => {
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = 'pixel-art.png';
            a.click();
            URL.revokeObjectURL(url);
        }, 'image/png');
    }

    function getControls() { return 'Click palette to pick color, left-click to place, right-click to erase, drag to paint'; }

    return { init, start, stop, getControls, downloadArt, zoomIn, zoomOut };
})();
