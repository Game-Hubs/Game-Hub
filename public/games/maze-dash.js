window.GameHub_mazedash = (() => {
    let canvas, ctx, onScore;
    let maze, player, exit, timer, maxTime, cellSize, cols, rows, gameOver, won, raf, level;
    let timeSetting = 'normal'; // 'short', 'normal', 'long', 'unlimited'

    function init(c, cx, cb) { canvas = c; ctx = cx; onScore = cb; }

    function setTime(mode) { timeSetting = mode; }
    function getTimeSetting() { return timeSetting; }

    function getTimeForLevel(lvl) {
        const base = 15 + lvl * 5;
        switch (timeSetting) {
            case 'short': return Math.floor(base * 0.6);
            case 'normal': return base;
            case 'long': return Math.floor(base * 2);
            case 'unlimited': return 99999;
            default: return base;
        }
    }

    function start() {
        level = 1;
        startLevel();
        document.addEventListener('keydown', handleKey);
        cancelAnimationFrame(raf);
        tick();
    }

    function stop() {
        cancelAnimationFrame(raf);
        document.removeEventListener('keydown', handleKey);
    }

    function startLevel() {
        cols = 13 + level * 2; rows = 9 + level * 2;
        if (cols > 31) cols = 31;
        if (rows > 21) rows = 21;
        cellSize = Math.min(Math.floor(canvas.width / cols), Math.floor(canvas.height / rows));
        maze = generateMaze(cols, rows);
        player = { x: 0, y: 0 };
        exit = { x: cols - 1, y: rows - 1 };
        maxTime = getTimeForLevel(level);
        timer = maxTime;
        gameOver = false; won = false;
        lastTick = Date.now();
    }

    let lastTick = Date.now();

    function handleKey(e) {
        if (gameOver) return;
        const k = e.key;
        let dx = 0, dy = 0;
        if (k === 'ArrowUp' || k === 'w') dy = -1;
        if (k === 'ArrowDown' || k === 's') dy = 1;
        if (k === 'ArrowLeft' || k === 'a') dx = -1;
        if (k === 'ArrowRight' || k === 'd') dx = 1;
        if (['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','w','a','s','d'].includes(k)) e.preventDefault();
        if (dx === 0 && dy === 0) return;

        const nx = player.x + dx, ny = player.y + dy;
        if (nx < 0 || nx >= cols || ny < 0 || ny >= rows) return;

        // Check wall
        const cell = maze[player.y][player.x];
        if (dx === 1 && cell.right) return;
        if (dx === -1 && maze[player.y][player.x - 1] && maze[player.y][player.x - 1].right) return;
        if (dy === 1 && cell.bottom) return;
        if (dy === -1 && maze[player.y - 1] && maze[player.y - 1][player.x].bottom) return;

        player.x = nx;
        player.y = ny;

        if (player.x === exit.x && player.y === exit.y) {
            won = true;
            level++;
            setTimeout(() => startLevel(), 500);
        }
    }

    function tick() {
        const now = Date.now();
        const dt = (now - lastTick) / 1000;
        lastTick = now;

        if (!gameOver && !won) {
            timer -= dt;
            if (timer <= 0 && timeSetting !== 'unlimited') {
                timer = 0;
                gameOver = true;
                onScore(timeSetting === 'normal' ? (level - 1) * 100 : 0);
            }
        }

        draw();
        raf = requestAnimationFrame(tick);
    }

    function draw() {
        ctx.fillStyle = '#0a0a14';
        ctx.fillRect(0, 0, canvas.width, canvas.height);

        const ox = Math.floor((canvas.width - cols * cellSize) / 2);
        const oy = Math.floor((canvas.height - rows * cellSize) / 2);

        // Fog of war — darken cells far from player
        const fogRadius = 3;

        for (let y = 0; y < rows; y++) {
            for (let x = 0; x < cols; x++) {
                const dist = Math.abs(x - player.x) + Math.abs(y - player.y);
                const vis = Math.max(0, 1 - dist / (fogRadius + 1));

                const cx = ox + x * cellSize, cy = oy + y * cellSize;
                ctx.fillStyle = `rgba(15,15,30,${1 - vis * 0.7})`;
                ctx.fillRect(cx, cy, cellSize, cellSize);

                if (vis > 0.1) {
                    ctx.strokeStyle = `rgba(108,92,231,${vis * 0.5})`;
                    ctx.lineWidth = 2;
                    const cell = maze[y][x];
                    if (cell.right) { ctx.beginPath(); ctx.moveTo(cx + cellSize, cy); ctx.lineTo(cx + cellSize, cy + cellSize); ctx.stroke(); }
                    if (cell.bottom) { ctx.beginPath(); ctx.moveTo(cx, cy + cellSize); ctx.lineTo(cx + cellSize, cy + cellSize); ctx.stroke(); }
                    if (x === 0) { ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx, cy + cellSize); ctx.stroke(); }
                    if (y === 0) { ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + cellSize, cy); ctx.stroke(); }
                }
            }
        }

        // Exit
        ctx.fillStyle = '#00b894';
        ctx.fillRect(ox + exit.x * cellSize + 3, oy + exit.y * cellSize + 3, cellSize - 6, cellSize - 6);

        // Player
        ctx.fillStyle = '#00cec9';
        ctx.beginPath();
        ctx.arc(ox + player.x * cellSize + cellSize / 2, oy + player.y * cellSize + cellSize / 2, cellSize / 2 - 3, 0, Math.PI * 2);
        ctx.fill();

        // HUD
        ctx.fillStyle = '#fff';
        ctx.font = "bold 14px 'Inter', sans-serif";
        ctx.fillText('Level: ' + level, 10, 22);
        if (timeSetting !== 'normal') {
            ctx.fillStyle = '#f39c12';
            ctx.font = "11px 'Inter', sans-serif";
            ctx.fillText('(scores disabled)', 80, 22);
        }
        if (timeSetting === 'unlimited') {
            ctx.fillStyle = '#00b894';
            ctx.fillText('Time: \u221E', canvas.width - 100, 22);
        } else {
            ctx.fillStyle = timer < 5 ? '#e74c3c' : '#fff';
            ctx.fillText('Time: ' + Math.ceil(timer) + 's', canvas.width - 100, 22);
        }

        if (gameOver) {
            ctx.fillStyle = 'rgba(0,0,0,0.7)';
            ctx.fillRect(0, 0, canvas.width, canvas.height);
            ctx.fillStyle = '#e74c3c';
            ctx.font = "bold 28px 'Orbitron', sans-serif";
            ctx.textAlign = 'center';
            ctx.fillText('TIME UP!', canvas.width / 2, canvas.height / 2 - 15);
            ctx.fillStyle = '#fff';
            ctx.font = "16px 'Inter', sans-serif";
            ctx.fillText('Reached Level ' + level + ' | Score: ' + (level - 1) * 100, canvas.width / 2, canvas.height / 2 + 20);
            ctx.textAlign = 'left';
        }
    }

    function generateMaze(w, h) {
        const grid = [];
        for (let y = 0; y < h; y++) {
            grid[y] = [];
            for (let x = 0; x < w; x++) grid[y][x] = { right: true, bottom: true, visited: false };
        }

        const stack = [{ x: 0, y: 0 }];
        grid[0][0].visited = true;

        while (stack.length) {
            const cur = stack[stack.length - 1];
            const neighbors = [];
            if (cur.x > 0 && !grid[cur.y][cur.x - 1].visited) neighbors.push({ x: cur.x - 1, y: cur.y, dir: 'left' });
            if (cur.x < w - 1 && !grid[cur.y][cur.x + 1].visited) neighbors.push({ x: cur.x + 1, y: cur.y, dir: 'right' });
            if (cur.y > 0 && !grid[cur.y - 1][cur.x].visited) neighbors.push({ x: cur.x, y: cur.y - 1, dir: 'up' });
            if (cur.y < h - 1 && !grid[cur.y + 1][cur.x].visited) neighbors.push({ x: cur.x, y: cur.y + 1, dir: 'down' });

            if (neighbors.length === 0) { stack.pop(); continue; }
            const n = neighbors[Math.floor(Math.random() * neighbors.length)];
            if (n.dir === 'right') grid[cur.y][cur.x].right = false;
            if (n.dir === 'left') grid[n.y][n.x].right = false;
            if (n.dir === 'down') grid[cur.y][cur.x].bottom = false;
            if (n.dir === 'up') grid[n.y][n.x].bottom = false;
            grid[n.y][n.x].visited = true;
            stack.push(n);
        }
        return grid;
    }

    function getControls() { return 'Arrow keys or WASD — reach the green exit before time runs out'; }

    return { init, start, stop, getControls, setTime, getTimeSetting };
})();
