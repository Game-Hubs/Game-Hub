window.GameHub_dronedodge = (() => {
    let canvas, ctx, onScore;
    let drone, projectiles, particles, score, spawnTimer, difficulty, gameOver, raf, lastTime;

    function init(c, cx, cb) { canvas = c; ctx = cx; onScore = cb; }

    function start() {
        drone = { x: canvas.width / 2, y: canvas.height / 2, w: 24, h: 24 };
        projectiles = []; particles = []; score = 0; spawnTimer = 0; difficulty = 1; gameOver = false;
        lastTime = Date.now();
        canvas.addEventListener('mousemove', handleMouse);
        canvas.addEventListener('touchmove', handleTouch, { passive: false });
        cancelAnimationFrame(raf);
        tick();
    }

    function stop() {
        cancelAnimationFrame(raf);
        canvas.removeEventListener('mousemove', handleMouse);
        canvas.removeEventListener('touchmove', handleTouch);
    }

    function handleMouse(e) {
        const rect = canvas.getBoundingClientRect();
        const scaleX = canvas.width / rect.width;
        const scaleY = canvas.height / rect.height;
        drone.x = (e.clientX - rect.left) * scaleX;
        drone.y = (e.clientY - rect.top) * scaleY;
    }

    function handleTouch(e) {
        e.preventDefault();
        const rect = canvas.getBoundingClientRect();
        const scaleX = canvas.width / rect.width;
        const scaleY = canvas.height / rect.height;
        drone.x = (e.touches[0].clientX - rect.left) * scaleX;
        drone.y = (e.touches[0].clientY - rect.top) * scaleY;
    }

    function tick() {
        if (gameOver) return;
        const now = Date.now();
        const dt = Math.min((now - lastTime) / 1000, 0.05);
        lastTime = now;
        update(dt);
        draw();
        raf = requestAnimationFrame(tick);
    }

    function update(dt) {
        score += dt * 10;
        difficulty = 1 + Math.floor(score / 50) * 0.3;

        // Spawn projectiles
        spawnTimer -= dt;
        if (spawnTimer <= 0) {
            spawnTimer = Math.max(0.15, 0.6 / difficulty);
            spawnProjectile();
        }

        // Update projectiles
        for (let i = projectiles.length - 1; i >= 0; i--) {
            const p = projectiles[i];
            p.x += p.vx * dt;
            p.y += p.vy * dt;
            p.life -= dt;

            // Collision with drone
            const dx = p.x - drone.x, dy = p.y - drone.y;
            if (Math.sqrt(dx * dx + dy * dy) < p.r + 10) {
                gameOver = true;
                cancelAnimationFrame(raf);
                // Explosion
                for (let j = 0; j < 20; j++) {
                    const angle = Math.random() * Math.PI * 2;
                    const spd = 50 + Math.random() * 150;
                    particles.push({ x: drone.x, y: drone.y, vx: Math.cos(angle) * spd, vy: Math.sin(angle) * spd, life: 1, color: Math.random() > 0.5 ? '#e74c3c' : '#f39c12' });
                }
                onScore(Math.floor(score));
                draw();
                return;
            }

            if (p.life <= 0 || p.x < -50 || p.x > canvas.width + 50 || p.y < -50 || p.y > canvas.height + 50) {
                projectiles.splice(i, 1);
            }
        }

        // Update particles
        for (let i = particles.length - 1; i >= 0; i--) {
            const p = particles[i];
            p.x += p.vx * dt; p.y += p.vy * dt; p.life -= dt * 2;
            if (p.life <= 0) particles.splice(i, 1);
        }
    }

    function spawnProjectile() {
        const side = Math.floor(Math.random() * 4);
        let x, y, vx, vy;
        const spd = 120 + difficulty * 40;

        if (side === 0) { x = -10; y = Math.random() * canvas.height; } // left
        else if (side === 1) { x = canvas.width + 10; y = Math.random() * canvas.height; } // right
        else if (side === 2) { x = Math.random() * canvas.width; y = -10; } // top
        else { x = Math.random() * canvas.width; y = canvas.height + 10; } // bottom

        // Aim towards drone with some spread
        const angle = Math.atan2(drone.y - y, drone.x - x) + (Math.random() - 0.5) * 0.8;
        vx = Math.cos(angle) * spd;
        vy = Math.sin(angle) * spd;

        const types = ['bullet', 'missile', 'orb'];
        const type = types[Math.floor(Math.random() * types.length)];
        const r = type === 'missile' ? 6 : type === 'orb' ? 10 : 4;
        const color = type === 'missile' ? '#e74c3c' : type === 'orb' ? '#f39c12' : '#e74c3c';

        projectiles.push({ x, y, vx, vy, r, color, type, life: 5 });
    }

    function draw() {
        ctx.fillStyle = '#0a0a14';
        ctx.fillRect(0, 0, canvas.width, canvas.height);

        // Grid background
        ctx.strokeStyle = 'rgba(108,92,231,0.06)';
        for (let x = 0; x < canvas.width; x += 30) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, canvas.height); ctx.stroke(); }
        for (let y = 0; y < canvas.height; y += 30) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(canvas.width, y); ctx.stroke(); }

        // Projectiles
        for (const p of projectiles) {
            ctx.fillStyle = p.color;
            ctx.beginPath();
            ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
            ctx.fill();
            // Trail
            ctx.fillStyle = p.color.replace(')', ',0.3)').replace('rgb', 'rgba');
            ctx.beginPath();
            ctx.arc(p.x - p.vx * 0.02, p.y - p.vy * 0.02, p.r * 0.7, 0, Math.PI * 2);
            ctx.fill();
        }

        // Particles
        for (const p of particles) {
            ctx.globalAlpha = p.life;
            ctx.fillStyle = p.color;
            ctx.fillRect(p.x - 2, p.y - 2, 4, 4);
        }
        ctx.globalAlpha = 1;

        // Drone
        if (!gameOver) {
            ctx.fillStyle = '#00cec9';
            ctx.beginPath();
            ctx.arc(drone.x, drone.y, 12, 0, Math.PI * 2);
            ctx.fill();
            // Propellers
            ctx.strokeStyle = '#00cec9';
            ctx.lineWidth = 2;
            const t = Date.now() / 50;
            for (let i = 0; i < 4; i++) {
                const a = (i * Math.PI / 2) + t;
                ctx.beginPath();
                ctx.moveTo(drone.x + Math.cos(a) * 8, drone.y + Math.sin(a) * 8);
                ctx.lineTo(drone.x + Math.cos(a) * 18, drone.y + Math.sin(a) * 18);
                ctx.stroke();
            }
            ctx.lineWidth = 1;
            // Glow
            ctx.shadowColor = '#00cec9';
            ctx.shadowBlur = 15;
            ctx.fillStyle = 'rgba(0,206,201,0.3)';
            ctx.beginPath();
            ctx.arc(drone.x, drone.y, 16, 0, Math.PI * 2);
            ctx.fill();
            ctx.shadowBlur = 0;
        }

        // HUD
        ctx.fillStyle = '#fff';
        ctx.font = "bold 14px 'Inter', sans-serif";
        ctx.fillText('Score: ' + Math.floor(score), 10, 22);
        ctx.fillStyle = '#666';
        ctx.fillText('Difficulty: ' + difficulty.toFixed(1) + 'x', canvas.width - 130, 22);

        if (gameOver) {
            ctx.fillStyle = 'rgba(0,0,0,0.6)';
            ctx.fillRect(0, 0, canvas.width, canvas.height);
            // Still draw particles on top
            for (const p of particles) {
                ctx.globalAlpha = p.life;
                ctx.fillStyle = p.color;
                ctx.fillRect(p.x - 2, p.y - 2, 4, 4);
            }
            ctx.globalAlpha = 1;
            ctx.fillStyle = '#e74c3c';
            ctx.font = "bold 28px 'Orbitron', sans-serif";
            ctx.textAlign = 'center';
            ctx.fillText('DESTROYED', canvas.width / 2, canvas.height / 2 - 15);
            ctx.fillStyle = '#fff';
            ctx.font = "16px 'Inter', sans-serif";
            ctx.fillText('Score: ' + Math.floor(score), canvas.width / 2, canvas.height / 2 + 20);
            ctx.textAlign = 'left';
        }
    }

    function getControls() { return 'Move mouse to control drone — dodge all projectiles'; }

    return { init, start, stop, getControls };
})();
