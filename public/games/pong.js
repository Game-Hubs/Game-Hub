window.GameHub_pong = (() => {
    let canvas, ctx, onScore;
    let player, ai, ball, playerScore, aiScore, gameOver, raf;
    const PAD_W = 12, PAD_H = 80, BALL_R = 8, WIN = 5;

    function init(c, cx, cb) { canvas = c; ctx = cx; onScore = cb; }

    function start() {
        player = { y: canvas.height / 2 - PAD_H / 2 };
        ai = { y: canvas.height / 2 - PAD_H / 2 };
        playerScore = 0; aiScore = 0; gameOver = false;
        resetBall();
        document.addEventListener('keydown', handleKey);
        document.addEventListener('keyup', handleKeyUp);
        keys = {};
        cancelAnimationFrame(raf);
        tick();
    }

    function stop() {
        cancelAnimationFrame(raf);
        document.removeEventListener('keydown', handleKey);
        document.removeEventListener('keyup', handleKeyUp);
    }

    let keys = {};
    function handleKey(e) {
        keys[e.key] = true;
        if (['ArrowUp','ArrowDown','w','s'].includes(e.key)) e.preventDefault();
    }
    function handleKeyUp(e) { keys[e.key] = false; }

    function resetBall() {
        ball = {
            x: canvas.width / 2, y: canvas.height / 2,
            vx: (Math.random() > 0.5 ? 1 : -1) * 4,
            vy: (Math.random() - 0.5) * 6,
            speed: 4
        };
    }

    function tick() {
        if (gameOver) return;
        update();
        draw();
        raf = requestAnimationFrame(tick);
    }

    function update() {
        // Player movement
        const spd = 6;
        if (keys['ArrowUp'] || keys['w']) player.y -= spd;
        if (keys['ArrowDown'] || keys['s']) player.y += spd;
        player.y = Math.max(0, Math.min(canvas.height - PAD_H, player.y));

        // AI movement
        const aiCenter = ai.y + PAD_H / 2;
        const diff = ball.y - aiCenter;
        ai.y += Math.sign(diff) * Math.min(Math.abs(diff), 3.5);
        ai.y = Math.max(0, Math.min(canvas.height - PAD_H, ai.y));

        // Ball movement
        ball.x += ball.vx;
        ball.y += ball.vy;

        // Top/bottom bounce
        if (ball.y - BALL_R <= 0 || ball.y + BALL_R >= canvas.height) ball.vy *= -1;

        // Player paddle collision
        if (ball.x - BALL_R <= PAD_W + 15 && ball.y >= player.y && ball.y <= player.y + PAD_H && ball.vx < 0) {
            ball.vx = Math.abs(ball.vx) * 1.05;
            ball.vy += (ball.y - (player.y + PAD_H / 2)) * 0.15;
        }

        // AI paddle collision
        if (ball.x + BALL_R >= canvas.width - PAD_W - 15 && ball.y >= ai.y && ball.y <= ai.y + PAD_H && ball.vx > 0) {
            ball.vx = -Math.abs(ball.vx) * 1.05;
            ball.vy += (ball.y - (ai.y + PAD_H / 2)) * 0.15;
        }

        // Scoring
        if (ball.x < 0) { aiScore++; checkWin(); resetBall(); }
        if (ball.x > canvas.width) { playerScore++; checkWin(); resetBall(); }
    }

    function checkWin() {
        if (playerScore >= WIN || aiScore >= WIN) {
            gameOver = true;
            cancelAnimationFrame(raf);
            onScore(playerScore >= WIN ? playerScore * 100 : 0);
            draw();
        }
    }

    function draw() {
        ctx.fillStyle = '#0a0a14';
        ctx.fillRect(0, 0, canvas.width, canvas.height);

        // Center line
        ctx.setLineDash([8, 8]);
        ctx.strokeStyle = 'rgba(255,255,255,0.1)';
        ctx.beginPath();
        ctx.moveTo(canvas.width / 2, 0);
        ctx.lineTo(canvas.width / 2, canvas.height);
        ctx.stroke();
        ctx.setLineDash([]);

        // Paddles
        ctx.fillStyle = '#00cec9';
        ctx.fillRect(15, player.y, PAD_W, PAD_H);
        ctx.fillStyle = '#6c5ce7';
        ctx.fillRect(canvas.width - 15 - PAD_W, ai.y, PAD_W, PAD_H);

        // Ball
        ctx.fillStyle = '#fff';
        ctx.beginPath();
        ctx.arc(ball.x, ball.y, BALL_R, 0, Math.PI * 2);
        ctx.fill();

        // Scores
        ctx.fillStyle = 'rgba(255,255,255,0.3)';
        ctx.font = "bold 48px 'Orbitron', sans-serif";
        ctx.textAlign = 'center';
        ctx.fillText(playerScore, canvas.width / 4, 60);
        ctx.fillText(aiScore, canvas.width * 3 / 4, 60);
        ctx.textAlign = 'left';

        if (gameOver) {
            ctx.fillStyle = 'rgba(0,0,0,0.7)';
            ctx.fillRect(0, 0, canvas.width, canvas.height);
            ctx.fillStyle = playerScore >= WIN ? '#00cec9' : '#e74c3c';
            ctx.font = "bold 28px 'Orbitron', sans-serif";
            ctx.textAlign = 'center';
            ctx.fillText(playerScore >= WIN ? 'YOU WIN!' : 'YOU LOSE', canvas.width / 2, canvas.height / 2);
            ctx.textAlign = 'left';
        }
    }

    function getControls() { return 'Arrow Up/Down or W/S to move paddle'; }

    return { init, start, stop, getControls };
})();
