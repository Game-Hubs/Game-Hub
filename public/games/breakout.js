window.GameHub_breakout = (() => {
    let canvas, ctx, onScore;
    let paddle, ball, bricks, score, lives, gameOver, raf, level, ballSpeed, transitioning;
    const BRICK_H = 20, PAD_H = 12, BALL_R = 6;
    const COLORS = ['#e74c3c', '#f39c12', '#f1c40f', '#00b894', '#6c5ce7', '#00cec9', '#e056a0', '#fff'];

    // Level definitions: each is a 2D array where numbers = brick HP (0=empty, 1=normal, 2=tough, 3=steel)
    const LEVELS = [
        // Level 1: Simple rows
        { name: "Warm Up", rows: 5, cols: 10, speed: 3, padW: 90,
          gen: (r, c) => 1 },
        // Level 2: Checkerboard
        { name: "Checkers", rows: 5, cols: 10, speed: 3.5, padW: 85,
          gen: (r, c) => (r + c) % 2 === 0 ? 1 : 0 },
        // Level 3: Diamond
        { name: "Diamond", rows: 7, cols: 11, speed: 3.5, padW: 85,
          gen: (r, c) => {
              const cx = 5, cy = 3;
              return Math.abs(r - cy) + Math.abs(c - cx) <= 3 ? 1 : 0;
          }},
        // Level 4: Fortress (with tough bricks)
        { name: "Fortress", rows: 6, cols: 10, speed: 4, padW: 80,
          gen: (r, c) => {
              if (r === 0) return 2;
              if (c === 0 || c === 9) return r < 4 ? 2 : 0;
              return r < 5 ? 1 : 0;
          }},
        // Level 5: Stripes
        { name: "Stripes", rows: 7, cols: 10, speed: 4, padW: 80,
          gen: (r, c) => r % 2 === 0 ? 1 : 0 },
        // Level 6: Invader
        { name: "Invader", rows: 7, cols: 11, speed: 4.5, padW: 75,
          gen: (r, c) => {
              const pattern = [
                [0,0,1,0,0,0,0,0,1,0,0],
                [0,0,0,1,0,0,0,1,0,0,0],
                [0,0,1,1,1,1,1,1,1,0,0],
                [0,1,1,0,1,1,1,0,1,1,0],
                [1,1,1,1,1,1,1,1,1,1,1],
                [1,0,1,1,1,1,1,1,1,0,1],
                [1,0,1,0,0,0,0,0,1,0,1],
              ];
              return pattern[r]?.[c] || 0;
          }},
        // Level 7: Steel wall
        { name: "Steel Wall", rows: 6, cols: 10, speed: 4.5, padW: 75,
          gen: (r, c) => {
              if (r === 0) return 3;
              if (r === 1) return 2;
              return 1;
          }},
        // Level 8: Zigzag
        { name: "Zigzag", rows: 8, cols: 10, speed: 5, padW: 70,
          gen: (r, c) => {
              const offset = r % 2 === 0 ? 0 : 1;
              return (c + offset) % 3 === 0 ? 0 : (r < 2 ? 2 : 1);
          }},
        // Level 9: Cross
        { name: "Cross", rows: 9, cols: 11, speed: 5, padW: 70,
          gen: (r, c) => {
              const cx = 5, cy = 4;
              if (r === cy || c === cx) return r === cy && c === cx ? 3 : 2;
              return 0;
          }},
        // Level 10: Final boss - full tough grid
        { name: "Final Boss", rows: 8, cols: 12, speed: 5.5, padW: 65,
          gen: (r, c) => {
              if (r < 2) return 3;
              if (r < 4) return 2;
              return 1;
          }}
    ];

    function init(c, cx, cb) { canvas = c; ctx = cx; onScore = cb; }

    function start() {
        score = 0; lives = 3; level = 0; gameOver = false; transitioning = false;
        startLevel();
        document.addEventListener('mousemove', handleMouse);
        document.addEventListener('keydown', handleKey);
        cancelAnimationFrame(raf);
        tick();
    }

    function stop() {
        cancelAnimationFrame(raf);
        document.removeEventListener('mousemove', handleMouse);
        document.removeEventListener('keydown', handleKey);
    }

    function startLevel() {
        const lvl = LEVELS[Math.min(level, LEVELS.length - 1)];
        ballSpeed = lvl.speed;
        paddle = { x: canvas.width / 2 - lvl.padW / 2, w: lvl.padW };
        ball = { x: canvas.width / 2, y: canvas.height - 40, vx: ballSpeed * (Math.random() > 0.5 ? 1 : -1), vy: -ballSpeed };
        buildBricks(lvl);
        transitioning = false;
    }

    function handleMouse(e) {
        const rect = canvas.getBoundingClientRect();
        const scaleX = canvas.width / rect.width;
        const mx = (e.clientX - rect.left) * scaleX;
        paddle.x = Math.max(0, Math.min(canvas.width - paddle.w, mx - paddle.w / 2));
    }

    function handleKey(e) {
        if (e.key === 'ArrowLeft') paddle.x = Math.max(0, paddle.x - 25);
        if (e.key === 'ArrowRight') paddle.x = Math.min(canvas.width - paddle.w, paddle.x + 25);
        if (['ArrowLeft','ArrowRight'].includes(e.key)) e.preventDefault();
    }

    function buildBricks(lvl) {
        bricks = [];
        const bw = (canvas.width - 20) / lvl.cols;
        for (let r = 0; r < lvl.rows; r++) {
            for (let c = 0; c < lvl.cols; c++) {
                const hp = lvl.gen(r, c);
                if (hp > 0) {
                    bricks.push({
                        x: 10 + c * bw, y: 50 + r * (BRICK_H + 4),
                        w: bw - 4, h: BRICK_H,
                        hp, maxHp: hp, row: r, alive: true
                    });
                }
            }
        }
    }

    function brickColor(b) {
        if (b.maxHp === 3) {
            return b.hp === 3 ? '#888' : b.hp === 2 ? '#999' : '#aaa';
        }
        if (b.maxHp === 2) {
            return b.hp === 2 ? '#e056a0' : '#f39c12';
        }
        // Normal bricks colored by row
        const idx = b.row % COLORS.length;
        return COLORS[idx];
    }

    function tick() {
        if (gameOver) return;
        if (!transitioning) update();
        draw();
        raf = requestAnimationFrame(tick);
    }

    function update() {
        ball.x += ball.vx;
        ball.y += ball.vy;

        // Wall bounce
        if (ball.x - BALL_R <= 0 || ball.x + BALL_R >= canvas.width) ball.vx *= -1;
        if (ball.y - BALL_R <= 0) ball.vy *= -1;

        // Paddle collision
        if (ball.y + BALL_R >= canvas.height - PAD_H - 10 && ball.x >= paddle.x && ball.x <= paddle.x + paddle.w && ball.vy > 0) {
            ball.vy = -Math.abs(ball.vy);
            ball.vx = ((ball.x - (paddle.x + paddle.w / 2)) / (paddle.w / 2)) * (ballSpeed + 1.5);
        }

        // Bottom — lose a life
        if (ball.y > canvas.height) {
            lives--;
            if (lives <= 0) {
                gameOver = true;
                cancelAnimationFrame(raf);
                onScore(score);
                draw();
                return;
            }
            ball.x = canvas.width / 2; ball.y = canvas.height - 40;
            ball.vx = ballSpeed * (Math.random() > 0.5 ? 1 : -1); ball.vy = -ballSpeed;
        }

        // Brick collision
        for (const b of bricks) {
            if (!b.alive) continue;
            if (ball.x + BALL_R > b.x && ball.x - BALL_R < b.x + b.w && ball.y + BALL_R > b.y && ball.y - BALL_R < b.y + b.h) {
                b.hp--;
                if (b.hp <= 0) {
                    b.alive = false;
                    score += b.maxHp * 10;
                } else {
                    score += 5;
                }
                ball.vy *= -1;
                break;
            }
        }

        // Level complete
        if (bricks.every(b => !b.alive)) {
            if (level >= LEVELS.length - 1) {
                // Beat all levels
                gameOver = true;
                cancelAnimationFrame(raf);
                onScore(score + lives * 100);
                draw();
                return;
            }
            // Next level transition
            transitioning = true;
            level++;
            score += lives * 50; // Bonus for remaining lives
            setTimeout(() => startLevel(), 1500);
        }
    }

    function draw() {
        ctx.fillStyle = '#0a0a14';
        ctx.fillRect(0, 0, canvas.width, canvas.height);

        // Bricks
        for (const b of bricks) {
            if (!b.alive) continue;
            ctx.fillStyle = brickColor(b);
            ctx.beginPath();
            ctx.roundRect(b.x, b.y, b.w, b.h, 3);
            ctx.fill();
            // Crack effect for damaged tough bricks
            if (b.hp < b.maxHp && b.maxHp > 1) {
                ctx.strokeStyle = 'rgba(0,0,0,0.4)';
                ctx.lineWidth = 1;
                ctx.beginPath();
                ctx.moveTo(b.x + b.w * 0.3, b.y);
                ctx.lineTo(b.x + b.w * 0.5, b.y + b.h * 0.5);
                ctx.lineTo(b.x + b.w * 0.7, b.y + b.h);
                ctx.stroke();
                if (b.hp < b.maxHp - 1) {
                    ctx.beginPath();
                    ctx.moveTo(b.x + b.w * 0.6, b.y);
                    ctx.lineTo(b.x + b.w * 0.4, b.y + b.h);
                    ctx.stroke();
                }
                ctx.lineWidth = 1;
            }
        }

        // Paddle
        ctx.fillStyle = '#00cec9';
        ctx.beginPath();
        ctx.roundRect(paddle.x, canvas.height - PAD_H - 10, paddle.w, PAD_H, 4);
        ctx.fill();

        // Ball
        ctx.fillStyle = '#fff';
        ctx.beginPath();
        ctx.arc(ball.x, ball.y, BALL_R, 0, Math.PI * 2);
        ctx.fill();
        // Ball trail
        ctx.fillStyle = 'rgba(255,255,255,0.15)';
        ctx.beginPath();
        ctx.arc(ball.x - ball.vx * 0.5, ball.y - ball.vy * 0.5, BALL_R * 0.7, 0, Math.PI * 2);
        ctx.fill();

        // HUD
        const lvl = LEVELS[Math.min(level, LEVELS.length - 1)];
        ctx.fillStyle = '#fff';
        ctx.font = "bold 14px 'Inter', sans-serif";
        ctx.fillText('Score: ' + score, 10, 25);
        ctx.textAlign = 'center';
        ctx.fillStyle = '#a29bfe';
        ctx.font = "bold 12px 'Orbitron', sans-serif";
        ctx.fillText('Level ' + (level + 1) + ' — ' + lvl.name, canvas.width / 2, 25);
        ctx.textAlign = 'right';
        ctx.fillStyle = '#e74c3c';
        ctx.font = "bold 14px 'Inter', sans-serif";
        ctx.fillText('\u2665'.repeat(lives), canvas.width - 10, 25);
        ctx.textAlign = 'left';

        // Level transition
        if (transitioning) {
            ctx.fillStyle = 'rgba(0,0,0,0.6)';
            ctx.fillRect(0, 0, canvas.width, canvas.height);
            ctx.fillStyle = '#00cec9';
            ctx.font = "bold 28px 'Orbitron', sans-serif";
            ctx.textAlign = 'center';
            ctx.fillText('Level ' + (level + 1), canvas.width / 2, canvas.height / 2 - 15);
            ctx.fillStyle = '#a29bfe';
            ctx.font = "16px 'Inter', sans-serif";
            ctx.fillText(LEVELS[Math.min(level, LEVELS.length - 1)].name, canvas.width / 2, canvas.height / 2 + 20);
            ctx.textAlign = 'left';
        }

        // Game over
        if (gameOver) {
            ctx.fillStyle = 'rgba(0,0,0,0.7)';
            ctx.fillRect(0, 0, canvas.width, canvas.height);
            const allCleared = level >= LEVELS.length - 1 && bricks.every(b => !b.alive);
            ctx.fillStyle = allCleared ? '#f1c40f' : '#fff';
            ctx.font = "bold 28px 'Orbitron', sans-serif";
            ctx.textAlign = 'center';
            if (allCleared) {
                ctx.fillText('ALL LEVELS CLEARED!', canvas.width / 2, canvas.height / 2 - 30);
                ctx.fillStyle = '#fff';
                ctx.font = "16px 'Inter', sans-serif";
                ctx.fillText('Final Score: ' + score, canvas.width / 2, canvas.height / 2 + 5);
                ctx.fillStyle = '#00cec9';
                ctx.fillText('You are a Breakout master!', canvas.width / 2, canvas.height / 2 + 30);
            } else {
                ctx.fillText('GAME OVER', canvas.width / 2, canvas.height / 2 - 15);
                ctx.fillStyle = '#888';
                ctx.font = "16px 'Inter', sans-serif";
                ctx.fillText('Level ' + (level + 1) + ' | Score: ' + score, canvas.width / 2, canvas.height / 2 + 20);
            }
            ctx.textAlign = 'left';
        }
    }

    function getControls() { return 'Mouse or Arrow keys to move paddle'; }

    return { init, start, stop, getControls };
})();
