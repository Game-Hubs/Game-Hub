// ===== PWA: Service Worker Registration =====
if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('/sw.js').catch(function() {});
}

// ===== PWA: Install Prompt =====
let _deferredInstallPrompt = null;

window.addEventListener('beforeinstallprompt', function(e) {
    e.preventDefault();
    _deferredInstallPrompt = e;
    // Install banner disabled for now
    // if (localStorage.getItem('gh_install_dismissed')) return;
    // showInstallBanner();
});

function showInstallBanner() {
    if (document.getElementById('installBanner')) return;
    const banner = document.createElement('div');
    banner.id = 'installBanner';
    banner.style.cssText = 'position:fixed;bottom:1.5rem;left:50%;transform:translateX(-50%);background:linear-gradient(135deg,#6c5ce7,#00cec9);color:white;padding:0.7rem 1.2rem;border-radius:12px;display:flex;align-items:center;gap:0.8rem;z-index:10000;box-shadow:0 8px 30px rgba(0,0,0,0.4);font-family:Inter,sans-serif;font-size:0.85rem;max-width:90vw;';
    banner.innerHTML = '<span style="font-size:1.3rem;">&#128241;</span><span>Install Game Hub as an app</span><button onclick="installApp()" style="background:white;color:#6c5ce7;border:none;padding:0.4rem 1rem;border-radius:6px;font-weight:600;cursor:pointer;font-family:Inter,sans-serif;font-size:0.8rem;white-space:nowrap;">Install</button><button onclick="dismissInstall()" style="background:none;border:none;color:rgba(255,255,255,0.7);cursor:pointer;font-size:1.2rem;padding:0 0.3rem;">&times;</button>';
    document.body.appendChild(banner);
}

function installApp() {
    if (!_deferredInstallPrompt) return;
    _deferredInstallPrompt.prompt();
    _deferredInstallPrompt.userChoice.then(function() {
        _deferredInstallPrompt = null;
        const b = document.getElementById('installBanner');
        if (b) b.remove();
    });
}

function dismissInstall() {
    localStorage.setItem('gh_install_dismissed', '1');
    const b = document.getElementById('installBanner');
    if (b) b.remove();
}

// ===== Mobile Menu =====
function toggleMenu() {
    const nav = document.querySelector('.nav-links');
    const hamburger = document.querySelector('.nav-hamburger');
    nav.classList.toggle('open');
    hamburger.classList.toggle('open');
}

// Close mobile menu when a link is clicked
document.querySelectorAll('.nav-link').forEach(link => {
    link.addEventListener('click', () => {
        document.querySelector('.nav-links').classList.remove('open');
        document.querySelector('.nav-hamburger').classList.remove('open');
    });
});

// ===== Donate Menu =====
function openDonateMenu() {
    const menu = document.getElementById('donateMenu');
    menu.classList.toggle('open');
}
document.addEventListener('click', (e) => {
    const menu = document.getElementById('donateMenu');
    const btn = document.querySelector('.btn-donate');
    if (menu && !menu.contains(e.target) && e.target !== btn) {
        menu.classList.remove('open');
    }
});

// ===== Smooth Scroll =====
document.querySelectorAll('a[href^="#"]').forEach(anchor => {
    anchor.addEventListener('click', function (e) {
        e.preventDefault();
        const target = document.querySelector(this.getAttribute('href'));
        if (target) {
            target.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
    });
});

// ===== Active Nav on Scroll =====
const sections = document.querySelectorAll('section[id]');
window.addEventListener('scroll', () => {
    const scrollY = window.scrollY + 100;
    sections.forEach(section => {
        const top = section.offsetTop;
        const height = section.offsetHeight;
        const id = section.getAttribute('id');
        const link = document.querySelector(`.nav-link[href="#${id}"]`);
        if (link) {
            if (scrollY >= top && scrollY < top + height) {
                document.querySelectorAll('.nav-link').forEach(l => l.classList.remove('active'));
                link.classList.add('active');
            }
        }
    });

    // Navbar background on scroll
    const navbar = document.querySelector('.navbar');
    if (window.scrollY > 50) {
        navbar.classList.add('scrolled');
    } else {
        navbar.classList.remove('scrolled');
    }
});

// ===== Events System =====
async function loadEvents() {
    let events = [];
    try {
        const res = await fetch('/api/events');
        if (res.ok) events = await res.json();
    } catch {}
    renderEvents(events);
}

function renderEvents(events) {
    const list = document.getElementById('eventsList');
    const noEvents = document.getElementById('noEvents');
    const eventCount = document.getElementById('eventCount');
    if (!list || !eventCount) return;

    const now = new Date();
    const upcoming = events.filter(e => new Date(e.date) > now);

    eventCount.textContent = upcoming.length;

    if (upcoming.length === 0) {
        list.style.display = 'none';
        noEvents.style.display = 'flex';
        return;
    }

    noEvents.style.display = 'none';
    list.style.display = 'flex';
    list.innerHTML = '';

    upcoming.sort((a, b) => new Date(a.date) - new Date(b.date));

    upcoming.forEach(event => {
        const eventDate = new Date(event.date);
        const options = { weekday: 'long', month: 'long', day: 'numeric', hour: 'numeric', minute: '2-digit' };
        const dateStr = eventDate.toLocaleDateString('en-US', options);
        const timeUntil = getTimeUntil(eventDate);

        const card = document.createElement('div');
        card.className = 'event-card';
        card.innerHTML = `
            <div class="event-date-badge">
                <span class="event-month">${escapeHtml(eventDate.toLocaleDateString('en-US', { month: 'short' }))}</span>
                <span class="event-day">${eventDate.getDate()}</span>
            </div>
            <div class="event-details">
                <h3 class="event-title">${escapeHtml(event.title)}</h3>
                <p class="event-time">${escapeHtml(dateStr)}</p>
                <p class="event-desc">${escapeHtml(event.description || '')}</p>
                ${event.game ? `<span class="event-game">${escapeHtml(event.game)}</span>` : ''}
            </div>
            <div class="event-countdown">${escapeHtml(timeUntil)}</div>
        `;
        list.appendChild(card);
    });
}

function getTimeUntil(date) {
    const now = new Date();
    const diff = date - now;
    if (diff <= 0) return 'Started';

    const days = Math.floor(diff / (1000 * 60 * 60 * 24));
    const hours = Math.floor((diff % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));

    if (days > 0) return `${days}d ${hours}h`;
    const mins = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
    return `${hours}h ${mins}m`;
}

loadEvents();
setInterval(loadEvents, 60000);

// ===== Roblox API Helper =====
// Try multiple CORS proxies in order
const PROXIES = [
    { users: 'https://users.roblox.com', groups: 'https://groups.roblox.com', thumbnails: 'https://thumbnails.roblox.com', games: 'https://games.roblox.com' },
    { users: 'https://users.roproxy.com', groups: 'https://groups.roproxy.com', thumbnails: 'https://thumbnails.roproxy.com', games: 'https://games.roproxy.com' }
];

async function tryFetch(urlBuilder, optionsBuilder) {
    for (const proxy of PROXIES) {
        try {
            const url = urlBuilder(proxy);
            const options = optionsBuilder ? optionsBuilder() : {};
            const res = await fetch(url, options);
            if (res.ok) return await res.json();
        } catch {}
    }
    return null;
}

// ===== Roblox Group Member Count =====
async function fetchMemberCount() {
    const memberEl = document.getElementById('memberCount');
    if (!memberEl) return;
    try {
        const res = await fetch('/api/group-info');
        if (res.ok) {
            const data = await res.json();
            memberEl.textContent = data.memberCount.toLocaleString();
        } else {
            memberEl.textContent = '--';
        }
    } catch {
        memberEl.textContent = '--';
    }
}
fetchMemberCount();

// ===== Game Data (signed-in only) =====
function showGameDataButtons() {
    document.querySelectorAll('.game-data-panel[data-universe]').forEach(panel => {
        panel.innerHTML = `<button class="btn btn-data" onclick="viewGameData(this, '${panel.dataset.universe}')">View Data</button>`;
    });
}

async function viewGameData(btn, universeId) {
    btn.textContent = 'Loading...';
    btn.disabled = true;
    const panel = btn.parentElement;

    try {
        const data = await tryFetch(p => `${p.games}/v1/games?universeIds=${universeId}`);
        if (data && data.data && data.data.length > 0) {
            const game = data.data[0];
            const playing = game.playing?.toLocaleString() || '0';
            const visits = game.visits?.toLocaleString() || '0';
            const favs = game.favoritedCount?.toLocaleString() || '0';
            const maxPlayers = game.maxPlayers || '?';

            panel.innerHTML = `
                <div class="game-data-row"><span>Playing Now</span><span class="game-data-val">${playing}</span></div>
                <div class="game-data-row"><span>Total Visits</span><span class="game-data-val">${visits}</span></div>
                <div class="game-data-row"><span>Favorites</span><span class="game-data-val">${favs}</span></div>
                <div class="game-data-row"><span>Max Players</span><span class="game-data-val">${maxPlayers}</span></div>
            `;
        } else {
            btn.textContent = 'Data unavailable';
        }
    } catch {
        btn.textContent = 'Data unavailable';
        btn.disabled = false;
    }
}

// ===== Player Stats (signed-in only) =====
function showPlayerStatsButtons() {
    document.querySelectorAll('.player-stats-panel[data-universe]').forEach(panel => {
        const universeId = panel.dataset.universe;
        panel.innerHTML = `<button class="btn btn-stats" onclick="viewMyStats(this, '${universeId}')">View My Stats</button>`;
    });
}

async function viewMyStats(btn, universeId) {
    const panel = btn.parentElement;
    panel.innerHTML = `<div class="player-stats-loading">Loading your stats...</div>`;

    try {
        const res = await fetch(`/api/game-data/${universeId}`);
        if (!res.ok) {
            panel.innerHTML = `<div class="player-stats-error">Failed to load stats</div>`;
            return;
        }
        const data = await res.json();

        if (!data.found) {
            panel.innerHTML = `<div class="player-stats-error">${data.message}</div>`;
            return;
        }

        // Build stats based on what data exists
        const stats = [];
        if (data.Scrap !== undefined) stats.push({ val: data.Scrap.toLocaleString(), label: 'Scrap' });
        if (data.Kills !== undefined) stats.push({ val: data.Kills.toLocaleString(), label: 'Kills' });
        if (data.Kills !== undefined && data.Deaths !== undefined) {
            const kd = data.Deaths > 0 ? (data.Kills / data.Deaths).toFixed(2) : data.Kills;
            stats.push({ val: kd, label: 'K/D' });
        }
        if (data.RankedRating !== undefined) stats.push({ val: data.RankedRating, label: 'Rating' });
        if (data.Level !== undefined) stats.push({ val: data.Level, label: 'Level' });
        if (data.XP !== undefined) stats.push({ val: data.XP.toLocaleString(), label: 'XP' });

        const ships = data.OwnedVehicles || [];
        const title = data.ProfileTitle || 'Rookie';
        const level = data.Level || 1;

        panel.innerHTML = `
            <div class="player-stats-card">
                <div class="player-stats-header">
                    <span class="player-stats-title">${title}</span>
                    <span class="player-stats-level">Level ${level}</span>
                </div>
                <div class="player-stats-grid">
                    ${stats.map(s => `<div class="player-stat"><span class="player-stat-val">${s.val}</span><span class="player-stat-label">${s.label}</span></div>`).join('')}
                </div>
                ${ships.length > 0 ? `
                <div class="player-stats-ships">
                    <span class="player-stat-label">Ships Owned: ${ships.length}</span>
                    <div class="ship-list">${ships.map(s => `<span class="ship-tag">${s.replace(/_/g, ' ')}</span>`).join('')}</div>
                </div>` : ''}
            </div>
        `;
    } catch {
        panel.innerHTML = `<div class="player-stats-error">Failed to load stats</div>`;
    }
}

// ===== Global Particles — scroll-driven =====
const particleData = [];
let lastScroll = 0;

function createGlobalParticles() {
    const container = document.getElementById('globalParticles');
    if (!container) return;

    const colors = [
        'rgba(108, 92, 231, 0.5)',
        'rgba(0, 206, 201, 0.4)',
        'rgba(255, 255, 255, 0.2)',
        'rgba(108, 92, 231, 0.3)',
        'rgba(0, 206, 201, 0.3)',
    ];

    for (let i = 0; i < 60; i++) {
        const particle = document.createElement('div');
        particle.className = 'g-particle';
        const x = Math.random() * 100;
        const y = Math.random() * 100;
        const size = (1 + Math.random() * 3) + 'px';
        particle.style.left = x + '%';
        particle.style.top = y + '%';
        particle.style.width = size;
        particle.style.height = size;
        particle.style.background = colors[Math.floor(Math.random() * colors.length)];
        container.appendChild(particle);
        particleData.push({
            el: particle,
            speed: 0.3 + Math.random() * 0.7,
            drift: (Math.random() - 0.5) * 0.3,
            floatX: Math.random() * Math.PI * 2,
            floatY: Math.random() * Math.PI * 2,
            floatSpeedX: 0.3 + Math.random() * 0.5,
            floatSpeedY: 0.2 + Math.random() * 0.4,
            floatRadius: 5 + Math.random() * 15,
            offsetX: 0,
            offsetY: 0
        });
    }
}
createGlobalParticles();

// Scroll movement
window.addEventListener('scroll', () => {
    lastScroll = window.scrollY;
}, { passive: true });

// Ambient float + scroll combined
function animateParticles() {
    const time = Date.now() * 0.001;
    particleData.forEach(p => {
        const floatX = Math.sin(time * p.floatSpeedX + p.floatX) * p.floatRadius;
        const floatY = Math.cos(time * p.floatSpeedY + p.floatY) * p.floatRadius;
        const scrollX = lastScroll * p.drift * 0.05;
        const scrollY = -lastScroll * p.speed * 0.15;
        p.el.style.transform = `translate(${scrollX + floatX}px, ${scrollY + floatY}px)`;
    });
    requestAnimationFrame(animateParticles);
}
animateParticles();

// ===== Tools: Generators =====
const pick = arr => arr[Math.floor(Math.random() * arr.length)];

const gameThemes = ['Space', 'Medieval', 'Underwater', 'Post-Apocalyptic', 'Cyberpunk', 'Fantasy', 'Wild West', 'Pirate', 'Jungle', 'Arctic', 'Volcanic', 'Steampunk', 'Alien Planet', 'Haunted', 'Sky Islands', 'Ancient Egypt', 'Neon City', 'Dinosaur Era', 'Samurai', 'Viking', 'Zombie Wasteland', 'Candy World', 'Dream World', 'Prison', 'School', 'Hospital', 'Abandoned Mall', 'Underground Bunker', 'Cloud Kingdom', 'Enchanted Forest', 'Toy World', 'Robot Factory', 'Time Travel', 'Parallel Universe', 'Deep Space Station', 'Haunted Carnival', 'Sunken City', 'Desert Ruins', 'Crystal Caves', 'Floating Fortress'];
const gameGoals = ['survive waves of enemies', 'build and defend a base', 'race to the finish', 'solve puzzles to escape', 'collect resources and craft items', 'capture territory from other teams', 'explore and discover secrets', 'complete quests for NPCs', 'compete in an arena battle', 'manage a business empire', 'protect a VIP player', 'navigate an obstacle course', 'trade and negotiate with players', 'tame and battle creatures', 'infiltrate an enemy fortress', 'deliver cargo across dangerous terrain', 'cook meals and serve customers', 'mine and sell rare ores', 'hack into computer systems', 'grow and manage a farm', 'run a city as mayor', 'train an army and conquer lands', 'steal treasure without getting caught', 'photograph rare creatures', 'repair and fly broken vehicles', 'survive natural disasters', 'escape a sinking ship', 'win a talent show', 'climb an infinite tower', 'hunt bounties on other players', 'solve a murder mystery', 'outrun a deadly storm', 'smuggle goods past guards', 'rescue hostages from enemies', 'excavate ancient artifacts', 'run a space station', 'design and sell custom items', 'lead an expedition into the unknown', 'fend off an alien invasion', 'perform heists with your crew'];
const gameTwists = ['but the map shrinks over time', 'with a day/night cycle that changes gameplay', 'where dead players become ghosts that can help or hinder', 'with random events that shake things up', 'where you can betray your teammates', 'but everything is upside down', 'with a leaderboard that resets every hour', 'where your abilities change randomly', 'but you can only see nearby', 'with a traitor among the group', 'but gravity shifts every 30 seconds', 'where the weather affects your stats', 'but your health slowly drains over time', 'where the floor is randomly lava', 'with a karma system that rewards or punishes you', 'but every death makes enemies stronger', 'where players vote on rule changes each round', 'but you swap teams halfway through', 'where the map generates randomly each game', 'but there is only one life', 'with a bounty system on top players', 'where NPCs remember how you treated them', 'but tools and weapons break over time', 'where a giant monster roams the map', 'but you get smaller every time you die', 'with portals that teleport you randomly', 'where eliminated players control traps', 'but resources become scarcer over time', 'with a fog of war hiding unexplored areas', 'where alliances can be formed and broken'];

function generateIdea() {
    const selected = document.getElementById('themeSelect').value;
    const theme = selected || pick(gameThemes);
    const goal = pick(gameGoals);
    const twist = pick(gameTwists);
    document.getElementById('ideaOutput').textContent = `A ${theme.toLowerCase()} game where players ${goal}, ${twist}.`;
}

const nameKeywords = {
    space: ['Stellar', 'Nova', 'Orbit', 'Cosmic', 'Astro', 'Galaxy', 'Nebula', 'Star', 'Void', 'Pulsar', 'Solar', 'Lunar', 'Comet', 'Meteor', 'Eclipse'],
    shoot: ['Blitz', 'Strike', 'Barrage', 'Havoc', 'Trigger', 'Crossfire', 'Blast', 'Bullet', 'Recoil', 'Arsenal', 'Gunner', 'Salvo', 'Rounds'],
    drone: ['Drone', 'Mech', 'Bot', 'Rotor', 'Hover', 'Wing', 'Propel', 'Aero', 'Vector', 'Skycraft', 'Raptor'],
    fight: ['Clash', 'Brawl', 'Fury', 'Rampage', 'Combat', 'Duel', 'Frenzy', 'Rumble', 'Knockout', 'Smash', 'Vendetta'],
    race: ['Turbo', 'Drift', 'Nitro', 'Rush', 'Velocity', 'Sprint', 'Burnout', 'Apex', 'Throttle', 'Torque', 'Redline'],
    build: ['Craft', 'Forge', 'Construct', 'Blueprint', 'Foundation', 'Architect', 'Maker', 'Assembly', 'Workshop', 'Hammer'],
    surviv: ['Survival', 'Endurance', 'Last Stand', 'Outlast', 'Refuge', 'Remnant', 'Holdout', 'Persist', 'Stranded', 'Resilience'],
    horror: ['Shadow', 'Phantom', 'Dread', 'Haunted', 'Nightmare', 'Dark', 'Whisper', 'Terror', 'Creep', 'Sinister', 'Abyss', 'Wraith'],
    water: ['Aqua', 'Tide', 'Depths', 'Abyss', 'Ocean', 'Reef', 'Mariner', 'Trident', 'Coral', 'Leviathan', 'Tsunami', 'Kraken'],
    war: ['Warzone', 'Siege', 'Conquest', 'Frontline', 'Battalion', 'Valor', 'Outpost', 'Trenches', 'Command', 'Armada', 'Legion'],
    speed: ['Hyper', 'Turbo', 'Rapid', 'Flash', 'Sonic', 'Warp', 'Bolt', 'Dash', 'Zoom', 'Streak'],
    magic: ['Arcane', 'Mystic', 'Enchanted', 'Rune', 'Sorcery', 'Grimoire', 'Spell', 'Alchemy', 'Hex', 'Ritual', 'Elemental'],
    zombie: ['Undead', 'Infected', 'Outbreak', 'Horde', 'Decay', 'Rotten', 'Plague', 'Corpse', 'Risen', 'Patient Zero'],
    tower: ['Tower', 'Bastion', 'Citadel', 'Fortress', 'Spire', 'Rampart', 'Keep', 'Stronghold', 'Watchtower', 'Pinnacle'],
    obby: ['Obby', 'Parkour', 'Leap', 'Climb', 'Ascend', 'Jump', 'Bounce', 'Vault', 'Skywalk', 'Freerun'],
    pirate: ['Buccaneer', 'Corsair', 'Plunder', 'Anchor', 'Jolly', 'Broadside', 'Cutlass', 'Treasure', 'Seafarer', 'Maelstrom'],
    ninja: ['Shinobi', 'Katana', 'Stealth', 'Shuriken', 'Ronin', 'Silent', 'Blade', 'Kunoichi', 'Sensei'],
    robot: ['Circuit', 'Chrome', 'Titanium', 'Automaton', 'Synth', 'Core', 'Protocol', 'Override', 'Mainframe'],
    king: ['Royal', 'Crown', 'Throne', 'Dynasty', 'Sovereign', 'Regent', 'Monarch', 'Empire', 'Dominion'],
    tycoon: ['Mogul', 'Baron', 'Empire', 'Fortune', 'Magnate', 'Venture', 'Capital', 'Tycoon', 'Industry'],
    pet: ['Critter', 'Companion', 'Paws', 'Tamer', 'Beastly', 'Hatchling', 'Adopt', 'Creature', 'Wild'],
    island: ['Isle', 'Atoll', 'Castaway', 'Shore', 'Archipelago', 'Oasis', 'Lagoon', 'Paradise', 'Tropica'],
    cop: ['Badge', 'Patrol', 'Chase', 'Siren', 'Justice', 'Pursuit', 'Lockdown', 'Fugitive', 'Precinct'],
    car: ['Motor', 'Chassis', 'Piston', 'Garage', 'Cruiser', 'Roadster', 'Speedway', 'Burnout', 'Engine'],
};
const genericPrefixes = ['Shadow', 'Neon', 'Cyber', 'Storm', 'Crystal', 'Iron', 'Dark', 'Sky', 'Frost', 'Blaze', 'Void', 'Star', 'Thunder', 'Phantom', 'Quantum', 'Hyper', 'Mega', 'Ultra', 'Turbo', 'Pixel', 'Crimson', 'Apex', 'Omega', 'Echo', 'Titan', 'Primal', 'Savage', 'Elite', 'Rogue', 'Inferno', 'Zero', 'Onyx', 'Cobalt', 'Venom', 'Ember'];
const genericSuffixes = ['Quest', 'Wars', 'Tycoon', 'Legends', 'Realms', 'Clash', 'Runner', 'Survival', 'Arena', 'Empire', 'Frontier', 'Odyssey', 'Strike', 'Drift', 'Fortress', 'Havoc', 'Surge', 'Rivals', 'Blitz', 'Obby', 'Mayhem', 'Protocol', 'Uprising', 'Dominion', 'Onslaught', 'Chronicles', 'Rampage', 'Tactics', 'Reckoning', 'Showdown', 'Genesis', 'Gauntlet', 'Vendetta', 'Nexus', 'Unleashed'];

function generateName() {
    const desc = document.getElementById('nameDesc').value.trim().toLowerCase();
    const output = document.getElementById('nameOutput');

    // Find matching keywords from description
    let matched = [];
    for (const [key, words] of Object.entries(nameKeywords)) {
        if (desc.includes(key)) matched.push(...words);
    }

    const prefixes = matched.length > 0 ? matched : genericPrefixes;
    const suffixes = matched.length > 0 ? genericSuffixes : genericSuffixes;

    const names = [];
    for (let i = 0; i < 3; i++) {
        const p = pick(prefixes);
        const s = pick(suffixes);
        const separators = [' ', ': ', ' - ', ' '];
        const sep = pick(separators);
        let name = `${p}${sep}${s}`;
        // Avoid duplicates
        if (!names.includes(name)) names.push(name);
        else names.push(`${pick(genericPrefixes)} ${p}`);
    }

    output.innerHTML = names.map(n => `<div>${n}</div>`).join('');
}

const genres = ['Horror', 'Racing', 'Tycoon', 'RPG', 'Simulator', 'Obby', 'FPS', 'Tower Defense', 'Survival', 'Puzzle', 'Platformer', 'Fighting', 'Strategy', 'Sandbox', 'Social', 'Rhythm', 'Stealth', 'Cooking', 'Farming', 'Detective', 'Battle Royale', 'Dungeon Crawler', 'City Builder', 'Pet Collector', 'Escape Room', 'Sports', 'Card Game', 'Base Building', 'Idle Clicker', 'Heist', 'Naval Combat', 'Mech Battler', 'Rogue-like', 'Mining', 'Trading', 'Zombie Defense', 'Space Exploration', 'Anime Fighter', 'Superhero', 'Pirate Adventure'];

function generateGenreMashup() {
    let g1 = pick(genres);
    let g2 = pick(genres);
    while (g2 === g1) g2 = pick(genres);
    const descriptions = [
        `${g1} + ${g2}: Imagine a game that combines the mechanics of a ${g1.toLowerCase()} with the feel of a ${g2.toLowerCase()}.`,
        `${g1} meets ${g2}: What if you took ${g1.toLowerCase()} gameplay and added ${g2.toLowerCase()} elements?`,
        `${g1} x ${g2}: A unique blend — ${g1.toLowerCase()} core loop with ${g2.toLowerCase()} twists.`
    ];
    document.getElementById('genreOutput').textContent = pick(descriptions);
}

// ===== Tools: Color Picker =====
function generateColor() {
    const hex = document.getElementById('colorPicker').value;
    const r = parseInt(hex.slice(1, 3), 16);
    const g = parseInt(hex.slice(3, 5), 16);
    const b = parseInt(hex.slice(5, 7), 16);
    const h = r / 255, s = g / 255, v = b / 255;
    document.getElementById('colorOutput').innerHTML =
        `<div style="margin-bottom:4px"><strong>Color3.fromRGB(${r}, ${g}, ${b})</strong></div>` +
        `<div style="font-size:0.8rem;color:#888">Color3.new(${h.toFixed(3)}, ${s.toFixed(3)}, ${v.toFixed(3)})</div>` +
        `<div style="width:100%;height:20px;border-radius:4px;margin-top:6px;background:${hex}"></div>`;
}

// ===== Tools: CFrame Builder =====
function generateCFrame() {
    const x = document.getElementById('cfX').value || 0;
    const y = document.getElementById('cfY').value || 0;
    const z = document.getElementById('cfZ').value || 0;
    const rx = document.getElementById('cfRX').value || 0;
    const ry = document.getElementById('cfRY').value || 0;
    const rz = document.getElementById('cfRZ').value || 0;
    const out = document.getElementById('cframeOutput');
    if (Number(rx) === 0 && Number(ry) === 0 && Number(rz) === 0) {
        out.textContent = `CFrame.new(${x}, ${y}, ${z})`;
    } else {
        out.innerHTML =
            `<div>CFrame.new(${x}, ${y}, ${z})</div>` +
            `<div>* CFrame.Angles(</div>` +
            `<div>&nbsp;&nbsp;math.rad(${rx}),</div>` +
            `<div>&nbsp;&nbsp;math.rad(${ry}),</div>` +
            `<div>&nbsp;&nbsp;math.rad(${rz})</div>` +
            `<div>)</div>`;
    }
}

// ===== Tools: Tween Generator =====
function generateTween() {
    const style = document.getElementById('tweenStyle').value;
    const dir = document.getElementById('tweenDir').value;
    const dur = document.getElementById('tweenDur').value || 1;
    const prop = document.getElementById('tweenProp').value || 'Position';
    document.getElementById('tweenOutput').textContent =
`local TweenService = game:GetService("TweenService")

local tweenInfo = TweenInfo.new(
    ${dur},
    ${style},
    ${dir}
)

local tween = TweenService:Create(
    script.Parent,
    tweenInfo,
    { ${prop} = --[[ target value ]] }
)

tween:Play()`;
}

// ===== Tools: RemoteEvent Template =====
function generateRemote() {
    const name = document.getElementById('remoteName').value || 'MyRemote';
    const dir = document.getElementById('remoteDir').value;
    const out = document.getElementById('remoteOutput');
    if (dir === 'client-to-server') {
        out.textContent =
`-- SERVER SCRIPT (ServerScriptService)
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local remote = Instance.new("RemoteEvent")
remote.Name = "${name}"
remote.Parent = ReplicatedStorage

remote.OnServerEvent:Connect(function(player, data)
    print(player.Name .. " fired ${name}", data)
    -- Handle the request here
end)

-- LOCAL SCRIPT (StarterPlayerScripts)
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local remote = ReplicatedStorage:WaitForChild("${name}")

remote:FireServer({ action = "example" })`;
    } else {
        out.textContent =
`-- SERVER SCRIPT (ServerScriptService)
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local remote = Instance.new("RemoteEvent")
remote.Name = "${name}"
remote.Parent = ReplicatedStorage

-- Fire to a specific player
remote:FireClient(player, { message = "Hello!" })

-- LOCAL SCRIPT (StarterPlayerScripts)
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local remote = ReplicatedStorage:WaitForChild("${name}")

remote.OnClientEvent:Connect(function(data)
    print("Server sent:", data)
end)`;
    }
}

// ===== Tools: Economy Calculator =====
function calculateEconomy() {
    const rate = parseFloat(document.getElementById('econRate').value) || 1;
    const itemsStr = document.getElementById('econItems').value;
    const prices = itemsStr.split(',').map(s => parseFloat(s.trim())).filter(n => !isNaN(n));
    if (prices.length === 0) {
        document.getElementById('econOutput').textContent = 'Enter at least one item price';
        return;
    }
    const total = prices.reduce((a, b) => a + b, 0);
    const totalMins = total / rate;
    const lines = prices.map((p, i) => {
        const mins = p / rate;
        const timeStr = mins >= 60 ? `${(mins / 60).toFixed(1)}h` : `${Math.ceil(mins)}m`;
        return `Item ${i + 1} (${p.toLocaleString()} coins): ${timeStr}`;
    });
    const totalStr = totalMins >= 60 ? `${(totalMins / 60).toFixed(1)} hours` : `${Math.ceil(totalMins)} minutes`;
    lines.push(`\nTotal to buy all: ${total.toLocaleString()} coins (${totalStr})`);
    if (totalMins < 30) lines.push('⚠️ Progression seems too fast — players may run out of things to buy quickly.');
    else if (totalMins > 600) lines.push('⚠️ Very long grind — consider adding bonus rewards or daily multipliers.');
    else lines.push('✓ Pacing looks reasonable!');
    document.getElementById('econOutput').textContent = lines.join('\n');
}

// ===== Tools: Loot Table Simulator =====
function simulateLoot() {
    const items = document.getElementById('lootItems').value.split(',').map(s => s.trim()).filter(Boolean);
    const rates = document.getElementById('lootRates').value.split(',').map(s => parseFloat(s.trim())).filter(n => !isNaN(n));
    if (items.length === 0 || items.length !== rates.length) {
        document.getElementById('lootOutput').textContent = 'Items and rates must match';
        return;
    }
    const totalRate = rates.reduce((a, b) => a + b, 0);
    const counts = new Array(items.length).fill(0);
    for (let i = 0; i < 1000; i++) {
        let roll = Math.random() * totalRate;
        for (let j = 0; j < rates.length; j++) {
            roll -= rates[j];
            if (roll <= 0) { counts[j]++; break; }
        }
    }
    const lines = items.map((item, i) =>
        `${item}: ${counts[i]} drops (${(counts[i] / 10).toFixed(1)}%) — expected ${rates[i]}%`
    );
    document.getElementById('lootOutput').textContent = lines.join('\n');
}

// ===== Tools: DataStore Size Estimator =====
function estimateDataStore() {
    const input = document.getElementById('dsInput').value.trim();
    if (!input) {
        document.getElementById('dsOutput').textContent = 'Paste a JSON structure above';
        return;
    }
    try {
        JSON.parse(input);
    } catch {
        document.getElementById('dsOutput').textContent = 'Invalid JSON — check your syntax';
        return;
    }
    const bytes = new Blob([input]).size;
    const kb = (bytes / 1024).toFixed(2);
    const maxKB = 4096;
    const pct = ((bytes / 1024 / maxKB) * 100).toFixed(3);
    let status = '';
    if (bytes / 1024 < 100) status = '✓ Well within limits';
    else if (bytes / 1024 < 2048) status = '⚠️ Moderate size — watch for growth';
    else status = '🚨 Close to the 4MB limit!';
    document.getElementById('dsOutput').textContent =
        `Size: ${bytes.toLocaleString()} bytes (${kb} KB)\n` +
        `Usage: ${pct}% of 4MB limit\n` +
        status;
}

// ===== Tools: Script Snippets =====
const snippets = {
    killbrick:
`-- Script inside a Part
script.Parent.Touched:Connect(function(hit)
    local humanoid = hit.Parent:FindFirstChild("Humanoid")
    if humanoid then
        humanoid.Health = 0
    end
end)`,
    teleporter:
`-- Script inside Part A, teleports to Part B
local destination = workspace:WaitForChild("TeleportPartB")

script.Parent.Touched:Connect(function(hit)
    local humanoid = hit.Parent:FindFirstChild("Humanoid")
    if humanoid then
        hit.Parent:SetPrimaryPartCFrame(
            destination.CFrame + Vector3.new(0, 3, 0)
        )
    end
end)`,
    leaderboard:
`-- Script in ServerScriptService
local Players = game:GetService("Players")

Players.PlayerAdded:Connect(function(player)
    local leaderstats = Instance.new("Folder")
    leaderstats.Name = "leaderstats"
    leaderstats.Parent = player

    local coins = Instance.new("IntValue")
    coins.Name = "Coins"
    coins.Value = 0
    coins.Parent = leaderstats
end)`,
    clickdetector:
`-- Script inside a Part with a ClickDetector
local clickDetector = script.Parent:FindFirstChildOrCreate("ClickDetector")
clickDetector.MaxActivationDistance = 10

clickDetector.MouseClick:Connect(function(player)
    print(player.Name .. " clicked!")
end)`,
    respawn:
`-- Script in ServerScriptService
local Players = game:GetService("Players")

Players.PlayerAdded:Connect(function(player)
    player.CharacterAdded:Connect(function(character)
        local humanoid = character:WaitForChild("Humanoid")
        humanoid.Died:Connect(function()
            task.wait(3) -- wait 3 seconds
            player:LoadCharacter()
        end)
    end)
end)`,
    debounce:
`-- Debounce pattern to prevent spam
local debounce = false

script.Parent.Touched:Connect(function(hit)
    if debounce then return end
    local humanoid = hit.Parent:FindFirstChild("Humanoid")
    if not humanoid then return end

    debounce = true
    -- Do your action here
    print(hit.Parent.Name .. " touched!")
    task.wait(1) -- cooldown
    debounce = false
end)`,
    datastore:
`-- Script in ServerScriptService
local DataStoreService = game:GetService("DataStoreService")
local Players = game:GetService("Players")
local store = DataStoreService:GetDataStore("PlayerData_v1")

Players.PlayerAdded:Connect(function(player)
    local key = "Player_" .. player.UserId
    local success, data = pcall(store.GetAsync, store, key)
    if success and data then
        -- Load data
        print("Loaded data for " .. player.Name)
    end
end)

Players.PlayerRemoving:Connect(function(player)
    local key = "Player_" .. player.UserId
    local data = { Coins = 0, Level = 1 }
    pcall(store.SetAsync, store, key, data)
end)`
};

function showSnippet() {
    const key = document.getElementById('snippetSelect').value;
    document.getElementById('snippetOutput').textContent = snippets[key] || '';
}

// ===== Tool Output: Copy Button =====
function setupToolCopy() {
    document.querySelectorAll('.tool-output').forEach(el => {
        // Remove old copy buttons if content changed
        const existing = el.querySelector('.tool-copy-btn');
        const hasContent = el.textContent.replace('Copy', '').replace('Copied!', '').trim().length > 0;

        if (!hasContent) {
            if (existing) existing.remove();
            return;
        }

        if (existing) return; // already has a button and content hasn't been cleared

        const btn = document.createElement('button');
        btn.className = 'tool-copy-btn';
        btn.textContent = 'Copy';
        btn.addEventListener('click', (e) => {
            e.stopPropagation();
            // Get text content excluding the button itself
            const clone = el.cloneNode(true);
            clone.querySelectorAll('.tool-copy-btn').forEach(b => b.remove());
            const text = clone.textContent.trim();
            if (!text) return;
            copyText(text).then(() => {
                btn.textContent = 'Copied!';
                btn.classList.add('copied');
                setTimeout(() => {
                    btn.textContent = 'Copy';
                    btn.classList.remove('copied');
                }, 2000);
            });
        });
        el.appendChild(btn);
    });
}

// Watch for content changes in tool outputs to add/update copy buttons
const toolsSection = document.getElementById('tools');
if (toolsSection) {
    new MutationObserver(setupToolCopy).observe(toolsSection, { childList: true, subtree: true, characterData: true });
}
setupToolCopy();

// ===== Auth System =====
let _currentUser = null;

async function checkAuth() {
    const navAuth = document.getElementById('navAuth');
    if (!navAuth) return;

    try {
        const res = await fetch('/auth/me');
        if (res.ok) {
            const user = await res.json();
            _currentUser = user;
            showLoggedIn(user);
            showGameDataButtons();
            showPlayerStatsButtons();
            fetchGroupRank(user.id);
            // Show notification bell and load notifications
            const notifWrapper = document.getElementById('notifWrapper');
            if (notifWrapper) {
                notifWrapper.style.display = '';
                loadNotifications();
                setInterval(loadNotifications, 30000);
            }
        } else {
            showLoginButton();
        }
    } catch {
        showLoginButton();
    }
}

function showLoginButton() {
    const navAuth = document.getElementById('navAuth');
    navAuth.innerHTML = `<a href="/auth/login" class="btn btn-login">Login with Roblox</a>`;
}

function showLoggedIn(user) {
    const navAuth = document.getElementById('navAuth');
    const avatarSrc = user.picture || '';
    navAuth.innerHTML = `
        <div class="user-profile">
            ${avatarSrc ? `<a href="/profile.html"><img src="${avatarSrc}" alt="Avatar" class="user-avatar-small" style="cursor:pointer;"></a>` : ''}
            <a href="/profile.html" class="nav-profile-link">${user.displayName || user.name}</a>
            <a href="/auth/logout" class="btn btn-logout">Logout</a>
        </div>
    `;
    // Check if user is admin and show admin button
    checkAdminAccess();
}

async function checkAdminAccess() {
    try {
        const res = await fetch('/api/admin-check');
        if (res.ok) {
            const navAuth = document.getElementById('navAuth');
            if (navAuth) {
                const adminBtn = document.createElement('a');
                adminBtn.href = '/admin.html';
                adminBtn.className = 'btn btn-admin';
                adminBtn.textContent = 'Admin';
                navAuth.insertBefore(adminBtn, navAuth.firstChild);
            }
        }
    } catch {}
}

async function fetchGroupRank(userId) {
    try {
        const res = await fetch(`/api/group-rank/${userId}`);
        if (!res.ok) return;
        const data = await res.json();

        if (data.inGroup) {
            // Update the hero "Join the Group" button to show rank
            const joinBtn = document.querySelector('.hero-content .btn-primary');
            if (joinBtn) {
                joinBtn.textContent = `Group Rank: ${data.role}`;
                joinBtn.classList.add('btn-rank');
            }
        }
    } catch {}
}

checkAuth();

// ===== Custom Dropdowns =====
(function initCustomDropdowns() {
    document.querySelectorAll('select.tool-select').forEach(select => {
        const wrapper = document.createElement('div');
        wrapper.className = 'custom-dropdown';
        if (select.style.marginTop) wrapper.style.marginTop = select.style.marginTop;

        const selected = document.createElement('div');
        selected.className = 'dropdown-selected';

        const label = document.createElement('span');
        label.className = 'dropdown-label';
        label.textContent = select.options[select.selectedIndex]?.text || '';

        const arrow = document.createElement('span');
        arrow.className = 'dropdown-arrow';
        arrow.innerHTML = '<svg viewBox="0 0 12 8" fill="none"><path d="M1 1l5 5 5-5" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>';

        selected.appendChild(label);
        selected.appendChild(arrow);

        const optionsList = document.createElement('div');
        optionsList.className = 'dropdown-options';

        Array.from(select.options).forEach((opt, i) => {
            const optEl = document.createElement('div');
            optEl.className = 'dropdown-option' + (i === select.selectedIndex ? ' selected' : '');
            optEl.textContent = opt.text;
            optEl.dataset.value = opt.value;

            optEl.addEventListener('click', () => {
                select.value = opt.value;
                select.dispatchEvent(new Event('change', { bubbles: true }));
                label.textContent = opt.text;
                optionsList.querySelectorAll('.dropdown-option').forEach(o => o.classList.remove('selected'));
                optEl.classList.add('selected');
                wrapper.classList.remove('open');
            });

            optionsList.appendChild(optEl);
        });

        selected.addEventListener('click', (e) => {
            e.stopPropagation();
            // Close all other dropdowns
            document.querySelectorAll('.custom-dropdown.open').forEach(d => {
                if (d !== wrapper) d.classList.remove('open');
            });
            wrapper.classList.toggle('open');
        });

        select.parentNode.insertBefore(wrapper, select);
        wrapper.appendChild(selected);
        wrapper.appendChild(optionsList);
        wrapper.appendChild(select);
    });

    // Close dropdowns when clicking outside
    document.addEventListener('click', () => {
        document.querySelectorAll('.custom-dropdown.open').forEach(d => d.classList.remove('open'));
    });
})();

// ===== Custom Color Picker (inline) =====
(function initCustomColorPicker() {
    const nativeInput = document.getElementById('colorPicker');
    if (!nativeInput) return;

    const wrapper = document.createElement('div');
    wrapper.className = 'color-picker-wrapper';

    // Swatch bar showing current color + hex
    const swatchBar = document.createElement('div');
    swatchBar.className = 'color-swatch-bar';
    const swatch = document.createElement('div');
    swatch.className = 'color-swatch';
    swatch.style.background = nativeInput.value;
    const hexLabel = document.createElement('span');
    hexLabel.className = 'color-hex-label';
    hexLabel.textContent = nativeInput.value.toUpperCase();
    swatchBar.appendChild(swatch);
    swatchBar.appendChild(hexLabel);

    // Sat/Val canvas
    const canvasArea = document.createElement('div');
    canvasArea.className = 'color-canvas-area';
    const canvas = document.createElement('canvas');
    canvas.width = 300;
    canvas.height = 140;
    canvasArea.appendChild(canvas);
    const ctx = canvas.getContext('2d');

    // Hue slider
    const hueSlider = document.createElement('input');
    hueSlider.type = 'range';
    hueSlider.className = 'color-hue-slider';
    hueSlider.min = 0;
    hueSlider.max = 360;
    hueSlider.value = 0;

    // RGB + HEX inputs
    const inputsRow = document.createElement('div');
    inputsRow.className = 'color-inputs-row';
    const labelsRow = document.createElement('div');
    labelsRow.className = 'color-inputs-row';
    labelsRow.style.marginBottom = '0';

    const rInput = document.createElement('input');
    rInput.type = 'number'; rInput.min = 0; rInput.max = 255;
    const gInput = document.createElement('input');
    gInput.type = 'number'; gInput.min = 0; gInput.max = 255;
    const bInput = document.createElement('input');
    bInput.type = 'number'; bInput.min = 0; bInput.max = 255;
    const hexInput = document.createElement('input');
    hexInput.type = 'text'; hexInput.maxLength = 7;
    hexInput.style.flex = '1.5';

    inputsRow.appendChild(rInput);
    inputsRow.appendChild(gInput);
    inputsRow.appendChild(bInput);
    inputsRow.appendChild(hexInput);

    ['R', 'G', 'B', 'HEX'].forEach(t => {
        const lbl = document.createElement('label');
        lbl.textContent = t;
        if (t === 'HEX') lbl.style.flex = '1.5';
        labelsRow.appendChild(lbl);
    });

    // Assemble — all inline, no popup
    nativeInput.parentNode.insertBefore(wrapper, nativeInput);
    wrapper.appendChild(swatchBar);
    wrapper.appendChild(canvasArea);
    wrapper.appendChild(hueSlider);
    wrapper.appendChild(inputsRow);
    wrapper.appendChild(labelsRow);
    wrapper.appendChild(nativeInput);

    let currentHue = 0, currentSat = 0.72, currentVal = 0.91;
    let dragging = false;

    function hsvToRgb(h, s, v) {
        let r, g, b;
        const i = Math.floor(h / 60) % 6;
        const f = h / 60 - Math.floor(h / 60);
        const p = v * (1 - s), q = v * (1 - f * s), t = v * (1 - (1 - f) * s);
        switch (i) {
            case 0: r = v; g = t; b = p; break;
            case 1: r = q; g = v; b = p; break;
            case 2: r = p; g = v; b = t; break;
            case 3: r = p; g = q; b = v; break;
            case 4: r = t; g = p; b = v; break;
            case 5: r = v; g = p; b = q; break;
        }
        return [Math.round(r * 255), Math.round(g * 255), Math.round(b * 255)];
    }

    function rgbToHsv(r, g, b) {
        r /= 255; g /= 255; b /= 255;
        const max = Math.max(r, g, b), min = Math.min(r, g, b), d = max - min;
        let h = 0, s = max === 0 ? 0 : d / max, v = max;
        if (d !== 0) {
            switch (max) {
                case r: h = ((g - b) / d + 6) % 6; break;
                case g: h = (b - r) / d + 2; break;
                case b: h = (r - g) / d + 4; break;
            }
            h *= 60;
        }
        return [h, s, v];
    }

    function rgbToHex(r, g, b) {
        return '#' + [r, g, b].map(c => c.toString(16).padStart(2, '0')).join('');
    }

    function hexToRgb(hex) {
        hex = hex.replace('#', '');
        if (hex.length === 3) hex = hex.split('').map(c => c + c).join('');
        return [parseInt(hex.slice(0, 2), 16), parseInt(hex.slice(2, 4), 16), parseInt(hex.slice(4, 6), 16)];
    }

    function drawSatVal() {
        const w = canvas.width, h = canvas.height;
        const hueColor = `hsl(${currentHue}, 100%, 50%)`;
        const gradH = ctx.createLinearGradient(0, 0, w, 0);
        gradH.addColorStop(0, '#fff');
        gradH.addColorStop(1, hueColor);
        ctx.fillStyle = gradH;
        ctx.fillRect(0, 0, w, h);
        const gradV = ctx.createLinearGradient(0, 0, 0, h);
        gradV.addColorStop(0, 'transparent');
        gradV.addColorStop(1, '#000');
        ctx.fillStyle = gradV;
        ctx.fillRect(0, 0, w, h);
        const ix = currentSat * w, iy = (1 - currentVal) * h;
        ctx.beginPath();
        ctx.arc(ix, iy, 7, 0, Math.PI * 2);
        ctx.strokeStyle = '#fff';
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(ix, iy, 5, 0, Math.PI * 2);
        ctx.strokeStyle = '#000';
        ctx.lineWidth = 1;
        ctx.stroke();
    }

    function updateFromHSV() {
        const [r, g, b] = hsvToRgb(currentHue, currentSat, currentVal);
        const hex = rgbToHex(r, g, b);
        swatch.style.background = hex;
        hexLabel.textContent = hex.toUpperCase();
        rInput.value = r;
        gInput.value = g;
        bInput.value = b;
        hexInput.value = hex.toUpperCase();
        nativeInput.value = hex;
        drawSatVal();
    }

    function setFromHex(hex) {
        if (!/^#[0-9a-fA-F]{6}$/.test(hex)) return;
        const [r, g, b] = hexToRgb(hex);
        const [h, s, v] = rgbToHsv(r, g, b);
        currentHue = h;
        currentSat = s;
        currentVal = v;
        hueSlider.value = Math.round(h);
        updateFromHSV();
    }

    setFromHex(nativeInput.value);

    function pickFromCanvas(e) {
        const rect = canvas.getBoundingClientRect();
        const x = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
        const y = Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height));
        currentSat = x;
        currentVal = 1 - y;
        updateFromHSV();
    }

    canvas.addEventListener('mousedown', (e) => { dragging = true; pickFromCanvas(e); });
    window.addEventListener('mousemove', (e) => { if (dragging) pickFromCanvas(e); });
    window.addEventListener('mouseup', () => { dragging = false; });
    canvas.addEventListener('touchstart', (e) => { dragging = true; pickFromCanvas(e.touches[0]); e.preventDefault(); }, { passive: false });
    canvas.addEventListener('touchmove', (e) => { if (dragging) { pickFromCanvas(e.touches[0]); e.preventDefault(); } }, { passive: false });
    canvas.addEventListener('touchend', () => { dragging = false; });

    hueSlider.addEventListener('input', () => {
        currentHue = parseInt(hueSlider.value);
        updateFromHSV();
    });

    [rInput, gInput, bInput].forEach(inp => {
        inp.addEventListener('input', () => {
            const r = Math.min(255, Math.max(0, parseInt(rInput.value) || 0));
            const g = Math.min(255, Math.max(0, parseInt(gInput.value) || 0));
            const b = Math.min(255, Math.max(0, parseInt(bInput.value) || 0));
            const [h, s, v] = rgbToHsv(r, g, b);
            currentHue = h; currentSat = s; currentVal = v;
            hueSlider.value = Math.round(h);
            updateFromHSV();
        });
    });

    hexInput.addEventListener('change', () => {
        let val = hexInput.value.trim();
        if (!val.startsWith('#')) val = '#' + val;
        setFromHex(val);
    });
})();

// ===== Clipboard Helper (iPad/iOS compatible) =====
function copyText(text) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
        return navigator.clipboard.writeText(text).catch(() => copyTextFallback(text));
    }
    return copyTextFallback(text);
}

function copyTextFallback(text) {
    return new Promise((resolve, reject) => {
        const ta = document.createElement('textarea');
        ta.value = text;
        ta.style.position = 'fixed';
        ta.style.left = '-9999px';
        ta.style.top = '-9999px';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.focus();
        ta.select();
        // iOS needs setSelectionRange
        ta.setSelectionRange(0, text.length);
        try {
            document.execCommand('copy');
            resolve();
        } catch {
            reject();
        }
        document.body.removeChild(ta);
    });
}

// ===== Bookmark System (localStorage) =====
function getBookmarks() {
    try { return JSON.parse(localStorage.getItem('gh_bookmarks') || '[]'); } catch { return []; }
}

function isBookmarked(id) {
    return getBookmarks().some(b => b.id === id);
}

function toggleBookmark(id, type, title, link) {
    var bookmarks = getBookmarks();
    var idx = bookmarks.findIndex(b => b.id === id);
    if (idx >= 0) {
        bookmarks.splice(idx, 1);
    } else {
        bookmarks.push({ id: id, type: type, title: title, link: link, savedAt: Date.now() });
    }
    localStorage.setItem('gh_bookmarks', JSON.stringify(bookmarks));
    // Update all bookmark buttons on the page
    document.querySelectorAll('.bookmark-btn[data-id="' + id + '"]').forEach(function(btn) {
        btn.classList.toggle('bookmarked', isBookmarked(id));
        btn.title = isBookmarked(id) ? 'Remove bookmark' : 'Bookmark';
    });
}

// ===== Theme Toggle =====
function toggleTheme() {
    const current = document.body.getAttribute('data-theme');
    const next = current === 'light' ? 'dark' : 'light';
    document.body.setAttribute('data-theme', next);
    localStorage.setItem('gh_theme', next);
    const btn = document.getElementById('themeToggle');
    if (btn) btn.innerHTML = next === 'light' ? '&#9788;' : '&#9790;';
}

(function initTheme() {
    const saved = localStorage.getItem('gh_theme');
    if (saved === 'light') {
        document.body.setAttribute('data-theme', 'light');
        const btn = document.getElementById('themeToggle');
        if (btn) btn.innerHTML = '&#9788;';
    }
})();

// ===== Notifications =====
async function loadNotifications() {
    try {
        const res = await fetch('/api/notifications');
        if (!res.ok) return;
        const notifs = await res.json();
        renderNotifications(notifs);
    } catch {}
}

function renderNotifications(notifs) {
    const list = document.getElementById('notifList');
    const badge = document.getElementById('notifBadge');
    if (!list) return;

    const unread = notifs.filter(n => !n.read).length;
    if (badge) {
        badge.textContent = unread;
        badge.style.display = unread > 0 ? 'flex' : 'none';
    }

    if (notifs.length === 0) {
        list.innerHTML = '<div class="notif-empty">No notifications</div>';
        return;
    }

    list.innerHTML = notifs.slice(0, 20).map(n => {
        const timeAgo = getRelativeTime(n.createdAt);
        return `
            <div class="notif-item ${n.read ? '' : 'unread'}" onclick="markNotifRead('${n.id}'${n.link ? ",'" + n.link + "'" : ''})">
                <div class="notif-item-msg">${escapeHtml(n.message)}</div>
                <div class="notif-item-time">${timeAgo}</div>
            </div>
        `;
    }).join('');
}

function toggleNotifs() {
    const dd = document.getElementById('notifDropdown');
    if (dd) dd.classList.toggle('open');
}

async function markNotifRead(id, link) {
    try {
        await fetch('/api/notifications?action=read', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ id })
        });
        loadNotifications();
    } catch {}
    if (link) window.location.href = link;
}

async function markAllRead() {
    try {
        await fetch('/api/notifications?action=readAll', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({})
        });
        loadNotifications();
    } catch {}
}

function getRelativeTime(ts) {
    const diff = Date.now() - ts;
    const mins = Math.floor(diff / 60000);
    if (mins < 1) return 'Just now';
    if (mins < 60) return `${mins}m ago`;
    const hrs = Math.floor(mins / 60);
    if (hrs < 24) return `${hrs}h ago`;
    const days = Math.floor(hrs / 24);
    return `${days}d ago`;
}

function escapeHtml(str) {
    const div = document.createElement('div');
    div.textContent = str == null ? '' : String(str);
    return div.innerHTML;
}

function safeUrl(url) {
    if (!url || typeof url !== 'string') return '';
    const trimmed = url.trim();
    if (/^(https?:|mailto:|\/|#)/i.test(trimmed)) return escapeHtml(trimmed);
    return '';
}

// Close notif dropdown on outside click
document.addEventListener('click', (e) => {
    const wrapper = document.getElementById('notifWrapper');
    if (wrapper && !wrapper.contains(e.target)) {
        const dd = document.getElementById('notifDropdown');
        if (dd) dd.classList.remove('open');
    }
});


// ===== Analytics Tracking =====
(function trackPageView() {
    const page = window.location.pathname.replace('.html', '').replace('/', '') || 'home';
    fetch('/api/analytics', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ event: 'pageView', data: { page } })
    }).catch(() => {});
})();

// Track tool usage
function trackToolUse(toolName) {
    fetch('/api/analytics', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ event: 'toolUse', data: { tool: toolName } })
    }).catch(() => {});

    // Track for achievements
    const toolsUsed = JSON.parse(localStorage.getItem('gh_tools_used') || '[]');
    if (!toolsUsed.includes(toolName)) {
        toolsUsed.push(toolName);
        localStorage.setItem('gh_tools_used', JSON.stringify(toolsUsed));
        if (toolsUsed.length >= 3) {
            fetch('/api/achievements', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ achievementId: 'tool_user' })
            }).catch(() => {});
        }
    }
}

// Wrap tool functions to track usage
const toolFns = {
    generateIdea: 'Game Idea Generator',
    generateName: 'Game Name Generator',
    generateGenreMashup: 'Genre Mashup',
    generateColor: 'Color Picker',
    generateCFrame: 'CFrame Builder',
    generateTween: 'Tween Generator',
    generateRemote: 'RemoteEvent Template',
    calculateEconomy: 'Economy Calculator',
    simulateLoot: 'Loot Table Simulator',
    estimateDataStore: 'DataStore Estimator',
    showSnippet: 'Script Snippets'
};
Object.entries(toolFns).forEach(([fn, name]) => {
    if (typeof window[fn] === 'function') {
        const orig = window[fn];
        window[fn] = function() {
            trackToolUse(name);
            return orig.apply(this, arguments);
        };
    }
});

// ===== Game of the Week =====
async function loadGOTW() {
    const container = document.getElementById('gotwContainer');
    if (!container) return;
    try {
        const res = await fetch('/api/gotw');
        if (!res.ok) return;
        const gotw = await res.json();
        if (!gotw.active) return;
        container.style.display = '';
        container.innerHTML = `
            <div class="gotw-banner">
                <div class="gotw-label">Game of the Week</div>
                <div class="gotw-title">${escapeHtml(gotw.title)}</div>
                <div class="gotw-desc">${escapeHtml(gotw.description)}</div>
                ${safeUrl(gotw.link) ? `<a href="${safeUrl(gotw.link)}" target="_blank" rel="noopener noreferrer" class="gotw-play">Play Now</a>` : ''}
            </div>
        `;
    } catch {}
}
loadGOTW();

// ===== Achievement Toast =====
function showAchievementToast(icon, name, desc) {
    const toast = document.createElement('div');
    toast.className = 'achievement-toast';
    toast.innerHTML = `
        <span class="achievement-toast-icon">${icon}</span>
        <div class="achievement-toast-text">
            <h4>Achievement Unlocked!</h4>
            <p>${name} — ${desc}</p>
        </div>
    `;
    document.body.appendChild(toast);
    setTimeout(() => toast.remove(), 4000);
}

// ===== AI Chat Sidebar =====
(function initAISidebar() {
    // Don't show on chatbot page
    if (window.location.pathname.includes('chatbot')) return;

    const SITE_PAGES = {
        'home': '/', 'games': '/#games', 'events': '/#events', 'tools': '/#tools',
        'ideas': '/ideas.html', 'tutorials': '/tutorials.html', 'docs': '/docs.html',
        'learn': '/learn.html', 'design': '/design.html', 'play': '/play.html',
        'commissions': '/commissions.html', 'chatbot': '/chatbot.html',
        'challenges': '/challenges.html', 'changelog': '/changelog.html', 'api-explorer': '/api-explorer.html'
    };

    const SIDEBAR_SYSTEM = `You are Game - Hub's coding assistant, specialized in Roblox development and Luau scripting. You are in a small sidebar chat — keep answers short and code-focused.

EXPERTISE: Luau, all Roblox services/APIs, game architecture (client/server), DataStores, RemoteEvents, UI, animation, combat systems, shops, leaderboards, debugging.

RULES:
- Always give working Luau code, not pseudocode
- Show where scripts go (ServerScriptService, StarterPlayerScripts, etc.)
- Warn about security issues (never trust client)
- Keep it short — this is a sidebar, not a full page
- If a question needs a longer answer, suggest opening the full Claude AI page

Claude CAN connect to Roblox Studio via MCP through Claude Code. Users need the MCP plugin set up.

RULES:
- Coding questions → write Luau code, don't navigate
- Navigation requests ("take me to", "open", "go to") → MUST call open_page tool, don't just describe the page
You MUST call open_page for navigation. Available: home, games, events, tools, ideas, tutorials, docs, learn, design, play, commissions, chatbot, challenges, changelog, api-explorer.

Lead with code. Explain after.`;

    // Inject CSS
    const style = document.createElement('style');
    style.textContent = `
        .ai-fab{position:fixed;bottom:1.5rem;right:1.5rem;width:52px;height:52px;border-radius:50%;background:linear-gradient(135deg,#6c5ce7,#00cec9);border:none;cursor:pointer;z-index:9999;display:flex;align-items:center;justify-content:center;box-shadow:0 4px 20px rgba(108,92,231,0.4);transition:transform .2s,box-shadow .2s}
        .ai-fab:hover{transform:scale(1.08);box-shadow:0 6px 28px rgba(108,92,231,0.5)}
        .ai-fab svg{width:26px;height:26px;fill:#fff}
        .ai-fab.open{transform:scale(0.95)}

        .ai-sidebar{position:fixed;bottom:5rem;right:1.5rem;width:370px;max-height:520px;background:#0e0e16;border:1px solid rgba(255,255,255,0.08);border-radius:16px;z-index:9998;display:none;flex-direction:column;box-shadow:0 12px 48px rgba(0,0,0,0.6);overflow:hidden;font-family:'Inter',sans-serif}
        .ai-sidebar.open{display:flex}

        .ai-sb-header{display:flex;align-items:center;justify-content:space-between;padding:0.8rem 1rem;border-bottom:1px solid rgba(255,255,255,0.06);background:rgba(255,255,255,0.02)}
        .ai-sb-title{font-family:'Orbitron',sans-serif;font-size:0.8rem;background:linear-gradient(135deg,#6c5ce7,#00cec9);-webkit-background-clip:text;-webkit-text-fill-color:transparent;background-clip:text}
        .ai-sb-close{background:none;border:none;color:#666;cursor:pointer;font-size:1.2rem;padding:0.2rem 0.4rem;transition:color .2s}
        .ai-sb-close:hover{color:#fff}
        .ai-sb-expand{background:none;border:none;color:#555;cursor:pointer;font-size:0.75rem;padding:0.2rem 0.5rem;transition:color .2s;text-decoration:none}
        .ai-sb-expand:hover{color:#6c5ce7}

        .ai-sb-messages{flex:1;overflow-y:auto;padding:0.8rem;display:flex;flex-direction:column;gap:0.6rem;scrollbar-width:thin;scrollbar-color:rgba(108,92,231,0.3) transparent;min-height:200px}
        .ai-sb-messages::-webkit-scrollbar{width:4px}
        .ai-sb-messages::-webkit-scrollbar-thumb{background:rgba(108,92,231,0.3);border-radius:2px}

        .ai-sb-msg{padding:0.6rem 0.8rem;border-radius:10px;font-size:0.82rem;line-height:1.5;max-width:88%;word-wrap:break-word}
        .ai-sb-msg.user{align-self:flex-end;background:linear-gradient(135deg,#6c5ce7,#5a4bd1);color:#fff;border-bottom-right-radius:4px}
        .ai-sb-msg.assistant{align-self:flex-start;background:rgba(255,255,255,0.05);border:1px solid rgba(255,255,255,0.06);color:#ddd;border-bottom-left-radius:4px}
        .ai-sb-msg .sb-label{font-size:0.65rem;color:#00cec9;font-weight:600;margin-bottom:0.2rem;font-family:'Orbitron',sans-serif}
        .ai-sb-msg.system{align-self:center;background:rgba(231,76,60,0.1);border:1px solid rgba(231,76,60,0.15);color:#e74c3c;font-size:0.75rem;max-width:95%}
        .ai-sb-msg pre{background:rgba(0,0,0,0.3);border-radius:5px;padding:0.4rem;overflow-x:auto;font-size:0.78rem;margin:0.3rem 0}
        .ai-sb-msg code{font-family:'Courier New',monospace;font-size:0.8rem}
        .ai-sb-msg p{margin:0.2rem 0}

        .ai-sb-typing{align-self:flex-start;padding:0.6rem 0.8rem;background:rgba(255,255,255,0.05);border:1px solid rgba(255,255,255,0.06);border-radius:10px;border-bottom-left-radius:4px;display:none}
        .ai-sb-typing .sb-dots{display:flex;gap:3px}
        .ai-sb-typing .sb-dot{width:6px;height:6px;background:#6c5ce7;border-radius:50%;animation:sbBounce 1.4s infinite}
        .ai-sb-typing .sb-dot:nth-child(2){animation-delay:.2s}
        .ai-sb-typing .sb-dot:nth-child(3){animation-delay:.4s}
        @keyframes sbBounce{0%,60%,100%{transform:translateY(0);opacity:.4}30%{transform:translateY(-4px);opacity:1}}

        .ai-sb-input-area{display:flex;gap:0.4rem;padding:0.6rem;border-top:1px solid rgba(255,255,255,0.06)}
        .ai-sb-input{flex:1;padding:0.5rem 0.7rem;background:rgba(255,255,255,0.05);border:1px solid rgba(255,255,255,0.1);border-radius:8px;color:#fff;font-size:0.82rem;font-family:'Inter',sans-serif;outline:none;resize:none;min-height:36px;max-height:80px}
        .ai-sb-input:focus{border-color:rgba(108,92,231,0.5)}
        .ai-sb-input::placeholder{color:#555}
        .ai-sb-send{padding:0 0.8rem;background:linear-gradient(135deg,#6c5ce7,#00cec9);border:none;border-radius:8px;color:#fff;font-weight:600;font-size:0.8rem;cursor:pointer;transition:opacity .2s;white-space:nowrap}
        .ai-sb-send:hover{opacity:.85}
        .ai-sb-send:disabled{opacity:.4;cursor:not-allowed}

        .sb-action-prompt{display:inline-flex;gap:0.4rem;align-items:center;margin-top:0.4rem}
        .sb-action-label{font-size:0.72rem;color:#aaa}
        .sb-action-btn{padding:0.25rem 0.7rem;border-radius:5px;border:none;font-family:'Inter',sans-serif;font-size:0.72rem;font-weight:600;cursor:pointer;transition:opacity .2s}
        .sb-action-btn:hover{opacity:.85}
        .sb-action-btn.yes{background:linear-gradient(135deg,#6c5ce7,#00cec9);color:#fff}
        .sb-action-btn.no{background:rgba(255,255,255,0.08);color:#aaa;border:1px solid rgba(255,255,255,0.1)}
        .sb-action-btn:disabled{opacity:.4;cursor:not-allowed}
        .sb-action-result{font-size:0.68rem;color:#00cec9;margin-top:0.2rem}
        .sb-action-result.denied{color:#e74c3c}

        .ai-sb-setup{padding:1rem;text-align:center}
        .ai-sb-setup p{color:#888;font-size:0.8rem;margin-bottom:0.6rem}
        .ai-sb-setup input{width:100%;padding:0.5rem 0.7rem;background:rgba(255,255,255,0.05);border:1px solid rgba(255,255,255,0.1);border-radius:8px;color:#fff;font-size:0.82rem;font-family:'Inter',sans-serif;outline:none;box-sizing:border-box;margin-bottom:0.5rem}
        .ai-sb-setup input:focus{border-color:rgba(108,92,231,0.5)}
        .ai-sb-setup button{padding:0.4rem 1.2rem;background:linear-gradient(135deg,#6c5ce7,#00cec9);border:none;border-radius:8px;color:#fff;font-weight:600;cursor:pointer;font-family:'Inter',sans-serif;font-size:0.8rem}
        .ai-sb-setup .sb-note{font-size:0.68rem;color:#444;margin-top:0.5rem}
        .ai-sb-setup .sb-note a{color:#6c5ce7}

        @media(max-width:500px){.ai-sidebar{width:calc(100vw - 2rem);right:1rem;bottom:4.5rem;max-height:60vh}}
    `;
    document.head.appendChild(style);

    // Inject HTML
    const fab = document.createElement('button');
    fab.className = 'ai-fab';
    fab.title = 'Chat with Claude AI';
    fab.innerHTML = '<svg viewBox="0 0 24 24"><path d="M20 2H4c-1.1 0-2 .9-2 2v18l4-4h14c1.1 0 2-.9 2-2V4c0-1.1-.9-2-2-2zm0 14H5.17L4 17.17V4h16v12zM7 9h2v2H7zm4 0h2v2h-2zm4 0h2v2h-2z"/></svg>';
    document.body.appendChild(fab);

    const sidebar = document.createElement('div');
    sidebar.className = 'ai-sidebar';
    sidebar.innerHTML = `
        <div class="ai-sb-header">
            <span class="ai-sb-title">Claude AI</span>
            <div style="display:flex;gap:0.4rem;align-items:center">
                <a href="/chatbot.html" class="ai-sb-expand" title="Open full chat">Expand</a>
                <button class="ai-sb-close" onclick="toggleAISidebar()">&times;</button>
            </div>
        </div>
        <div id="sbSetup" class="ai-sb-setup" style="display:none">
            <p>Enter your Anthropic API key to chat</p>
            <input type="password" id="sbKeyInput" placeholder="sk-ant-...">
            <button onclick="saveSbKey()">Connect</button>
            <div class="sb-note">Key stored locally, proxied securely &mdash; <a href="https://console.anthropic.com" target="_blank">get one here</a></div>
        </div>
        <div class="ai-sb-messages" id="sbMessages">
            <div class="ai-sb-msg assistant">
                <div class="sb-label">Claude</div>
                <p>Need help with code? Paste your script or ask me to build something.</p>
            </div>
        </div>
        <div class="ai-sb-typing" id="sbTyping">
            <div class="sb-dots"><div class="sb-dot"></div><div class="sb-dot"></div><div class="sb-dot"></div></div>
        </div>
        <div class="ai-sb-input-area">
            <textarea class="ai-sb-input" id="sbInput" placeholder="Paste code or ask a question..." rows="1"></textarea>
            <button class="ai-sb-send" id="sbSend" onclick="sendSbMessage()">Send</button>
        </div>
    `;
    document.body.appendChild(sidebar);

    // State
    let sbHistory = [];
    let sbKey = localStorage.getItem('gh_claude_key') || '';

    function saveSbHistory() {
        try { localStorage.setItem('gh_sb_history', JSON.stringify(sbHistory.slice(-30))); } catch {}
    }

    function loadSbHistory() {
        try {
            const saved = JSON.parse(localStorage.getItem('gh_sb_history') || '[]');
            if (saved.length === 0) return;
            sbHistory = saved;
            saved.forEach(function(msg) { addSbMsg(msg.role, msg.content); });
        } catch {}
    }

    if (!sbKey) {
        document.getElementById('sbSetup').style.display = 'block';
        document.getElementById('sbInput').disabled = true;
        document.getElementById('sbSend').disabled = true;
    }

    loadSbHistory();

    window.saveSbKey = function() {
        const key = document.getElementById('sbKeyInput').value.trim();
        if (!key) return;
        sbKey = key;
        localStorage.setItem('gh_claude_key', key);
        document.getElementById('sbSetup').style.display = 'none';
        document.getElementById('sbInput').disabled = false;
        document.getElementById('sbSend').disabled = false;
        document.getElementById('sbInput').focus();
    };

    window.toggleAISidebar = function() {
        sidebar.classList.toggle('open');
        fab.classList.toggle('open');
        if (sidebar.classList.contains('open')) {
            document.getElementById('sbInput').focus();
        }
    };

    fab.addEventListener('click', toggleAISidebar);

    // Input handling
    const sbInput = document.getElementById('sbInput');
    sbInput.addEventListener('keydown', function(e) {
        if (e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault();
            sendSbMessage();
        }
        this.style.height = 'auto';
        this.style.height = Math.min(this.scrollHeight, 80) + 'px';
    });

    function addSbCopyButtons(el) {
        el.querySelectorAll('pre').forEach(function(pre) {
            if (pre.querySelector('.sb-copy-btn')) return;
            var btn = document.createElement('button');
            btn.className = 'sb-copy-btn';
            btn.textContent = 'Copy';
            btn.style.cssText = 'position:absolute;top:0.3rem;right:0.3rem;background:rgba(255,255,255,0.1);border:1px solid rgba(255,255,255,0.15);color:#aaa;font-size:0.65rem;padding:0.15rem 0.4rem;border-radius:3px;cursor:pointer;font-family:Inter,sans-serif;transition:all .2s';
            btn.onmouseover = function() { btn.style.color = '#fff'; };
            btn.onmouseout = function() { if (!btn.classList.contains('copied')) btn.style.color = '#aaa'; };
            btn.onclick = function() {
                var code = pre.querySelector('code') ? pre.querySelector('code').textContent : pre.textContent;
                navigator.clipboard.writeText(code).then(function() {
                    btn.textContent = 'Copied!';
                    btn.style.color = '#00cec9';
                    btn.classList.add('copied');
                    setTimeout(function() { btn.textContent = 'Copy'; btn.style.color = '#aaa'; btn.classList.remove('copied'); }, 2000);
                });
            };
            pre.style.position = 'relative';
            pre.appendChild(btn);
        });
    }

    function addSbMsg(role, content) {
        const container = document.getElementById('sbMessages');
        const div = document.createElement('div');
        div.className = 'ai-sb-msg ' + role;
        if (role === 'assistant') {
            div.innerHTML = '<div class="sb-label">Claude</div>' + formatSbMsg(content);
            addSbCopyButtons(div);
        } else if (role === 'system') {
            div.textContent = content;
        } else {
            div.textContent = content;
        }
        container.appendChild(div);
        container.scrollTop = container.scrollHeight;
        return div;
    }

    function formatSbMsg(text) {
        // Escape HTML first to prevent XSS
        const div = document.createElement('div');
        div.textContent = text;
        let html = div.innerHTML;
        html = html.replace(/```(\w*)\n([\s\S]*?)```/g, '<pre><code>$2</code></pre>');
        html = html.replace(/`([^`]+)`/g, '<code>$1</code>');
        html = html.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
        html = html.split('\n\n').map(p => '<p>' + p + '</p>').join('');
        html = html.replace(/\n/g, '<br>');
        return html;
    }

    function showSbAction(msgDiv, pageKey) {
        const pageName = pageKey.charAt(0).toUpperCase() + pageKey.slice(1).replace('-', ' ');
        const prompt = document.createElement('div');
        prompt.className = 'sb-action-prompt';
        prompt.innerHTML = `
            <span class="sb-action-label">Open ${pageName}?</span>
            <button class="sb-action-btn yes" onclick="handleSbAction(this,'${pageKey}',true)">Yes</button>
            <button class="sb-action-btn no" onclick="handleSbAction(this,'${pageKey}',false)">No</button>
        `;
        msgDiv.appendChild(prompt);
        document.getElementById('sbMessages').scrollTop = document.getElementById('sbMessages').scrollHeight;
    }

    window.handleSbAction = function(btn, pageKey, accepted) {
        const prompt = btn.parentElement;
        prompt.querySelectorAll('.sb-action-btn').forEach(b => b.disabled = true);
        const result = document.createElement('div');
        if (accepted) {
            result.className = 'sb-action-result';
            result.textContent = 'Navigating...';
            prompt.replaceWith(result);
            setTimeout(() => { window.location.href = SITE_PAGES[pageKey] || '/'; }, 400);
        } else {
            result.className = 'sb-action-result denied';
            result.textContent = 'Cancelled';
            prompt.replaceWith(result);
        }
    };

    window.sendSbMessage = async function() {
        const input = document.getElementById('sbInput');
        const text = input.value.trim();
        if (!text || !sbKey) return;

        input.value = '';
        input.style.height = 'auto';
        document.getElementById('sbSend').disabled = true;

        addSbMsg('user', text);
        sbHistory.push({ role: 'user', content: text });
        saveSbHistory();

        document.getElementById('sbTyping').style.display = 'block';
        document.getElementById('sbMessages').scrollTop = document.getElementById('sbMessages').scrollHeight;

        try {
            const res = await fetch('/api/chat', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ apiKey: sbKey, messages: sbHistory, system: SIDEBAR_SYSTEM })
            });
            const data = await res.json();

            if (data.error) {
                if (data.error.includes('invalid') || data.error.includes('auth')) {
                    addSbMsg('system', 'Invalid API key. Please refresh and reconnect.');
                    localStorage.removeItem('gh_claude_key');
                } else {
                    addSbMsg('system', 'Error: ' + data.error);
                }
            } else {
                const reply = data.reply || '';
                if (reply) {
                    sbHistory.push({ role: 'assistant', content: reply });
                    saveSbHistory();
                    const msgDiv = addSbMsg('assistant', reply);
                    if (data.action && data.action.type === 'open_page') {
                        showSbAction(msgDiv, data.action.page);
                    }
                } else if (data.action && data.action.type === 'open_page') {
                    const pageKey = data.action.page;
                    const pageName = pageKey.charAt(0).toUpperCase() + pageKey.slice(1).replace('-', ' ');
                    const fallback = `I can open the ${pageName} page for you.`;
                    const msgDiv = addSbMsg('assistant', fallback);
                    sbHistory.push({ role: 'assistant', content: fallback });
                    saveSbHistory();
                    showSbAction(msgDiv, pageKey);
                }
            }
        } catch {
            addSbMsg('system', 'Failed to connect. Check your internet.');
        }

        document.getElementById('sbTyping').style.display = 'none';
        document.getElementById('sbSend').disabled = false;
        input.focus();
    };
})();

// ===== Discord: nav icon (live count) + footer link — injected on every page =====
(function() {
    const FALLBACK_INVITE = 'https://discord.gg/bZbV6fHG8C';
    const DISCORD_SVG = '<svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor" aria-hidden="true"><path d="M20.317 4.369A19.79 19.79 0 0 0 16.558 3a14.6 14.6 0 0 0-.657 1.348 18.27 18.27 0 0 0-5.802 0A14.4 14.4 0 0 0 9.442 3 19.7 19.7 0 0 0 5.68 4.372C1.826 10.13.795 15.735 1.31 21.263a19.9 19.9 0 0 0 6.06 3.057 14.7 14.7 0 0 0 1.294-2.099 12.8 12.8 0 0 1-2.038-.976c.17-.125.338-.256.499-.39 3.926 1.803 8.181 1.803 12.061 0 .163.134.33.265.5.39a12.9 12.9 0 0 1-2.041.977c.377.737.807 1.442 1.294 2.099a19.9 19.9 0 0 0 6.06-3.057c.605-6.408-1.03-11.963-4.681-16.895ZM8.68 17.868c-1.183 0-2.157-1.085-2.157-2.42 0-1.335.957-2.42 2.157-2.42s2.176 1.093 2.157 2.42c0 1.335-.957 2.42-2.157 2.42Zm7.975 0c-1.183 0-2.157-1.085-2.157-2.42 0-1.335.956-2.42 2.157-2.42 1.2 0 2.174 1.093 2.156 2.42 0 1.335-.955 2.42-2.157 2.42Z"/></svg>';

    let inviteUrl = FALLBACK_INVITE;
    let btnEl = null;
    let countEl = null;

    function injectNavButton() {
        const navbar = document.querySelector('.navbar');
        if (!navbar || document.getElementById('discordNavBtn')) return;
        const themeToggle = navbar.querySelector('.theme-toggle');
        const btn = document.createElement('a');
        btn.id = 'discordNavBtn';
        btn.className = 'discord-nav-btn';
        btn.href = inviteUrl;
        btn.target = '_blank';
        btn.rel = 'noopener';
        btn.title = 'Join our Discord';
        btn.innerHTML = DISCORD_SVG;
        if (themeToggle && themeToggle.parentNode === navbar) {
            navbar.insertBefore(btn, themeToggle);
        } else {
            navbar.appendChild(btn);
        }
        btnEl = btn;
    }

    function ensureCountEl() {
        if (countEl || !btnEl) return countEl;
        countEl = document.createElement('span');
        countEl.className = 'discord-nav-count';
        btnEl.appendChild(countEl);
        return countEl;
    }

    function injectFooterLink() {
        const links = document.querySelector('.footer-links');
        if (!links || links.querySelector('.discord-footer-link')) return;
        const a = document.createElement('a');
        a.className = 'discord-footer-link';
        a.href = inviteUrl;
        a.target = '_blank';
        a.rel = 'noopener';
        a.textContent = 'Discord';
        links.appendChild(a);
    }

    async function loadStatus() {
        try {
            const r = await fetch('/api/discord-status', { cache: 'no-store' });
            if (!r.ok) return;
            const data = await r.json();
            if (data.invite) {
                inviteUrl = data.invite;
                document.querySelectorAll('.discord-nav-btn, .discord-footer-link').forEach(el => {
                    el.href = inviteUrl;
                });
            }
            if (typeof data.online === 'number') {
                const el = ensureCountEl();
                if (el) {
                    el.textContent = data.online.toLocaleString();
                    el.classList.add('live');
                }
                if (btnEl) btnEl.title = `Join our Discord — ${data.online.toLocaleString()} online, ${(data.members || 0).toLocaleString()} members`;
            }
        } catch {}
    }

    function init() {
        injectNavButton();
        injectFooterLink();
        loadStatus();
        setInterval(loadStatus, 90 * 1000);
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }
})();
