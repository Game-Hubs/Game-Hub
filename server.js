require('dotenv').config();
const express = require('express');
const crypto = require('crypto');
const jwt = require('jsonwebtoken');
const cookie = require('cookie');

const app = express();
const PORT = 3000;

const ADMIN_IDS = (process.env.ADMIN_IDS || '').split(',').map(s => s.trim());
const CLIENT_ID = process.env.CLIENT_ID;
const CLIENT_SECRET = process.env.CLIENT_SECRET;
const JWT_SECRET_ENV = process.env.SESSION_SECRET;
if (process.env.NODE_ENV === 'production' && !JWT_SECRET_ENV) {
    throw new Error('SESSION_SECRET must be set in production. Refusing to start with insecure default.');
}
if (!JWT_SECRET_ENV) console.warn('WARNING: SESSION_SECRET not set — using insecure default. Set it in .env for production.');
const JWT_SECRET = JWT_SECRET_ENV || 'dev-secret-NOT-FOR-PRODUCTION';
const REDIRECT_URI = `http://localhost:${PORT}/auth/callback`;
const GROUP_ID = '1101700227';
const API_KEYS = {
    '9725411399': process.env.ROBLOX_API_KEY_DRONE_WARS,
    '9895606675': process.env.ROBLOX_API_KEY_MAZE_RUNNER,
};

// Cookie parser middleware
app.use((req, res, next) => {
    req.cookies = cookie.parse(req.headers.cookie || '');
    next();
});

// Security headers (BEFORE rate limit so 429 responses still carry them)
app.use((req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'DENY');
    res.setHeader('X-XSS-Protection', '1; mode=block');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('Content-Security-Policy', "default-src 'self'; script-src 'self' 'unsafe-inline' https://cdn.jsdelivr.net; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com https://cdn.jsdelivr.net; font-src 'self' https://fonts.gstatic.com; img-src 'self' data: https:; connect-src 'self' https://apis.roblox.com https://thumbnails.roblox.com; frame-src https://www.youtube.com");
    next();
});

// Rate limiting
const rateLimitMap = new Map();
app.use((req, res, next) => {
    const ip = req.ip;
    const now = Date.now();
    if (!rateLimitMap.has(ip)) {
        rateLimitMap.set(ip, { count: 1, start: now });
        return next();
    }
    const entry = rateLimitMap.get(ip);
    if (now - entry.start > 60000) { entry.count = 1; entry.start = now; return next(); }
    entry.count++;
    if (entry.count > 60) return res.status(429).json({ error: 'Too many requests' });
    next();
});

// Clean URLs — match Vercel's cleanUrls + trailingSlash:false behavior.
// /ideas       → serve /ideas.html
// /ideas.html  → 301 redirect to /ideas
// /ideas/      → 301 redirect to /ideas
const fs = require('fs');
const pathMod = require('path');
app.use((req, res, next) => {
    if (req.method !== 'GET' && req.method !== 'HEAD') return next();
    const url = req.path;
    // Skip API + auth paths and any path with a file extension already
    if (url.startsWith('/api/') || url.startsWith('/auth/')) return next();
    // Strip trailing slash (except root)
    if (url.length > 1 && url.endsWith('/')) {
        return res.redirect(301, url.slice(0, -1) + (req.url.slice(url.length) || ''));
    }
    // Redirect /foo.html → /foo
    if (url.endsWith('.html')) {
        const clean = url.slice(0, -5);
        return res.redirect(301, (clean || '/') + (req.url.slice(url.length) || ''));
    }
    // Map /foo → /foo.html if foo.html exists in public/
    if (url !== '/' && !pathMod.extname(url)) {
        const candidate = pathMod.join(__dirname, 'public', url + '.html');
        if (fs.existsSync(candidate)) {
            return res.sendFile(candidate);
        }
    }
    next();
});

// Serve static files
app.use(express.static('public'));
app.use(express.json({ limit: '100kb' }));

// --- Helpers ---
function getUser(req) {
    const token = req.cookies.auth_token;
    if (!token) return null;
    try { return jwt.verify(token, JWT_SECRET, { algorithms: ['HS256'] }); } catch { return null; }
}

// --- Auth Routes ---

// === Patreon OAuth ===
const PATREON_CLIENT_ID = process.env.PATREON_CLIENT_ID || '';
const PATREON_CLIENT_SECRET = process.env.PATREON_CLIENT_SECRET || '';
function patreonAmountToTier(c) {
    if (c >= 1000) return 'gold';
    if (c >= 500) return 'silver';
    if (c >= 100) return 'bronze';
    return null;
}
app.get('/auth/patreon', (req, res) => {
    if (!PATREON_CLIENT_ID || !PATREON_CLIENT_SECRET) return res.status(503).send('Patreon OAuth not configured');
    const user = getUser(req);
    if (!user) return res.redirect('/auth/login?next=/auth/patreon');
    const state = crypto.randomBytes(16).toString('hex');
    const REDIRECT_URI = `http://localhost:${PORT}/auth/patreon/callback`;
    res.cookie('patreon_state', state, { httpOnly: true, sameSite: 'lax', maxAge: 300000 });
    const params = new URLSearchParams({
        response_type: 'code', client_id: PATREON_CLIENT_ID,
        redirect_uri: REDIRECT_URI, scope: 'identity identity.memberships', state
    });
    res.redirect(`https://www.patreon.com/oauth2/authorize?${params}`);
});
app.get('/auth/patreon/callback', async (req, res) => {
    const user = getUser(req);
    if (!user) return res.redirect('/supporters?patreon_error=not_signed_in');
    const { code, state, error } = req.query;
    if (error) return res.redirect(`/supporters?patreon_error=${encodeURIComponent(String(error).slice(0, 60))}`);
    if (!state || state !== req.cookies.patreon_state) return res.redirect('/supporters?patreon_error=state_mismatch');
    res.clearCookie('patreon_state');
    try {
        const REDIRECT_URI = `http://localhost:${PORT}/auth/patreon/callback`;
        const tokenRes = await fetch('https://www.patreon.com/api/oauth2/token', {
            method: 'POST',
            headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
            body: new URLSearchParams({
                code, grant_type: 'authorization_code',
                client_id: PATREON_CLIENT_ID, client_secret: PATREON_CLIENT_SECRET,
                redirect_uri: REDIRECT_URI
            })
        });
        if (!tokenRes.ok) return res.redirect('/supporters?patreon_error=token_failed');
        const tokens = await tokenRes.json();
        const idParams = new URLSearchParams({
            'include': 'memberships',
            'fields[member]': 'patron_status,currently_entitled_amount_cents,last_charge_status'
        });
        const idRes = await fetch(`https://www.patreon.com/api/oauth2/v2/identity?${idParams}`, {
            headers: { Authorization: `Bearer ${tokens.access_token}` }
        });
        if (!idRes.ok) return res.redirect('/supporters?patreon_error=identity_failed');
        const idData = await idRes.json();
        const memberships = (idData.included || []).filter(x => x.type === 'member');
        let bestCents = 0;
        for (const m of memberships) {
            const a = m.attributes || {};
            if (a.patron_status !== 'active_patron') continue;
            if (a.last_charge_status && a.last_charge_status !== 'Paid') continue;
            const c = Number(a.currently_entitled_amount_cents || 0);
            if (c > bestCents) bestCents = c;
        }
        const tier = patreonAmountToTier(bestCents);
        if (!tier) return res.redirect('/supporters?patreon_error=not_active_patron');
        storedSupporters[String(user.id)] = { tier, grantedAt: Date.now(), via: 'patreon', lastVerifiedCents: bestCents };
        res.redirect(`/supporters?patreon_linked=${tier}`);
    } catch (e) {
        console.error('Patreon callback error:', e.message);
        res.redirect('/supporters?patreon_error=server_error');
    }
});

app.get('/auth/login', (req, res) => {
    const state = crypto.randomBytes(16).toString('hex');
    const codeVerifier = crypto.randomBytes(32).toString('base64url');
    const codeChallenge = crypto.createHash('sha256').update(codeVerifier).digest('base64url');

    const oauthData = Buffer.from(JSON.stringify({ state, codeVerifier })).toString('base64url');
    const secureCookie = process.env.NODE_ENV === 'production';
    res.cookie('oauth_data', oauthData, { httpOnly: true, maxAge: 300000, sameSite: 'lax', secure: secureCookie });

    const params = new URLSearchParams({
        client_id: CLIENT_ID,
        redirect_uri: REDIRECT_URI,
        response_type: 'code',
        scope: 'openid profile',
        state,
        code_challenge: codeChallenge,
        code_challenge_method: 'S256'
    });

    res.redirect(`https://apis.roblox.com/oauth/v1/authorize?${params}`);
});

app.get('/auth/callback', async (req, res) => {
    const { code, state, error } = req.query;

    if (error) return res.redirect('/?auth_error=' + encodeURIComponent(error));

    let oauthData;
    try {
        oauthData = JSON.parse(Buffer.from(req.cookies.oauth_data || '', 'base64url').toString());
    } catch {
        return res.redirect('/?auth_error=missing_oauth_data');
    }

    if (state !== oauthData.state) return res.redirect('/?auth_error=state_mismatch');

    try {
        const tokenRes = await fetch('https://apis.roblox.com/oauth/v1/token', {
            method: 'POST',
            headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
            body: new URLSearchParams({
                grant_type: 'authorization_code',
                code,
                redirect_uri: REDIRECT_URI,
                client_id: CLIENT_ID,
                client_secret: CLIENT_SECRET,
                code_verifier: oauthData.codeVerifier
            })
        });

        if (!tokenRes.ok) return res.redirect('/?auth_error=token_failed');
        const tokens = await tokenRes.json();

        const userRes = await fetch('https://apis.roblox.com/oauth/v1/userinfo', {
            headers: { Authorization: `Bearer ${tokens.access_token}` }
        });

        if (!userRes.ok) return res.redirect('/?auth_error=userinfo_failed');
        const userInfo = await userRes.json();

        const authToken = jwt.sign({
            id: userInfo.sub,
            name: userInfo.preferred_username || userInfo.name,
            displayName: userInfo.nickname || userInfo.name,
            picture: userInfo.picture || null
        }, JWT_SECRET, { expiresIn: '24h' });

        const secureCookie = process.env.NODE_ENV === 'production';
        res.cookie('auth_token', authToken, { httpOnly: true, maxAge: 86400000, sameSite: 'lax', secure: secureCookie });
        res.clearCookie('oauth_data');
        res.redirect('/');
    } catch (err) {
        console.error('Auth callback error:', err);
        res.redirect('/?auth_error=server_error');
    }
});

app.get('/auth/me', (req, res) => {
    const user = getUser(req);
    if (!user) return res.status(401).json({ error: 'Not logged in' });
    res.json(user);
});

app.get('/auth/logout', (req, res) => {
    res.clearCookie('auth_token');
    res.redirect('/');
});

// --- Dev-only login ---
// Roblox OAuth can't complete against localhost unless the callback URL is
// registered, which blocks local admin work. This signs a local session directly.
// Inert unless ALLOW_DEV_LOGIN=1, never in production, and localhost-only.
// Start with:  ALLOW_DEV_LOGIN=1 DEV_LOGIN_ID=<roblox id> npm start
app.get('/dev-login', (req, res) => {
    const enabled = process.env.ALLOW_DEV_LOGIN === '1';
    const isProd = process.env.VERCEL === '1' || process.env.NODE_ENV === 'production';
    // Check the real socket peer, NOT req.hostname — that reads the Host header,
    // which any LAN client can spoof to "localhost" to mint an admin token.
    const remote = (req.socket && req.socket.remoteAddress) || '';
    const localOnly = remote === '127.0.0.1' || remote === '::1' || remote === '::ffff:127.0.0.1';

    if (!enabled || isProd || !localOnly) return res.status(404).send('Not found');

    const id = String(process.env.DEV_LOGIN_ID || ADMIN_IDS[0] || '').trim();
    if (!id) return res.status(500).send('Set DEV_LOGIN_ID or ADMIN_IDS to use /dev-login');

    const name = process.env.DEV_LOGIN_NAME || 'Dev Admin';
    const token = jwt.sign({ id, name, displayName: name, picture: null }, JWT_SECRET, { expiresIn: '24h' });
    res.cookie('auth_token', token, { httpOnly: true, sameSite: 'lax', maxAge: 24 * 60 * 60 * 1000 });
    res.redirect(req.query.next || '/admin');
});

// --- Admin Check ---
app.get('/api/admin-check', (req, res) => {
    const user = getUser(req);
    if (user && ADMIN_IDS.includes(String(user.id))) {
        return res.json({ admin: true });
    }
    res.status(403).json({ admin: false });
});

// --- Group Info Proxy ---
app.get('/api/group-info', async (req, res) => {
    try {
        const groupRes = await fetch(`https://groups.roblox.com/v1/groups/${GROUP_ID}`);
        if (!groupRes.ok) return res.status(groupRes.status).json({ error: 'Roblox API error' });
        const data = await groupRes.json();
        res.json({ memberCount: data.memberCount });
    } catch (err) {
        console.error('Group info error:', err);
        res.status(500).json({ error: 'Failed to fetch group info' });
    }
});

// --- Group Rank Proxy ---
app.get('/api/group-rank/:userId', async (req, res) => {
    const { userId } = req.params;
    try {
        const groupRes = await fetch(`https://groups.roblox.com/v2/users/${userId}/groups/roles`);
        if (!groupRes.ok) return res.status(groupRes.status).json({ error: 'Roblox API error' });
        const data = await groupRes.json();
        const membership = data.data?.find(entry => String(entry.group.id) === GROUP_ID);
        if (membership) {
            res.json({ inGroup: true, role: membership.role.name, rank: membership.role.rank });
        } else {
            res.json({ inGroup: false });
        }
    } catch (err) {
        console.error('Group rank error:', err);
        res.status(500).json({ error: 'Failed to fetch group rank' });
    }
});

// --- New Data Stores ---
let storedProfiles = {};
let storedLeaderboards = {};
let storedComments = {};
let storedNotifications = {};
let storedAchievements = {};
let storedAnalytics = { pageViews: {}, toolUsage: {}, gamePlays: {}, totalEvents: 0 };
let storedGOTW = null;
let storedVoiceProAllowed = new Set();
let storedOrbs = [];
let storedSupporters = {}; // { userId: { tier, grantedAt } }
let storedYoutubeSubs = {}; // { userId: { grantedAt, claimedAt|null, via } }
const ORB_QUOTA_WINDOW_MS = 30 * 24 * 60 * 60 * 1000;
const ORB_TIER_QUOTAS = { bronze: 1, silver: 3, gold: 5 };
const VALID_ORB_TIERS = new Set(['bronze', 'silver', 'gold']);
function randomSpherePos(radius) {
    const u = Math.random(), v = Math.random();
    const theta = 2 * Math.PI * u;
    const phi = Math.acos(2 * v - 1);
    return { x: radius * Math.sin(phi) * Math.cos(theta), y: radius * Math.sin(phi) * Math.sin(theta), z: radius * Math.cos(phi) };
}
function orbTierOf(supporter, isAdmin) {
    if (supporter && VALID_ORB_TIERS.has(supporter.tier)) return supporter.tier;
    if (isAdmin) return 'gold';
    return null;
}
function computeOrbQuotaState(orbs, userId, tier) {
    const now = Date.now();
    const quota = ORB_TIER_QUOTAS[tier] || 0;
    const mine = orbs.filter(o => o.userId === String(userId) && !o.youtube);
    const inWindow = mine.filter(o => (now - (o.addedAt || 0)) < ORB_QUOTA_WINDOW_MS);
    const used = inWindow.length;
    let nextSlotAt = null;
    if (used >= quota && inWindow.length) {
        const oldest = Math.min(...inWindow.map(o => o.addedAt || 0));
        nextSlotAt = oldest + ORB_QUOTA_WINDOW_MS;
    }
    return { quota, usedThisCycle: used, remainingThisCycle: Math.max(0, quota - used), nextSlotAt, totalOrbs: mine.length };
}

// --- Packs (dev mirror of api/packs.js) ---
// Production stores binaries in Vercel Blob; locally we keep them in memory,
// matching the rest of server.js (data is lost on restart).
let storedPacks = [];
const devPackBlobs = new Map(); // `${slug}:${kind}` -> { buf, contentType, filename }

const PACK_SLUG_RE = /^[a-z0-9][a-z0-9-]{0,39}$/;
const PACK_CONTROL_CHARS = new RegExp('[\\u0000-\\u001f\\u007f]', 'g');
const PACK_ALLOWED_EXT = ['.mcpack', '.mcaddon', '.mcworld', '.zip'];
const PACK_EDITIONS = ['bedrock', 'java', 'both'];
const PACK_LINK_KEYS = [
    { key: 'modrinth', label: 'Modrinth' },
    { key: 'curseforge', label: 'CurseForge' }
];

// '' for blank, null for invalid. https only.
function packUrl(v) {
    const s = String(v == null ? '' : v).trim();
    if (!s) return '';
    let u;
    try { u = new URL(s); } catch { return null; }
    if (u.protocol !== 'https:' || !u.hostname) return null;
    return u.toString().slice(0, 300);
}
const PACK_MAX_BYTES = 4 * 1024 * 1024;
const PACK_ICON_MAX_BYTES = 512 * 1024;

function packText(v, max) {
    return String(v == null ? '' : v).replace(PACK_CONTROL_CHARS, '').trim().slice(0, max);
}

function packLooksLikeZip(buf) {
    return buf.length > 4 && buf[0] === 0x50 && buf[1] === 0x4b &&
        (buf[2] === 0x03 || buf[2] === 0x05 || buf[2] === 0x07);
}

function packLooksLikeImage(buf) {
    const png = buf.length > 8 && buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]));
    const jpg = buf.length > 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff;
    return png || jpg;
}

function packPublicView(p) {
    return {
        slug: p.slug,
        name: p.name,
        description: p.description,
        version: p.version,
        edition: p.edition || 'bedrock',
        minecraft: p.minecraft,
        downloads: p.downloads || 0,
        icon: p.icon ? p.icon.url : null,
        file: p.file ? { filename: p.file.filename, size: p.file.size } : null,
        downloadUrl: p.file ? `/dl/${p.slug}` : null,
        links: PACK_LINK_KEYS
            .filter(l => p.links && p.links[l.key])
            .map(l => ({ key: l.key, label: l.label, url: p.links[l.key] })),
        createdAt: p.createdAt,
        updatedAt: p.updatedAt
    };
}

function packIsAdmin(req) {
    const user = getUser(req);
    return !!(user && ADMIN_IDS.includes(String(user.id)));
}

app.get('/api/packs', (req, res) => {
    const action = req.query.action || '';
    const slug = String(req.query.slug || '').toLowerCase();

    if (action === 'blob') {
        const kind = req.query.kind === 'icon' ? 'icon' : 'file';
        const entry = devPackBlobs.get(`${slug}:${kind}`);
        if (!entry) return res.status(404).json({ error: 'Not found' });
        res.setHeader('Content-Type', entry.contentType);
        if (kind === 'file') res.setHeader('Content-Disposition', `attachment; filename="${entry.filename}"`);
        return res.end(entry.buf);
    }

    if (action === 'download') {
        const pack = storedPacks.find(p => p.slug === slug);
        if (!pack || !pack.file) return res.status(404).json({ error: 'Pack not found' });
        pack.downloads = (pack.downloads || 0) + 1;
        res.setHeader('Cache-Control', 'no-store');
        return res.redirect(302, pack.file.url);
    }

    if (slug) {
        const pack = storedPacks.find(p => p.slug === slug);
        if (!pack) return res.status(404).json({ error: 'Pack not found' });
        return res.json(packPublicView(pack));
    }

    res.json(storedPacks.map(packPublicView));
});

// Detail pages are client-rendered by packs.html; mirror the Vercel rewrite locally.
app.get('/packs/:slug', (req, res) => {
    res.sendFile(pathMod.join(__dirname, 'public', 'packs.html'));
});

app.get('/dl/:slug', (req, res) => {
    const slug = String(req.params.slug || '').toLowerCase();
    res.redirect(302, `/api/packs?action=download&slug=${encodeURIComponent(slug)}`);
});

// express.raw() throws PayloadTooLargeError past the limit, which would surface as
// an HTML 500. Convert it to the same JSON 413 the serverless handler returns.
function packRawBody(req, res, next) {
    express.raw({ type: 'application/octet-stream', limit: '4mb' })(req, res, err => {
        if (err) {
            const tooBig = err.type === 'entity.too.large' || err.status === 413;
            return res.status(tooBig ? 413 : 400).json({
                error: tooBig ? 'File exceeds the 4MB limit for this route' : 'Could not read upload'
            });
        }
        next();
    });
}

app.post('/api/packs', packRawBody, (req, res) => {
    if (!packIsAdmin(req)) return res.status(403).json({ error: 'Not authorized' });

    const action = req.query.action || '';
    const slug = String(req.query.slug || '').toLowerCase();

    if (action === 'upload') {
        if (!PACK_SLUG_RE.test(slug)) return res.status(400).json({ error: 'Invalid slug' });

        const kind = req.query.kind === 'icon' ? 'icon' : 'file';
        const filename = packText(req.query.filename, 120).replace(/[^a-zA-Z0-9._-]/g, '_');
        if (!filename) return res.status(400).json({ error: 'Missing filename' });

        const buf = Buffer.isBuffer(req.body) ? req.body : Buffer.alloc(0);
        if (!buf.length) return res.status(400).json({ error: 'Empty upload' });

        const maxBytes = kind === 'icon' ? PACK_ICON_MAX_BYTES : PACK_MAX_BYTES;
        if (buf.length > maxBytes) {
            return res.status(413).json({ error: `File exceeds the ${Math.round(maxBytes / 1024 / 1024 * 10) / 10}MB limit for this route` });
        }

        if (kind === 'file') {
            const ext = filename.slice(filename.lastIndexOf('.')).toLowerCase();
            if (!PACK_ALLOWED_EXT.includes(ext)) {
                return res.status(400).json({ error: `Extension must be one of ${PACK_ALLOWED_EXT.join(', ')}` });
            }
            if (!packLooksLikeZip(buf)) {
                return res.status(400).json({ error: 'File is not a valid pack archive (missing zip signature)' });
            }
        } else if (!packLooksLikeImage(buf)) {
            return res.status(400).json({ error: 'Icon must be a PNG or JPEG' });
        }

        devPackBlobs.set(`${slug}:${kind}`, {
            buf,
            filename,
            contentType: kind === 'icon' ? (buf[0] === 0x89 ? 'image/png' : 'image/jpeg') : 'application/octet-stream'
        });

        let pack = storedPacks.find(p => p.slug === slug);
        if (!pack) {
            pack = { slug, name: slug, description: '', version: '', edition: 'bedrock', minecraft: '', downloads: 0, createdAt: Date.now() };
            storedPacks.push(pack);
        }
        // Cache-bust: the dev blob URL is otherwise identical across re-uploads,
        // so a replaced icon would keep showing the old image.
        const blobUrl = `/api/packs?action=blob&slug=${encodeURIComponent(slug)}&kind=${kind}&v=${Date.now()}`;
        if (kind === 'icon') pack.icon = { url: blobUrl, size: buf.length };
        else pack.file = { url: blobUrl, filename, size: buf.length };
        pack.updatedAt = Date.now();

        return res.json({ success: true, pack: packPublicView(pack) });
    }

    if (action === 'meta') {
        const data = req.body && !Buffer.isBuffer(req.body) ? req.body : {};
        const s = String(data.slug || '').toLowerCase();
        if (!PACK_SLUG_RE.test(s)) {
            return res.status(400).json({ error: 'Slug must be lowercase letters, numbers and hyphens (max 40)' });
        }
        // Validate everything before mutating, so a rejected request leaves no ghost record.
        const edition = String(data.edition || '').toLowerCase();
        if (edition && !PACK_EDITIONS.includes(edition)) {
            return res.status(400).json({ error: `Edition must be one of ${PACK_EDITIONS.join(', ')}` });
        }

        const links = {};
        for (const l of PACK_LINK_KEYS) {
            const url = packUrl(data[l.key]);
            if (url === null) {
                return res.status(400).json({ error: `${l.label} link must be a full https:// URL` });
            }
            if (url) links[l.key] = url;
        }

        let pack = storedPacks.find(p => p.slug === s);
        if (!pack) {
            pack = { slug: s, downloads: 0, createdAt: Date.now(), file: null, icon: null };
            storedPacks.push(pack);
        }

        pack.name = packText(data.name, 80) || s;
        pack.description = packText(data.description, 600);
        pack.version = packText(data.version, 24);
        pack.edition = edition || pack.edition || 'bedrock';
        pack.minecraft = packText(data.minecraft, 40);
        pack.links = links;
        pack.updatedAt = Date.now();
        return res.json({ success: true, pack: packPublicView(pack) });
    }

    res.status(400).json({ error: 'Unknown action' });
});

app.delete('/api/packs', (req, res) => {
    if (!packIsAdmin(req)) return res.status(403).json({ error: 'Not authorized' });
    const slug = String(req.query.slug || '').toLowerCase();
    if (!PACK_SLUG_RE.test(slug)) return res.status(400).json({ error: 'Invalid slug' });
    if (!storedPacks.some(p => p.slug === slug)) return res.status(404).json({ error: 'Pack not found' });
    devPackBlobs.delete(`${slug}:file`);
    devPackBlobs.delete(`${slug}:icon`);
    storedPacks = storedPacks.filter(p => p.slug !== slug);
    res.json({ success: true });
});

// --- Documents ---
let storedDocs = [];

app.get('/api/docs', (req, res) => {
    res.json(storedDocs);
});

app.post('/api/docs', (req, res) => {
    const user = getUser(req);
    if (!user || !ADMIN_IDS.includes(String(user.id))) return res.status(403).json({ error: 'Not authorized' });
    const data = req.body;
    if (!data.title || typeof data.title !== 'string') return res.status(400).json({ error: 'Title required' });
    data.title = data.title.trim().slice(0, 200);
    data.content = String(data.content || '').slice(0, 500000);
    const now = Date.now();
    if (data.id) {
        storedDocs = storedDocs.map(d => d.id === data.id ? { ...d, title: data.title, content: data.content, updatedAt: now } : d);
    } else {
        storedDocs.push({ id: Date.now().toString(), title: data.title, content: data.content, createdAt: now, updatedAt: now });
    }
    res.json({ success: true, docs: storedDocs });
});

app.delete('/api/docs', (req, res) => {
    const user = getUser(req);
    if (!user || !ADMIN_IDS.includes(String(user.id))) return res.status(403).json({ error: 'Not authorized' });
    storedDocs = storedDocs.filter(d => d.id !== req.body.id);
    res.json({ success: true, docs: storedDocs });
});

// --- Events ---
let storedEvents = [];

app.get('/api/events', (req, res) => {
    res.json(storedEvents);
});

app.post('/api/events', (req, res) => {
    const user = getUser(req);
    if (!user || !ADMIN_IDS.includes(String(user.id))) return res.status(403).json({ error: 'Not authorized' });
    const data = req.body;
    if (!data.title || typeof data.title !== 'string') return res.status(400).json({ error: 'Title required' });
    const cleaned = {
        title: data.title.trim().slice(0, 200),
        description: String(data.description || '').slice(0, 2000),
        game: String(data.game || '').slice(0, 100),
        date: String(data.date || '').slice(0, 50)
    };
    if (data.id) {
        storedEvents = storedEvents.map(e => e.id === data.id ? { ...e, ...cleaned } : e);
    } else {
        cleaned.id = Date.now().toString();
        storedEvents.push(cleaned);
    }
    res.json({ success: true, events: storedEvents });
});

app.delete('/api/events', (req, res) => {
    const user = getUser(req);
    if (!user || !ADMIN_IDS.includes(String(user.id))) return res.status(403).json({ error: 'Not authorized' });
    storedEvents = storedEvents.filter(e => e.id !== req.body.id);
    res.json({ success: true, events: storedEvents });
});

// --- Ideas ---
let storedIdeas = [];

app.get('/api/ideas', (req, res) => res.json(storedIdeas));

function getVisitorId(req) {
    const user = getUser(req);
    if (user) return String(user.id);
    const ip = req.ip || 'unknown';
    return 'visitor_' + Buffer.from(ip).toString('base64').slice(0, 12);
}

app.post('/api/ideas', (req, res) => {
    const user = getUser(req);
    const visitorId = getVisitorId(req);
    const action = req.query.action;
    const data = req.body;

    if (action === 'submit') {
        const title = String(data.title || '').trim().slice(0, 80);
        if (!title) return res.status(400).json({ error: 'Title required' });
        if (storedIdeas.filter(i => i.authorId === visitorId).length >= 10) return res.status(400).json({ error: 'Max 10 ideas' });
        storedIdeas.push({
            id: Date.now().toString(), title,
            description: String(data.description || '').trim().slice(0, 500),
            type: data.type === 'suggestion' ? 'suggestion' : 'game-idea',
            game: data.type === 'suggestion' ? String(data.game || '').slice(0, 50) : '',
            authorId: visitorId, authorName: String(data.authorName || 'Anonymous').trim().slice(0, 30),
            votes: 0, votedBy: [], createdAt: Date.now(), status: 'open',
        });
        return res.json({ success: true, id: storedIdeas[storedIdeas.length - 1].id });
    }
    if (action === 'vote') {
        const idea = storedIdeas.find(i => i.id === data.id);
        if (!idea) return res.status(404).json({ error: 'Not found' });
        if (!idea.votedBy) idea.votedBy = [];
        if (!idea.downvotedBy) idea.downvotedBy = [];
        const dir = data.direction || 'up';
        if (dir === 'up') {
            idea.downvotedBy = idea.downvotedBy.filter(id => id !== visitorId);
            if (idea.votedBy.includes(visitorId)) idea.votedBy = idea.votedBy.filter(id => id !== visitorId);
            else idea.votedBy.push(visitorId);
        } else {
            idea.votedBy = idea.votedBy.filter(id => id !== visitorId);
            if (idea.downvotedBy.includes(visitorId)) idea.downvotedBy = idea.downvotedBy.filter(id => id !== visitorId);
            else idea.downvotedBy.push(visitorId);
        }
        idea.votes = idea.votedBy.length - idea.downvotedBy.length;
        return res.json({ success: true, votes: idea.votes });
    }
    if (action === 'status' && user && ADMIN_IDS.includes(String(user.id))) {
        const idea = storedIdeas.find(i => i.id === data.id);
        if (idea) {
            const validStatuses = ['open', 'planned', 'in-progress', 'done', 'declined'];
            idea.status = validStatuses.includes(data.status) ? data.status : 'open';
        }
        return res.json({ success: true });
    }
    res.status(400).json({ error: 'Unknown action' });
});

app.delete('/api/ideas', (req, res) => {
    const user = getUser(req);
    const visitorId = getVisitorId(req);
    const isAdm = user && ADMIN_IDS.includes(String(user.id));
    const idea = storedIdeas.find(i => i.id === req.body.id);
    if (idea && (isAdm || idea.authorId === visitorId)) {
        storedIdeas = storedIdeas.filter(i => i.id !== req.body.id);
        return res.json({ success: true });
    }
    res.status(403).json({ error: 'Not authorized' });
});

// --- Player Data ---
app.get('/api/game-data/:universeId', async (req, res) => {
    const user = getUser(req);
    if (!user) return res.status(401).json({ error: 'Not logged in' });

    const { universeId } = req.params;
    const apiKey = API_KEYS[universeId];
    if (!apiKey) return res.status(400).json({ error: 'Game not supported' });

    const entryKey = `Player_${user.id}`;
    try {
        const url = `https://apis.roblox.com/datastores/v1/universes/${universeId}/standard-datastores/datastore/entries/entry?datastoreName=PlayerData_v1&entryKey=${encodeURIComponent(entryKey)}`;
        const dsRes = await fetch(url, { headers: { 'x-api-key': apiKey } });

        if (dsRes.status === 404) return res.json({ found: false, message: 'No data yet — play the game first!' });
        if (!dsRes.ok) {
            console.error('DataStore API error:', dsRes.status);
            return res.status(dsRes.status).json({ error: 'Failed to fetch data' });
        }

        const data = await dsRes.json();
        res.json({ found: true, ...data });
    } catch (err) {
        console.error('DataStore fetch error:', err);
        res.status(500).json({ error: 'Server error' });
    }
});


// --- Profiles ---
app.get('/api/profile/:userId', (req, res) => {
    const profile = storedProfiles[req.params.userId];
    if (!profile) return res.json({ found: false });
    res.json({ found: true, ...profile });
});

app.post('/api/profile', (req, res) => {
    const user = getUser(req);
    if (!user) return res.status(401).json({ error: 'Not logged in' });
    const data = req.body;
    const existing = storedProfiles[user.id] || {};
    storedProfiles[user.id] = {
        ...existing,
        userId: user.id,
        username: user.name,
        displayName: user.displayName,
        picture: user.picture,
        bio: String(data.bio || existing.bio || '').slice(0, 300),
        favoriteGame: String(data.favoriteGame || existing.favoriteGame || '').slice(0, 50),
        updatedAt: Date.now(),
        createdAt: existing.createdAt || Date.now()
    };
    res.json({ success: true, profile: storedProfiles[user.id] });
});

// --- Leaderboards ---
app.get('/api/leaderboards/:gameId', (req, res) => {
    const scores = storedLeaderboards[req.params.gameId] || [];
    res.json(scores.slice(0, 50));
});

app.post('/api/leaderboards', (req, res) => {
    const user = getUser(req);
    if (!user) return res.status(401).json({ error: 'Not logged in' });
    const { gameId, score } = req.body;
    if (!gameId || typeof score !== 'number') return res.status(400).json({ error: 'gameId and score required' });
    if (!storedLeaderboards[gameId]) storedLeaderboards[gameId] = [];
    const board = storedLeaderboards[gameId];
    const existing = board.find(e => e.userId === String(user.id));
    if (existing) {
        if (score > existing.score) {
            existing.score = score;
            existing.date = Date.now();
        }
    } else {
        board.push({ userId: String(user.id), userName: user.displayName || user.name, score, date: Date.now() });
    }
    board.sort((a, b) => b.score - a.score);
    if (board.length > 100) board.length = 100;
    res.json({ success: true });
});

// --- Comments ---
app.get('/api/comments', (req, res) => {
    const target = req.query.target;
    if (!target) return res.json([]);
    res.json(storedComments[target] || []);
});

app.post('/api/comments', (req, res) => {
    const user = getUser(req);
    if (!user) return res.status(401).json({ error: 'Not logged in' });
    const { target, text } = req.body;
    if (!target || !text) return res.status(400).json({ error: 'target and text required' });
    if (!storedComments[target]) storedComments[target] = [];
    const comment = {
        id: Date.now().toString(),
        userId: String(user.id),
        userName: user.displayName || user.name,
        userPicture: user.picture,
        text: String(text).slice(0, 1000),
        createdAt: Date.now()
    };
    storedComments[target].push(comment);
    // Notify idea/doc owner
    const [type, id] = target.split(':');
    if (type === 'idea') {
        const idea = storedIdeas.find(i => i.id === id);
        if (idea && idea.authorId !== String(user.id)) {
            if (!storedNotifications[idea.authorId]) storedNotifications[idea.authorId] = [];
            storedNotifications[idea.authorId].push({
                id: Date.now().toString() + '_c',
                type: 'comment',
                message: `${comment.userName} commented on your idea "${idea.title}"`,
                link: `/ideas.html#idea-${id}`,
                read: false,
                createdAt: Date.now()
            });
        }
    }
    res.json({ success: true, comment });
});

app.delete('/api/comments', (req, res) => {
    const user = getUser(req);
    if (!user) return res.status(401).json({ error: 'Not logged in' });
    const { target, commentId } = req.body;
    if (!target || !commentId) return res.status(400).json({ error: 'target and commentId required' });
    const comments = storedComments[target];
    if (!comments) return res.status(404).json({ error: 'Not found' });
    const isAdm = ADMIN_IDS.includes(String(user.id));
    const comment = comments.find(c => c.id === commentId);
    if (!comment) return res.status(404).json({ error: 'Not found' });
    if (comment.userId !== String(user.id) && !isAdm) return res.status(403).json({ error: 'Not authorized' });
    storedComments[target] = comments.filter(c => c.id !== commentId);
    res.json({ success: true });
});

// --- Notifications ---
app.get('/api/notifications', (req, res) => {
    const user = getUser(req);
    if (!user) return res.status(401).json({ error: 'Not logged in' });
    const notifs = storedNotifications[String(user.id)] || [];
    res.json(notifs.slice(-50).reverse());
});

app.post('/api/notifications', (req, res) => {
    const user = getUser(req);
    if (!user) return res.status(401).json({ error: 'Not logged in' });
    const action = req.query.action;
    const userId = String(user.id);
    if (!storedNotifications[userId]) storedNotifications[userId] = [];
    if (action === 'read') {
        const notif = storedNotifications[userId].find(n => n.id === req.body.id);
        if (notif) notif.read = true;
    } else if (action === 'readAll') {
        storedNotifications[userId].forEach(n => n.read = true);
    }
    res.json({ success: true });
});

// --- Achievements ---
const ACHIEVEMENT_DEFS = [
    { id: 'first_game', name: 'First Game', desc: 'Play your first arcade game', icon: '🎮' },
    { id: 'all_games', name: 'Arcade Master', desc: 'Play all 6 arcade games', icon: '🏆' },
    { id: 'first_idea', name: 'Idea Spark', desc: 'Submit your first idea', icon: '💡' },
    { id: 'five_ideas', name: 'Idea Machine', desc: 'Submit 5 ideas', icon: '🧠' },
    { id: 'first_comment', name: 'Conversationalist', desc: 'Post your first comment', icon: '💬' },
    { id: 'ten_comments', name: 'Community Voice', desc: 'Post 10 comments', icon: '📢' },
    { id: 'first_vote', name: 'Democracy', desc: 'Cast your first vote', icon: '🗳️' },
    { id: 'high_scorer', name: 'High Scorer', desc: 'Get on a global leaderboard', icon: '⭐' },
    { id: 'tool_user', name: 'Tool Time', desc: 'Use 3 different tools', icon: '🔧' },
    { id: 'profile_setup', name: 'Identity', desc: 'Set up your profile', icon: '👤' },
];

app.get('/api/achievements', (req, res) => {
    const user = getUser(req);
    if (!user) return res.json({ defs: ACHIEVEMENT_DEFS, earned: [] });
    const earned = storedAchievements[String(user.id)] || [];
    res.json({ defs: ACHIEVEMENT_DEFS, earned });
});

function verifyAchievementDev(id, userId) {
    const uid = String(userId);
    if (id === 'first_idea' || id === 'five_ideas') {
        const mine = storedIdeas.filter(i => String(i.authorId) === uid).length;
        return id === 'first_idea' ? mine >= 1 : mine >= 5;
    }
    if (id === 'profile_setup') {
        const p = storedProfiles[uid];
        return !!(p && (p.bio || p.about || (p.skills && p.skills.length)));
    }
    if (id === 'high_scorer') {
        for (const gid of Object.keys(storedLeaderboards || {})) {
            if ((storedLeaderboards[gid] || []).some(e => String(e.userId) === uid)) return true;
        }
        return false;
    }
    return false;
}

app.post('/api/achievements', (req, res) => {
    const user = getUser(req);
    if (!user) return res.status(401).json({ error: 'Not logged in' });
    const { achievementId } = req.body;
    const def = ACHIEVEMENT_DEFS.find(a => a.id === achievementId);
    if (!def) return res.status(400).json({ error: 'Invalid achievement' });
    const userId = String(user.id);
    if (!verifyAchievementDev(achievementId, userId)) {
        return res.status(403).json({ error: 'Not eligible for this achievement' });
    }
    if (!storedAchievements[userId]) storedAchievements[userId] = [];
    if (!storedAchievements[userId].includes(achievementId)) {
        storedAchievements[userId].push(achievementId);
        if (!storedNotifications[userId]) storedNotifications[userId] = [];
        storedNotifications[userId].push({
            id: Date.now().toString() + '_a',
            type: 'achievement',
            message: `Achievement unlocked: ${def.icon} ${def.name}`,
            read: false,
            createdAt: Date.now()
        });
    }
    res.json({ success: true, earned: storedAchievements[userId] });
});

// --- Analytics ---
const ALLOWED_ANALYTICS_EVENTS = new Set(['pageView', 'toolUse', 'gamePlay']);
const MAX_DISTINCT_KEYS = 500;
app.post('/api/analytics', (req, res) => {
    const { event, data } = req.body;
    if (!event || !ALLOWED_ANALYTICS_EVENTS.has(event)) return res.status(400).json({ error: 'Invalid event' });
    storedAnalytics.totalEvents++;
    const dimKey = (raw) => String(raw || 'unknown').slice(0, 80).replace(/[^\w\-./?#=:]/g, '');
    if (event === 'pageView') {
        const page = dimKey(data?.page);
        if (Object.keys(storedAnalytics.pageViews).length < MAX_DISTINCT_KEYS || storedAnalytics.pageViews[page] !== undefined) {
            storedAnalytics.pageViews[page] = (storedAnalytics.pageViews[page] || 0) + 1;
        }
    } else if (event === 'toolUse') {
        const tool = dimKey(data?.tool);
        if (Object.keys(storedAnalytics.toolUsage).length < MAX_DISTINCT_KEYS || storedAnalytics.toolUsage[tool] !== undefined) {
            storedAnalytics.toolUsage[tool] = (storedAnalytics.toolUsage[tool] || 0) + 1;
        }
    } else if (event === 'gamePlay') {
        const game = dimKey(data?.game);
        if (Object.keys(storedAnalytics.gamePlays).length < MAX_DISTINCT_KEYS || storedAnalytics.gamePlays[game] !== undefined) {
            storedAnalytics.gamePlays[game] = (storedAnalytics.gamePlays[game] || 0) + 1;
        }
    }
    res.json({ success: true });
});

app.get('/api/analytics', (req, res) => {
    const user = getUser(req);
    if (!user || !ADMIN_IDS.includes(String(user.id))) return res.status(403).json({ error: 'Not authorized' });
    res.json(storedAnalytics);
});

// --- Supporter Orbs ---
app.get('/api/orbs', (req, res) => {
    const action = req.query.action || 'list';
    if (action === 'list') {
        return res.json({ orbs: storedOrbs.map(o => ({
            name: o.name || null, description: o.description || null,
            source: o.youtube ? 'youtube' : 'patreon',
            x: o.x, y: o.y, z: o.z, addedAt: o.addedAt
        })) });
    }
    if (action === 'status') {
        const user = getUser(req);
        if (!user) return res.json({ signedIn: false, isSupporter: false });
        const uid = String(user.id);
        const isAdm = ADMIN_IDS.includes(uid);
        const supporter = storedSupporters[uid] || null;
        const tier = orbTierOf(supporter, isAdm);
        const isSupporter = !!tier;
        const q = computeOrbQuotaState(storedOrbs, uid, tier);
        const ytGrant = storedYoutubeSubs[uid] || null;
        const youtubeOrbAvailable = !!(ytGrant && !ytGrant.claimedAt);
        const canClaim = isSupporter && q.remainingThisCycle > 0;
        return res.json({
            signedIn: true, isSupporter, tier,
            quota: q.quota,
            usedThisCycle: q.usedThisCycle,
            remainingThisCycle: q.remainingThisCycle,
            nextSlotAt: q.nextSlotAt,
            orbCount: q.totalOrbs,
            canClaim,
            youtubeOrbAvailable,
            youtubeOrbClaimed: !!(ytGrant && ytGrant.claimedAt)
        });
    }
    res.status(400).json({ error: 'Unknown GET action' });
});
app.post('/api/orbs', (req, res) => {
    const action = req.query.action || '';
    const data = req.body || {};
    if (action === 'claimYoutube') {
        const user = getUser(req);
        if (!user) return res.status(401).json({ error: 'Sign in first' });
        const uid = String(user.id);
        if (storedYoutubeSubs[uid]) return res.status(400).json({ error: 'Already claimed' });
        storedYoutubeSubs[uid] = { grantedAt: Date.now(), via: 'self', claimedAt: null };
        return res.json({ success: true, youtubeOrbAvailable: true });
    }
    if (action === 'claim') {
        const user = getUser(req);
        if (!user) return res.status(401).json({ error: 'Sign in first' });
        const uid = String(user.id);
        const isAdm = ADMIN_IDS.includes(uid);
        const supporter = storedSupporters[uid] || null;
        const tier = orbTierOf(supporter, isAdm);
        const useYoutube = data.source === 'youtube';
        if (useYoutube) {
            const grant = storedYoutubeSubs[uid];
            if (!grant) return res.status(403).json({ error: 'No YouTube orb granted' });
            if (grant.claimedAt) return res.status(400).json({ error: 'YouTube orb already claimed' });
        } else {
            if (!tier) return res.status(403).json({ error: 'Not a supporter' });
            const q = computeOrbQuotaState(storedOrbs, uid, tier);
            if (q.remainingThisCycle <= 0) {
                return res.status(429).json({ error: 'Monthly quota reached', nextSlotAt: q.nextSlotAt });
            }
        }
        const name = String(data.name || '').trim().slice(0, 32);
        const description = String(data.description || '').trim().slice(0, 200);
        let pos;
        const cx = Number(data.x), cy = Number(data.y), cz = Number(data.z);
        if (Number.isFinite(cx) && Number.isFinite(cy) && Number.isFinite(cz)) {
            const r = Math.sqrt(cx * cx + cy * cy + cz * cz);
            if (r < 30 || r > 200) return res.status(400).json({ error: 'Position out of bounds (radius must be 30-200)' });
            pos = { x: cx, y: cy, z: cz };
        } else {
            pos = randomSpherePos(70 + Math.random() * 25);
        }
        const orb = {
            userId: uid, name: name || null, description: description || null,
            youtube: !!useYoutube,
            x: pos.x, y: pos.y, z: pos.z, addedAt: Date.now()
        };
        storedOrbs.push(orb);
        if (useYoutube) storedYoutubeSubs[uid].claimedAt = orb.addedAt;
        return res.json({ success: true, orb: { name: orb.name, description: orb.description, source: orb.youtube ? 'youtube' : 'patreon', x: orb.x, y: orb.y, z: orb.z, addedAt: orb.addedAt } });
    }
    // Admin
    const user = getUser(req);
    if (!user || !ADMIN_IDS.includes(String(user.id))) return res.status(403).json({ error: 'Admin only' });
    if (action === 'grant') {
        const userId = String(data.userId || '').trim();
        if (!/^\d+$/.test(userId)) return res.status(400).json({ error: 'Invalid userId' });
        const tier = VALID_ORB_TIERS.has(data.tier) ? data.tier : 'bronze';
        storedSupporters[userId] = { tier, grantedAt: Date.now() };
        return res.json({ success: true });
    }
    if (action === 'revoke') {
        delete storedSupporters[String(data.userId || '').trim()];
        return res.json({ success: true });
    }
    if (action === 'grantYoutube') {
        const userId = String(data.userId || '').trim();
        if (!/^\d+$/.test(userId)) return res.status(400).json({ error: 'Invalid userId' });
        if (!storedYoutubeSubs[userId]) {
            storedYoutubeSubs[userId] = { grantedAt: Date.now(), via: 'admin', claimedAt: null };
        }
        return res.json({ success: true });
    }
    if (action === 'revokeYoutube') {
        delete storedYoutubeSubs[String(data.userId || '').trim()];
        return res.json({ success: true });
    }
    if (action === 'supporters') {
        return res.json({
            supporters: Object.entries(storedSupporters).map(([userId, info]) => ({ userId, ...info })),
            youtube: Object.entries(storedYoutubeSubs).map(([userId, info]) => ({ userId, grantedAt: info.grantedAt, claimedAt: info.claimedAt, via: info.via || 'admin' }))
        });
    }
    res.status(400).json({ error: 'Unknown action' });
});

// --- Voice Changer Pro access ---
app.get('/api/voice-access', (req, res) => {
    const user = getUser(req);
    if (!user) return res.json({ access: 'free', reason: 'not_signed_in' });
    if (ADMIN_IDS.includes(String(user.id))) return res.json({ access: 'pro', reason: 'admin' });
    if (storedVoiceProAllowed.has(String(user.id))) return res.json({ access: 'pro', reason: 'allowed' });
    res.json({ access: 'free', reason: 'no_grant' });
});

app.post('/api/voice-access', (req, res) => {
    const action = req.query.action;
    const data = req.body || {};
    if (action === 'webhook-grant') {
        const secret = process.env.ROBLOX_GRANT_SECRET || '';
        if (!secret) return res.status(503).json({ error: 'Webhook not configured' });
        const provided = req.headers['x-roblox-secret'];
        const ok = typeof provided === 'string'
            && Buffer.byteLength(provided) === Buffer.byteLength(secret)
            && crypto.timingSafeEqual(Buffer.from(provided), Buffer.from(secret));
        if (!ok) return res.status(403).json({ error: 'Bad secret' });
        const userId = String(data.userId || '').trim();
        if (!/^\d+$/.test(userId)) return res.status(400).json({ error: 'Invalid userId' });
        storedVoiceProAllowed.add(userId);
        return res.json({ success: true });
    }
    const user = getUser(req);
    if (!user || !ADMIN_IDS.includes(String(user.id))) return res.status(403).json({ error: 'Admin only' });
    if (action === 'list') return res.json({ allowed: [...storedVoiceProAllowed] });
    if (action === 'grant') {
        const userId = String(data.userId || '').trim();
        if (!/^\d+$/.test(userId)) return res.status(400).json({ error: 'Invalid userId (digits only)' });
        storedVoiceProAllowed.add(userId);
        return res.json({ success: true, allowed: [...storedVoiceProAllowed] });
    }
    if (action === 'revoke') {
        storedVoiceProAllowed.delete(String(data.userId || '').trim());
        return res.json({ success: true, allowed: [...storedVoiceProAllowed] });
    }
    return res.status(400).json({ error: 'Unknown action' });
});

// --- Discord live status ---
const DISCORD_INVITE_CODE = process.env.DISCORD_INVITE_CODE || 'bZbV6fHG8C';
const DISCORD_INVITE_URL = `https://discord.gg/${DISCORD_INVITE_CODE}`;
let discordCache = null;
const DISCORD_CACHE_MS = 60 * 1000;

app.get('/api/discord-status', async (req, res) => {
    const now = Date.now();
    if (discordCache && (now - discordCache.at) < DISCORD_CACHE_MS) {
        return res.json({ ...discordCache.data, invite: DISCORD_INVITE_URL });
    }
    try {
        const r = await fetch(`https://discord.com/api/v10/invites/${DISCORD_INVITE_CODE}?with_counts=true`, {
            headers: { 'User-Agent': 'GameHubsWebsite/1.0' }
        });
        if (!r.ok) throw new Error(`Discord ${r.status}`);
        const data = await r.json();
        const out = {
            online: Number(data.approximate_presence_count) || 0,
            members: Number(data.approximate_member_count) || 0
        };
        discordCache = { data: out, at: now };
        res.json({ ...out, invite: DISCORD_INVITE_URL });
    } catch (e) {
        if (discordCache) return res.json({ ...discordCache.data, invite: DISCORD_INVITE_URL, stale: true });
        res.status(502).json({ error: 'Discord unavailable', invite: DISCORD_INVITE_URL });
    }
});

// --- Game of the Week ---
app.get('/api/gotw', (req, res) => {
    res.json(storedGOTW || { active: false });
});

app.post('/api/gotw', (req, res) => {
    const user = getUser(req);
    if (!user || !ADMIN_IDS.includes(String(user.id))) return res.status(403).json({ error: 'Not authorized' });
    const { title, description, link, image } = req.body;
    storedGOTW = {
        active: true,
        title: String(title || '').slice(0, 100),
        description: String(description || '').slice(0, 500),
        link: String(link || '').slice(0, 200),
        image: String(image || '').slice(0, 200),
        setBy: user.displayName || user.name,
        setAt: Date.now()
    };
    res.json({ success: true, gotw: storedGOTW });
});

// --- YouTube channel feed (cached, no API key) ---
let ytCache = null; // { videos, fetchedAt }
const YT_CHANNEL_ID = 'UCFYuc-1Y--khjOofJEPAaxg';
const YT_CACHE_TTL_MS = 60 * 60 * 1000;
function parseYouTubeRSS(xml) {
    const entries = xml.split('<entry>').slice(1);
    return entries.map(e => {
        const get = (re) => { const m = e.match(re); return m ? m[1] : ''; };
        const videoId = get(/<yt:videoId>([^<]+)<\/yt:videoId>/);
        const title = get(/<title>([^<]+)<\/title>/);
        const published = get(/<published>([^<]+)<\/published>/);
        const description = get(/<media:description>([\s\S]*?)<\/media:description>/);
        return {
            videoId,
            title: title.replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'"),
            published,
            description: description.slice(0, 200),
            thumbnail: videoId ? `https://i.ytimg.com/vi/${videoId}/mqdefault.jpg` : '',
            url: videoId ? `https://www.youtube.com/watch?v=${videoId}` : ''
        };
    }).filter(v => v.videoId);
}
app.get('/api/youtube', async (req, res) => {
    if (ytCache && (Date.now() - ytCache.fetchedAt) < YT_CACHE_TTL_MS) {
        return res.json({ videos: ytCache.videos, cached: true });
    }
    try {
        const r = await fetch(`https://www.youtube.com/feeds/videos.xml?channel_id=${YT_CHANNEL_ID}`);
        if (!r.ok) {
            if (ytCache) return res.json({ videos: ytCache.videos, cached: true, stale: true });
            return res.status(502).json({ error: 'YouTube feed unavailable' });
        }
        const xml = await r.text();
        const videos = parseYouTubeRSS(xml);
        ytCache = { videos, fetchedAt: Date.now() };
        res.json({ videos, cached: false });
    } catch (err) {
        console.error('YouTube fetch error:', err);
        if (ytCache) return res.json({ videos: ytCache.videos, cached: true, stale: true });
        res.status(500).json({ error: 'YouTube fetch failed' });
    }
});

// --- Shared Scripts ---
let storedSharedScripts = [];

app.get('/api/shared-scripts', (req, res) => res.json(storedSharedScripts));

app.post('/api/shared-scripts', (req, res) => {
    const user = getUser(req);
    if (!user) return res.status(401).json({ error: 'Not logged in' });
    const action = req.query.action;
    const data = req.body;
    if (action === 'vote') {
        const script = storedSharedScripts.find(s => s.id === data.id);
        if (!script) return res.status(404).json({ error: 'Not found' });
        if (!script.votedBy) script.votedBy = [];
        const userId = String(user.id);
        if (script.votedBy.includes(userId)) script.votedBy = script.votedBy.filter(id => id !== userId);
        else script.votedBy.push(userId);
        script.votes = script.votedBy.length;
        return res.json({ success: true, votes: script.votes });
    }
    const title = String(data.title || '').trim().slice(0, 100);
    const code = String(data.code || '').trim().slice(0, 10000);
    if (!title || !code) return res.status(400).json({ error: 'Title and code required' });
    storedSharedScripts.push({
        id: Date.now().toString(), title,
        description: String(data.description || '').trim().slice(0, 500),
        code, category: String(data.category || 'general').slice(0, 30),
        authorId: String(user.id), authorName: user.displayName || user.name,
        votes: 0, votedBy: [], createdAt: Date.now()
    });
    res.json({ success: true });
});

app.delete('/api/shared-scripts', (req, res) => {
    const user = getUser(req);
    if (!user) return res.status(401).json({ error: 'Not logged in' });
    const script = storedSharedScripts.find(s => s.id === req.body.id);
    if (!script) return res.status(404).json({ error: 'Not found' });
    if (script.authorId !== String(user.id) && !ADMIN_IDS.includes(String(user.id))) return res.status(403).json({ error: 'Not authorized' });
    storedSharedScripts = storedSharedScripts.filter(s => s.id !== req.body.id);
    res.json({ success: true });
});

// --- Q&A ---
let storedQA = [];

app.get('/api/qa', (req, res) => res.json(storedQA));

app.post('/api/qa', (req, res) => {
    const user = getUser(req);
    if (!user) return res.status(401).json({ error: 'Not logged in' });
    const action = req.query.action;
    const data = req.body;
    if (action === 'ask') {
        const title = String(data.title || '').trim().slice(0, 150);
        if (!title) return res.status(400).json({ error: 'Title required' });
        storedQA.push({
            id: Date.now().toString(), title,
            body: String(data.body || '').trim().slice(0, 3000),
            tags: (data.tags || []).slice(0, 5).map(t => String(t).slice(0, 30)),
            channel: String(data.channel || 'general').slice(0, 20),
            authorId: String(user.id), authorName: user.displayName || user.name,
            answers: [], solved: false, solvedAnswerId: null,
            votes: 0, votedBy: [], createdAt: Date.now()
        });
        return res.json({ success: true });
    }
    if (action === 'answer') {
        const q = storedQA.find(q => q.id === data.questionId);
        if (!q) return res.status(404).json({ error: 'Not found' });
        q.answers.push({
            id: Date.now().toString(), text: String(data.text || '').trim().slice(0, 3000),
            authorId: String(user.id), authorName: user.displayName || user.name,
            votes: 0, votedBy: [], createdAt: Date.now()
        });
        return res.json({ success: true });
    }
    if (action === 'vote') {
        const q = storedQA.find(q => q.id === data.questionId);
        if (!q) return res.status(404).json({ error: 'Not found' });
        const userId = String(user.id);
        if (data.answerId) {
            const a = q.answers.find(a => a.id === data.answerId);
            if (a) { if (!a.votedBy) a.votedBy = []; if (a.votedBy.includes(userId)) a.votedBy = a.votedBy.filter(id => id !== userId); else a.votedBy.push(userId); a.votes = a.votedBy.length; }
        } else {
            if (!q.votedBy) q.votedBy = []; if (q.votedBy.includes(userId)) q.votedBy = q.votedBy.filter(id => id !== userId); else q.votedBy.push(userId); q.votes = q.votedBy.length;
        }
        return res.json({ success: true });
    }
    if (action === 'solve') {
        const q = storedQA.find(q => q.id === data.questionId);
        if (!q) return res.status(404).json({ error: 'Not found' });
        if (q.authorId !== String(user.id)) return res.status(403).json({ error: 'Not authorized' });
        q.solved = true; q.solvedAnswerId = data.answerId || null;
        return res.json({ success: true });
    }
    res.status(400).json({ error: 'Unknown action' });
});

app.delete('/api/qa', (req, res) => {
    const user = getUser(req);
    if (!user) return res.status(401).json({ error: 'Not logged in' });
    const q = storedQA.find(q => q.id === req.body.id);
    if (!q) return res.status(404).json({ error: 'Not found' });
    if (q.authorId !== String(user.id) && !ADMIN_IDS.includes(String(user.id))) return res.status(403).json({ error: 'Not authorized' });
    storedQA = storedQA.filter(q => q.id !== req.body.id);
    res.json({ success: true });
});

// --- Chat (Claude AI) ---
const Anthropic = require('@anthropic-ai/sdk');

const CHAT_TOOLS = [
    {
        name: 'open_page',
        description: 'Navigate the user to a page on Game - Hub. Use this when the user wants to go to a specific section or when opening a page would help them.',
        input_schema: {
            type: 'object',
            properties: {
                page: {
                    type: 'string',
                    enum: ['home', 'games', 'events', 'tools', 'ideas', 'tutorials', 'docs', 'learn', 'design', 'play', 'commissions', 'chatbot', 'challenges', 'changelog', 'api-explorer'],
                    description: 'The page to open'
                }
            },
            required: ['page']
        }
    }
];

// Stricter rate limit for chat (15 req/min per IP)
const chatRateMap = new Map();
function chatRateLimit(req) {
    const ip = req.ip;
    const now = Date.now();
    if (!chatRateMap.has(ip)) { chatRateMap.set(ip, { count: 1, start: now }); return false; }
    const entry = chatRateMap.get(ip);
    if (now - entry.start > 60000) { entry.count = 1; entry.start = now; return false; }
    entry.count++;
    return entry.count > 15;
}

app.post('/api/chat', async (req, res) => {
    if (chatRateLimit(req)) return res.status(429).json({ error: 'Too many requests. Max 15 messages per minute.' });
    const host = (req.headers.host || '').toLowerCase();
    const checkOrigin = (val) => { if (!val) return false; try { return new URL(val).host.toLowerCase() === host; } catch { return false; } };
    if (!checkOrigin(req.headers.origin) && !checkOrigin(req.headers.referer)) {
        return res.status(403).json({ error: 'Cross-origin requests not allowed' });
    }
    if (!getUser(req)) return res.status(401).json({ error: 'Sign in with Roblox to use the chat.' });
    const { apiKey, messages, system } = req.body;
    if (!apiKey || typeof apiKey !== 'string') return res.status(400).json({ error: 'API key required' });
    if (!messages || !Array.isArray(messages) || messages.length === 0) return res.status(400).json({ error: 'Messages required' });

    const trimmedMessages = messages.slice(-20).map(m => ({
        role: m.role === 'user' ? 'user' : 'assistant',
        content: String(m.content || '').slice(0, 4000)
    }));

    try {
        const client = new Anthropic({ apiKey });
        const response = await client.messages.create({
            model: 'claude-sonnet-4-6',
            max_tokens: 1024,
            system: system || 'You are a helpful assistant for a Roblox game development community website.',
            messages: trimmedMessages,
            tools: CHAT_TOOLS
        });

        let reply = '';
        let action = null;
        for (const block of response.content) {
            if (block.type === 'text') reply += block.text;
            else if (block.type === 'tool_use' && block.name === 'open_page') {
                action = { type: 'open_page', page: block.input.page };
                if (response.stop_reason === 'tool_use' && !reply) {
                    const followUp = [...trimmedMessages,
                        { role: 'assistant', content: response.content },
                        { role: 'user', content: [{ type: 'tool_result', tool_use_id: block.id, content: 'Navigation pending user confirmation. Now also provide a helpful text response — if the user asked about coding, write Luau code. If they asked to navigate, briefly confirm the page will open.' }] }
                    ];
                    const followResponse = await client.messages.create({
                        model: 'claude-sonnet-4-6',
                        max_tokens: 2048,
                        system: system || 'You are a helpful coding assistant.',
                        messages: followUp
                    });
                    for (const fb of followResponse.content) {
                        if (fb.type === 'text') reply += fb.text;
                    }
                }
            }
        }
        res.json({ reply, action });
    } catch (err) {
        const status = err?.status || 500;
        let safeMsg = 'Something went wrong. Please try again.';
        if (status === 401) safeMsg = 'Invalid API key. Check your key and try again.';
        else if (status === 429) safeMsg = 'Claude API rate limit reached. Wait a moment and try again.';
        else if (status === 400) safeMsg = 'Bad request. Check your input.';
        res.status(status).json({ error: safeMsg });
    }
});

// --- Commissions ---
let storedCommissions = [];

app.get('/api/commissions', (req, res) => res.json(storedCommissions));

app.post('/api/commissions', (req, res) => {
    const user = getUser(req);
    if (!user) return res.status(401).json({ error: 'Not logged in' });
    const action = req.query.action;
    const data = req.body;
    const userId = String(user.id);

    if (action === 'submit') {
        const title = String(data.title || '').trim().slice(0, 100);
        const description = String(data.description || '').trim().slice(0, 1000);
        if (!title) return res.status(400).json({ error: 'Title required' });
        if (!description) return res.status(400).json({ error: 'Description required' });
        if (storedCommissions.filter(c => c.authorId === userId).length >= 20) return res.status(400).json({ error: 'Max 20 commissions' });
        const validCategories = ['building', 'scripting', 'ui-design', 'modeling', 'animation', 'vfx', 'other'];
        const category = validCategories.includes(data.category) ? data.category : 'other';
        const budget = Math.max(0, Math.min(10000000, parseInt(data.budget) || 0));
        const validPayTypes = ['fixed', 'negotiable', 'percentage'];
        const payType = validPayTypes.includes(data.payType) ? data.payType : 'fixed';
        storedCommissions.push({
            id: Date.now().toString(), title, description, category, budget, payType,
            authorId: userId, authorName: user.displayName || user.name,
            applicants: [], status: 'open', createdAt: Date.now()
        });
        return res.json({ success: true });
    }
    if (action === 'apply') {
        const comm = storedCommissions.find(c => c.id === data.id);
        if (!comm) return res.status(404).json({ error: 'Not found' });
        if (comm.authorId === userId) return res.status(400).json({ error: 'Cannot apply to your own commission' });
        if (comm.status !== 'open') return res.status(400).json({ error: 'Commission is not open' });
        if (comm.applicants.some(a => a.userId === userId)) return res.status(400).json({ error: 'Already applied' });
        comm.applicants.push({
            userId, userName: user.displayName || user.name,
            message: String(data.message || '').trim().slice(0, 200),
            appliedAt: Date.now()
        });
        // Notify commission owner
        if (!storedNotifications[comm.authorId]) storedNotifications[comm.authorId] = [];
        storedNotifications[comm.authorId].push({
            id: Date.now().toString() + '_comm',
            type: 'commission',
            message: `${user.displayName || user.name} applied to your commission "${comm.title}"`,
            link: '/commissions.html',
            read: false,
            createdAt: Date.now()
        });
        return res.json({ success: true });
    }
    if (action === 'status') {
        const comm = storedCommissions.find(c => c.id === data.id);
        if (!comm) return res.status(404).json({ error: 'Not found' });
        const isAdm = ADMIN_IDS.includes(userId);
        if (comm.authorId !== userId && !isAdm) return res.status(403).json({ error: 'Not authorized' });
        const validStatuses = ['open', 'in-progress', 'completed', 'closed'];
        comm.status = validStatuses.includes(data.status) ? data.status : 'open';
        return res.json({ success: true });
    }
    res.status(400).json({ error: 'Unknown action' });
});

app.delete('/api/commissions', (req, res) => {
    const user = getUser(req);
    if (!user) return res.status(401).json({ error: 'Not logged in' });
    const userId = String(user.id);
    const isAdm = ADMIN_IDS.includes(userId);
    const comm = storedCommissions.find(c => c.id === req.body.id);
    if (!comm) return res.status(404).json({ error: 'Not found' });
    if (comm.authorId !== userId && !isAdm) return res.status(403).json({ error: 'Not authorized' });
    storedCommissions = storedCommissions.filter(c => c.id !== req.body.id);
    res.json({ success: true });
});

app.listen(PORT, () => {
    console.log(`Game - Hub server running at http://localhost:${PORT}`);
});
