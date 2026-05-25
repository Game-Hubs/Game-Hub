// Voice Changer Pro access control.
// GET                                  → returns { access, reason } for the caller
// POST ?action=grant   body:{userId}   → admin-only: add userId to allowlist
// POST ?action=revoke  body:{userId}   → admin-only: remove userId from allowlist
// POST ?action=list                    → admin-only: returns allowlist array
// POST ?action=webhook-grant body:{userId} headers:{x-roblox-secret} → Roblox-game-only: auto-grant on donate
const { getUserFromCookies, rateLimit, ADMIN_IDS, parseBody } = require('./_helpers');
const { createClient } = require('redis');
const crypto = require('crypto');

const ALLOWLIST_KEY = 'gamehub_voice_pro_allowed';
const ROBLOX_GRANT_SECRET = process.env.ROBLOX_GRANT_SECRET || '';

function safeEqual(a, b) {
    if (typeof a !== 'string' || typeof b !== 'string') return false;
    const ab = Buffer.from(a);
    const bb = Buffer.from(b);
    if (ab.length !== bb.length) return false;
    return crypto.timingSafeEqual(ab, bb);
}

let redisClient = null;
async function getRedis() {
    if (redisClient && redisClient.isOpen) return redisClient;
    const url = process.env.STORAGE_URL || process.env.KV_URL || process.env.REDIS_URL;
    if (!url) return null;
    redisClient = createClient({ url });
    await redisClient.connect();
    return redisClient;
}

async function getAllowed() {
    const r = await getRedis();
    if (!r) return new Set();
    const data = await r.get(ALLOWLIST_KEY);
    return new Set(data ? JSON.parse(data) : []);
}
async function setAllowed(set) {
    const r = await getRedis();
    if (!r) return;
    await r.set(ALLOWLIST_KEY, JSON.stringify([...set]));
}

function respond(res, status, data) {
    res.statusCode = status;
    res.setHeader('Content-Type', 'application/json');
    res.end(JSON.stringify(data));
}

module.exports = async function handler(req, res) {
    if (rateLimit(req, res)) return;
    const url = new URL(req.url, `http://${req.headers.host}`);
    const action = url.searchParams.get('action');

    // GET — check the caller's access
    if (req.method === 'GET') {
        const user = getUserFromCookies(req);
        if (!user) return respond(res, 200, { access: 'free', reason: 'not_signed_in' });
        if (ADMIN_IDS.includes(String(user.id))) {
            return respond(res, 200, { access: 'pro', reason: 'admin' });
        }
        const allowed = await getAllowed();
        if (allowed.has(String(user.id))) {
            return respond(res, 200, { access: 'pro', reason: 'allowed' });
        }
        return respond(res, 200, { access: 'free', reason: 'no_grant' });
    }

    if (req.method !== 'POST') return respond(res, 405, { error: 'Method not allowed' });

    let data;
    try { data = await parseBody(req, 10240); }
    catch (e) { return respond(res, e.message === 'Payload too large' ? 413 : 400, { error: e.message }); }

    // Webhook from in-Roblox donation handler — auto-grants pro on donate
    if (action === 'webhook-grant') {
        if (!ROBLOX_GRANT_SECRET) return respond(res, 503, { error: 'Webhook not configured' });
        const provided = req.headers['x-roblox-secret'];
        if (!safeEqual(provided, ROBLOX_GRANT_SECRET)) {
            return respond(res, 403, { error: 'Bad secret' });
        }
        const userId = String(data.userId || '').trim();
        if (!/^\d+$/.test(userId)) return respond(res, 400, { error: 'Invalid userId' });
        const allowed = await getAllowed();
        allowed.add(userId);
        await setAllowed(allowed);
        return respond(res, 200, { success: true });
    }

    // Other actions require admin
    const user = getUserFromCookies(req);
    if (!user || !ADMIN_IDS.includes(String(user.id))) {
        return respond(res, 403, { error: 'Admin only' });
    }

    if (action === 'list') {
        const allowed = await getAllowed();
        return respond(res, 200, { allowed: [...allowed] });
    }
    if (action === 'grant') {
        const userId = String(data.userId || '').trim();
        if (!/^\d+$/.test(userId)) return respond(res, 400, { error: 'Invalid userId (digits only)' });
        const allowed = await getAllowed();
        allowed.add(userId);
        await setAllowed(allowed);
        return respond(res, 200, { success: true, allowed: [...allowed] });
    }
    if (action === 'revoke') {
        const userId = String(data.userId || '').trim();
        const allowed = await getAllowed();
        allowed.delete(userId);
        await setAllowed(allowed);
        return respond(res, 200, { success: true, allowed: [...allowed] });
    }

    return respond(res, 400, { error: 'Unknown action' });
};
