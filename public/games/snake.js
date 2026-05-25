window.GameHub_snake = (() => {
    let canvas, ctx, onScore;
    let snake, food, dir, nextDir, score, speed, gameOver, loop;
    const CELL = 20;
    let cols, rows;

    function init(c, cx, cb) {
        canvas = c; ctx = cx; onScore = cb;
    }

    function start() {
        cols = Math.floor(canvas.width / CELL);
        rows = Math.floor(canvas.height / CELL);
        snake = [{ x: Math.floor(cols / 2), y: Math.floor(rows / 2) }];
        dir = { x: 1, y: 0 };
        nextDir = { x: 1, y: 0 };
        score = 0;
        speed = 120;
        gameOver = false;
        placeFood();
        document.addEventListener('keydown', handleKey);
        clearInterval(loop);
        loop = setInterval(tick, speed);
    }

    function stop() {
        clearInterval(loop);
        document.removeEventListener('keydown', handleKey);
    }

    function handleKey(e) {
        const k = e.key;
        if ((k === 'ArrowUp' || k === 'w') && dir.y === 0) nextDir = { x: 0, y: -1 };
        if ((k === 'ArrowDown' || k === 's') && dir.y === 0) nextDir = { x: 0, y: 1 };
        if ((k === 'ArrowLeft' || k === 'a') && dir.x === 0) nextDir = { x: -1, y: 0 };
        if ((k === 'ArrowRight' || k === 'd') && dir.x === 0) nextDir = { x: 1, y: 0 };
        if (['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','w','a','s','d'].includes(k)) e.preventDefault();
    }

    function placeFood() {
        do {
            food = { x: Math.floor(Math.random() * cols), y: Math.floor(Math.random() * rows) };
        } while (snake.some(s => s.x === food.x && s.y === food.y));
    }

    function tick() {
        if (gameOver) return;
        dir = nextDir;
        const head = { x: snake[0].x + dir.x, y: snake[0].y + dir.y };

        if (head.x < 0 || head.x >= cols || head.y < 0 || head.y >= rows || snake.some(s => s.x === head.x && s.y === head.y)) {
            gameOver = true;
            clearInterval(loop);
            onScore(score);
            draw();
            return;
        }

        snake.unshift(head);
        if (head.x === food.x && head.y === food.y) {
            score += 10;
            placeFood();
            if (speed > 60) {
                speed -= 3;
                clearInterval(loop);
                loop = setInterval(tick, speed);
            }
        } else {
            snake.pop();
        }
        draw();
    }

    function draw() {
        ctx.fillStyle = '#0a0a14';
        ctx.fillRect(0, 0, canvas.width, canvas.height);

        // Grid
        ctx.strokeStyle = 'rgba(255,255,255,0.03)';
        for (let x = 0; x < cols; x++) for (let y = 0; y < rows; y++) ctx.strokeRect(x * CELL, y * CELL, CELL, CELL);

        // Food
        ctx.fillStyle = '#e74c3c';
        ctx.beginPath();
        ctx.arc(food.x * CELL + CELL / 2, food.y * CELL + CELL / 2, CELL / 2 - 2, 0, Math.PI * 2);
        ctx.fill();

        // Snake
        snake.forEach((s, i) => {
            const t = i / snake.length;
            ctx.fillStyle = i === 0 ? '#00cec9' : `rgba(108,92,231,${1 - t * 0.6})`;
            ctx.fillRect(s.x * CELL + 1, s.y * CELL + 1, CELL - 2, CELL - 2);
            if (i === 0) {
                ctx.fillStyle = '#fff';
                const ex = dir.x === 1 ? 12 : dir.x === -1 ? 4 : dir.y === 0 ? 8 : 8;
                const ey = dir.y === 1 ? 12 : dir.y === -1 ? 4 : 8;
                ctx.fillRect(s.x * CELL + ex - 1, s.y * CELL + ey - 1, 3, 3);
            }
        });

        // Score
        ctx.fillStyle = '#fff';
        ctx.font = "bold 14px 'Inter', sans-serif";
        ctx.fillText('Score: ' + score, 10, 20);

        if (gameOver) {
            ctx.fillStyle = 'rgba(0,0,0,0.7)';
            ctx.fillRect(0, 0, canvas.width, canvas.height);
            ctx.fillStyle = '#fff';
            ctx.font = "bold 28px 'Orbitron', sans-serif";
            ctx.textAlign = 'center';
            ctx.fillText('GAME OVER', canvas.width / 2, canvas.height / 2 - 15);
            ctx.font = "16px 'Inter', sans-serif";
            ctx.fillText('Score: ' + score, canvas.width / 2, canvas.height / 2 + 20);
            ctx.textAlign = 'left';
        }
    }

    function getControls() { return 'Arrow keys or WASD to move'; }

    return { init, start, stop, getControls };
})();
