// Supporter Constellation — orb claim/list endpoints.
//
// One universal orb appearance for everyone. Patreon tier controls the monthly
// quota (bronze=1, silver=3, gold=5 orbs per rolling 30 days). YouTube
// subscribers get one separate lifetime orb that doesn't count against quota.
//
// GET ?action=list                                 → public; orbs for the 3D scene
// GET ?action=status                               → caller's quota + youtube state
// POST ?action=claim   body:{name?,description?,x?,y?,z?,source?}
//                                                   source='youtube' uses the one-time slot
// POST ?action=claimYoutube                        → user self-attests YT subscription
// POST ?action=grant   body:{userId,tier?}         → admin: add Patreon supporter
// POST ?action=revoke  body:{userId}               → admin: remove supporter
// POST ?action=grantYoutube  body:{userId}         → admin: grant YT one-time orb
// POST ?action=revokeYoutube body:{userId}         → admin: revoke YT one-time orb
// POST ?action=supporters                          → admin: list supporters + YT grants
const { getUserFromCookies, rateLimit, ADMIN_IDS, parseBody } = require('./_helpers');
const { createClient } = require('redis');

const ORBS_KEY = 'gamehub_orbs';
const SUPPORTERS_KEY = 'gamehub_patreon_supporters';
const YT_KEY = 'gamehub_youtube_subs';
const QUOTA_WINDOW_MS = 30 * 24 * 60 * 60 * 1000; // 30 days rolling window
const MAX_ORBS = 5000;
const MAX_NAME_LEN = 32;
const MAX_DESC_LEN = 200;
const ORB_COLOR = '#ffd700';
const ORB_SIZE = 1.3;
const TIER_QUOTAS = { bronze: 1, silver: 3, gold: 5 };
const VALID_TIERS = new Set(['bronze', 'silver', 'gold']);

let redisClient = null;
async function getRedis() {
    if (redisClient && redisClient.isOpen) return redisClient;
    const url = process.env.STORAGE_URL || process.env.KV_URL || process.env.REDIS_URL;
    if (!url) return null;
    redisClient = createClient({ url });
    await redisClient.connect();
    return redisClient;
}
async function getJSON(key, fallback) {
    const r = await getRedis();
    if (!r) return fallback;
    const data = await r.get(key);
    return data ? JSON.parse(data) : fallback;
}
async function setJSON(key, val) {
    const r = await getRedis();
    if (r) await r.set(key, JSON.stringify(val));
}

function respond(res, status, data) {
    res.statusCode = status;
    res.setHeader('Content-Type', 'application/json');
    res.end(JSON.stringify(data));
}

function randomSpherePos(radius) {
    const u = Math.random(), v = Math.random();
    const theta = 2 * Math.PI * u;
    const phi = Math.acos(2 * v - 1);
    return {
        x: radius * Math.sin(phi) * Math.cos(theta),
        y: radius * Math.sin(phi) * Math.sin(theta),
        z: radius * Math.cos(phi)
    };
}

function tierOf(supporter, isAdmin) {
    if (supporter && VALID_TIERS.has(supporter.tier)) return supporter.tier;
    if (isAdmin) return 'gold';
    return null;
}

function quotaFor(tier) {
    return TIER_QUOTAS[tier] || 0;
}

// Returns the user's monthly-quota state given their orbs + tier
function computeQuotaState(orbs, userId, tier) {
    const now = Date.now();
    const quota = quotaFor(tier);
    const mine = orbs.filter(o => o.userId === String(userId) && !o.youtube);
    const inWindow = mine.filter(o => (now - (o.addedAt || 0)) < QUOTA_WINDOW_MS);
    const used = inWindow.length;
    let nextSlotAt = null;
    if (used >= quota && inWindow.length) {
        const oldest = Math.min(...inWindow.map(o => o.addedAt || 0));
        nextSlotAt = oldest + QUOTA_WINDOW_MS;
    }
    return {
        quota,
        usedThisCycle: used,
        remainingThisCycle: Math.max(0, quota - used),
        nextSlotAt,
        totalOrbs: mine.length
    };
}

module.exports = async function handler(req, res) {
    if (rateLimit(req, res)) return;
    const url = new URL(req.url, `http://${req.headers.host}`);
    const action = url.searchParams.get('action') || 'list';

    if (req.method === 'GET') {
        if (action === 'list') {
            const orbs = await getJSON(ORBS_KEY, []);
            return respond(res, 200, { orbs: orbs.map(o => ({
                name: o.name || null,
                description: o.description || null,
                source: o.youtube ? 'youtube' : 'patreon',
                x: o.x, y: o.y, z: o.z,
                addedAt: o.addedAt
            })) });
        }
        if (action === 'status') {
            const user = getUserFromCookies(req);
            if (!user) return respond(res, 200, { signedIn: false, isSupporter: false });
            const supporters = await getJSON(SUPPORTERS_KEY, {});
            const ytSubs = await getJSON(YT_KEY, {});
            const uid = String(user.id);
            const isAdmin = ADMIN_IDS.includes(uid);
            const supporter = supporters[uid] || null;
            const tier = tierOf(supporter, isAdmin);
            const isSupporter = !!tier;
            const orbs = await getJSON(ORBS_KEY, []);
            const q = computeQuotaState(orbs, uid, tier);
            const ytGrant = ytSubs[uid] || null;
            const youtubeOrbAvailable = !!(ytGrant && !ytGrant.claimedAt);
            const canClaim = isSupporter && q.remainingThisCycle > 0;
            return respond(res, 200, {
                signedIn: true,
                isSupporter,
                tier,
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
        return respond(res, 400, { error: 'Unknown GET action' });
    }

    if (req.method !== 'POST') return respond(res, 405, { error: 'Method not allowed' });

    let data;
    try { data = await parseBody(req, 5120); }
    catch (e) { return respond(res, e.message === 'Payload too large' ? 413 : 400, { error: e.message }); }

    // === USER: self-attest YouTube subscription (honor system) ===
    if (action === 'claimYoutube') {
        const user = getUserFromCookies(req);
        if (!user) return respond(res, 401, { error: 'Sign in first' });
        const ytSubs = await getJSON(YT_KEY, {});
        const uid = String(user.id);
        if (ytSubs[uid]) return respond(res, 400, { error: 'Already claimed' });
        ytSubs[uid] = { grantedAt: Date.now(), via: 'self', claimedAt: null };
        await setJSON(YT_KEY, ytSubs);
        return respond(res, 200, { success: true, youtubeOrbAvailable: true });
    }

    // === USER: claim an orb (monthly slot OR youtube slot) ===
    if (action === 'claim') {
        const user = getUserFromCookies(req);
        if (!user) return respond(res, 401, { error: 'Sign in first' });

        const supporters = await getJSON(SUPPORTERS_KEY, {});
        const ytSubs = await getJSON(YT_KEY, {});
        const uid = String(user.id);
        const isAdmin = ADMIN_IDS.includes(uid);
        const supporter = supporters[uid] || null;
        const tier = tierOf(supporter, isAdmin);
        const useYoutube = data.source === 'youtube';

        const orbs = await getJSON(ORBS_KEY, []);
        if (orbs.length >= MAX_ORBS) return respond(res, 400, { error: 'Constellation full' });

        if (useYoutube) {
            const grant = ytSubs[uid];
            if (!grant) return respond(res, 403, { error: 'No YouTube orb granted' });
            if (grant.claimedAt) return respond(res, 400, { error: 'YouTube orb already claimed' });
        } else {
            if (!tier) return respond(res, 403, { error: 'Not a supporter' });
            const q = computeQuotaState(orbs, uid, tier);
            if (q.remainingThisCycle <= 0) {
                return respond(res, 429, { error: 'Monthly quota reached', nextSlotAt: q.nextSlotAt });
            }
        }

        const name = String(data.name || '').trim().slice(0, MAX_NAME_LEN);
        const description = String(data.description || '').trim().slice(0, MAX_DESC_LEN);

        let pos;
        const cx = Number(data.x), cy = Number(data.y), cz = Number(data.z);
        if (Number.isFinite(cx) && Number.isFinite(cy) && Number.isFinite(cz)) {
            const r = Math.sqrt(cx * cx + cy * cy + cz * cz);
            if (r < 30 || r > 200) return respond(res, 400, { error: 'Position out of bounds (radius must be 30-200)' });
            pos = { x: cx, y: cy, z: cz };
        } else {
            pos = randomSpherePos(70 + Math.random() * 25);
        }

        const orb = {
            userId: uid,
            name: name || null,
            description: description || null,
            youtube: !!useYoutube,
            x: pos.x, y: pos.y, z: pos.z,
            addedAt: Date.now()
        };
        orbs.push(orb);
        await setJSON(ORBS_KEY, orbs);

        if (useYoutube) {
            ytSubs[uid].claimedAt = orb.addedAt;
            await setJSON(YT_KEY, ytSubs);
        }

        return respond(res, 200, {
            success: true,
            orb: {
                name: orb.name, description: orb.description,
                source: orb.youtube ? 'youtube' : 'patreon',
                x: orb.x, y: orb.y, z: orb.z, addedAt: orb.addedAt
            }
        });
    }

    // === ADMIN actions ===
    const user = getUserFromCookies(req);
    if (!user || !ADMIN_IDS.includes(String(user.id))) return respond(res, 403, { error: 'Admin only' });

    if (action === 'grant') {
        const userId = String(data.userId || '').trim();
        if (!/^\d+$/.test(userId)) return respond(res, 400, { error: 'Invalid userId' });
        const tier = VALID_TIERS.has(data.tier) ? data.tier : 'bronze';
        const supporters = await getJSON(SUPPORTERS_KEY, {});
        supporters[userId] = { tier, grantedAt: Date.now() };
        await setJSON(SUPPORTERS_KEY, supporters);
        return respond(res, 200, { success: true });
    }
    if (action === 'revoke') {
        const userId = String(data.userId || '').trim();
        const supporters = await getJSON(SUPPORTERS_KEY, {});
        delete supporters[userId];
        await setJSON(SUPPORTERS_KEY, supporters);
        return respond(res, 200, { success: true });
    }
    if (action === 'grantYoutube') {
        const userId = String(data.userId || '').trim();
        if (!/^\d+$/.test(userId)) return respond(res, 400, { error: 'Invalid userId' });
        const ytSubs = await getJSON(YT_KEY, {});
        if (!ytSubs[userId]) {
            ytSubs[userId] = { grantedAt: Date.now(), via: 'admin', claimedAt: null };
        }
        await setJSON(YT_KEY, ytSubs);
        return respond(res, 200, { success: true });
    }
    if (action === 'revokeYoutube') {
        const userId = String(data.userId || '').trim();
        const ytSubs = await getJSON(YT_KEY, {});
        delete ytSubs[userId];
        await setJSON(YT_KEY, ytSubs);
        return respond(res, 200, { success: true });
    }
    if (action === 'supporters') {
        const supporters = await getJSON(SUPPORTERS_KEY, {});
        const ytSubs = await getJSON(YT_KEY, {});
        const list = Object.entries(supporters).map(([userId, info]) => ({
            userId, tier: info.tier, grantedAt: info.grantedAt
        }));
        const youtube = Object.entries(ytSubs).map(([userId, info]) => ({
            userId, grantedAt: info.grantedAt, claimedAt: info.claimedAt, via: info.via || 'admin'
        }));
        return respond(res, 200, { supporters: list, youtube });
    }

    return respond(res, 400, { error: 'Unknown action' });
};
