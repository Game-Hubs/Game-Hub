const { getUserFromCookies, rateLimit, ADMIN_IDS, isAdmin, parseBody: parseBodySafe } = require('./_helpers');
const { createClient } = require('redis');

function safeServerUrl(u) {
    if (!u || typeof u !== 'string') return '';
    const t = u.trim();
    if (/^https?:\/\//i.test(t)) return t.slice(0, 500);
    return '';
}

const ALLOWED_ANALYTICS_EVENTS = new Set(['pageView', 'toolUse', 'gamePlay']);
const MAX_DISTINCT_KEYS = 500; // cap dimensions to prevent unbounded growth

let redisClient = null;
async function getRedis() {
    if (redisClient && redisClient.isOpen) return redisClient;
    const url = process.env.STORAGE_URL || process.env.KV_URL || process.env.REDIS_URL;
    if (!url) return null;
    redisClient = createClient({ url });
    await redisClient.connect();
    return redisClient;
}

async function getJSON(key) {
    const redis = await getRedis();
    if (!redis) return null;
    const data = await redis.get(key);
    return data ? JSON.parse(data) : null;
}
async function setJSON(key, val) {
    const redis = await getRedis();
    if (redis) await redis.set(key, JSON.stringify(val));
}

function respond(res, status, data) {
    res.statusCode = status;
    res.setHeader('Content-Type', 'application/json');
    res.end(JSON.stringify(data));
}

async function parseBody(req) {
    return parseBodySafe(req, 102400);
}

function getRoute(req) {
    const matched = req.headers['x-matched-path'] || '';
    const url = new URL(req.url, `http://${req.headers.host}`);
    const route = url.searchParams.get('route');
    if (route) return route;
    if (matched.includes('/api/notification')) return 'notifications';
    if (matched.includes('/api/analytic')) return 'analytics';
    if (matched.includes('/api/gotw')) return 'gotw';
    if (matched.includes('/api/game-jam')) return 'gamejams';
    if (matched.includes('/api/youtube')) return 'youtube';
    if (matched.includes('/api/admin-check')) return 'admin-check';
    if (matched.includes('/api/discord-status')) return 'discord-status';
    if (matched.includes('/api/packs') || matched.includes('/dl/')) return 'packs';
    const path = url.pathname;
    if (path.includes('/api/notification')) return 'notifications';
    if (path.includes('/api/analytic')) return 'analytics';
    if (path.includes('/api/gotw')) return 'gotw';
    if (path.includes('/api/game-jam')) return 'gamejams';
    if (path.includes('/api/youtube')) return 'youtube';
    if (path.includes('/api/admin-check')) return 'admin-check';
    if (path.includes('/api/discord-status')) return 'discord-status';
    if (path.includes('/api/packs') || path.includes('/dl/')) return 'packs';
    return null;
}

module.exports = async function handler(req, res) {
    if (rateLimit(req, res)) return;

    const url = new URL(req.url, `http://${req.headers.host}`);
    const route = getRoute(req);

    if (route === 'notifications') return handleNotifications(req, res, url);
    if (route === 'analytics') return handleAnalytics(req, res, url);
    if (route === 'gotw') return handleGOTW(req, res, url);
    if (route === 'gamejams') return handleGameJams(req, res, url);
    if (route === 'youtube') return handleYouTube(req, res);
    if (route === 'admin-check') return handleAdminCheck(req, res);
    if (route === 'discord-status') return handleDiscordStatus(req, res);
    if (route === 'packs') return require('./_packs')(req, res);

    respond(res, 400, { error: 'Unknown route' });
};

// === Discord live status ===
// Proxies Discord's invite endpoint with counts, caches 60s.
const DISCORD_INVITE_CODE = process.env.DISCORD_INVITE_CODE || 'bZbV6fHG8C';
const DISCORD_INVITE_URL = `https://discord.gg/${DISCORD_INVITE_CODE}`;
const DISCORD_CACHE_MS = 60 * 1000;
let discordCache = null;

async function handleDiscordStatus(req, res) {
    if (req.method !== 'GET') return respond(res, 405, { error: 'Method not allowed' });
    const now = Date.now();
    if (discordCache && (now - discordCache.at) < DISCORD_CACHE_MS) {
        return respond(res, 200, { ...discordCache.data, invite: DISCORD_INVITE_URL });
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
        respond(res, 200, { ...out, invite: DISCORD_INVITE_URL });
    } catch (e) {
        if (discordCache) return respond(res, 200, { ...discordCache.data, invite: DISCORD_INVITE_URL, stale: true });
        respond(res, 502, { error: 'Discord unavailable', invite: DISCORD_INVITE_URL });
    }
}

// === Admin check ===
function handleAdminCheck(req, res) {
    if (isAdmin(req)) return respond(res, 200, { admin: true });
    respond(res, 403, { admin: false });
}

// === YouTube channel feed ===
// Fetches @gamehubsofficial's most recent uploads via YouTube's per-channel RSS,
// parses it, caches for 1 hour. No API key required.
const YT_CHANNEL_ID = 'UCFYuc-1Y--khjOofJEPAaxg';
const YT_CACHE_KEY = 'gamehub_youtube_uploads';
const YT_CACHE_TTL_MS = 60 * 60 * 1000; // 1 hour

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

async function handleYouTube(req, res) {
    if (req.method !== 'GET') return respond(res, 405, { error: 'Method not allowed' });

    const cached = await getJSON(YT_CACHE_KEY);
    if (cached && cached.fetchedAt && (Date.now() - cached.fetchedAt) < YT_CACHE_TTL_MS) {
        return respond(res, 200, { videos: cached.videos, cached: true });
    }

    try {
        const r = await fetch(`https://www.youtube.com/feeds/videos.xml?channel_id=${YT_CHANNEL_ID}`);
        if (!r.ok) {
            // Serve stale cache if present rather than erroring
            if (cached) return respond(res, 200, { videos: cached.videos, cached: true, stale: true });
            return respond(res, 502, { error: 'YouTube feed unavailable' });
        }
        const xml = await r.text();
        const videos = parseYouTubeRSS(xml);
        await setJSON(YT_CACHE_KEY, { videos, fetchedAt: Date.now() });
        return respond(res, 200, { videos, cached: false });
    } catch (err) {
        console.error('YouTube feed error:', err);
        if (cached) return respond(res, 200, { videos: cached.videos, cached: true, stale: true });
        return respond(res, 500, { error: 'YouTube fetch failed' });
    }
}

// === Notifications ===
async function handleNotifications(req, res, url) {
    const user = getUserFromCookies(req);
    if (!user) return respond(res, 401, { error: 'Not logged in' });
    const userId = String(user.id);

    if (req.method === 'GET') {
        const notifs = await getJSON('gamehub_notif_' + userId) || [];
        return respond(res, 200, notifs.slice(-50).reverse());
    }

    if (req.method === 'POST') {
        const action = url.searchParams.get('action');
        const data = await parseBody(req);
        const notifs = await getJSON('gamehub_notif_' + userId) || [];
        if (action === 'read') {
            const notif = notifs.find(n => n.id === data.id);
            if (notif) notif.read = true;
        } else if (action === 'readAll') {
            notifs.forEach(n => n.read = true);
        }
        await setJSON('gamehub_notif_' + userId, notifs);
        return respond(res, 200, { success: true });
    }

    respond(res, 405, { error: 'Method not allowed' });
}

// === Analytics ===
async function handleAnalytics(req, res, url) {
    if (req.method === 'GET') {
        const user = getUserFromCookies(req);
        if (!user || !ADMIN_IDS.includes(String(user.id))) return respond(res, 403, { error: 'Not authorized' });
        const analytics = await getJSON('gamehub_analytics') || { pageViews: {}, toolUsage: {}, gamePlays: {}, totalEvents: 0 };
        return respond(res, 200, analytics);
    }

    if (req.method === 'POST') {
        const data = await parseBody(req);
        if (!data.event || !ALLOWED_ANALYTICS_EVENTS.has(data.event)) {
            return respond(res, 400, { error: 'Invalid event' });
        }
        const analytics = await getJSON('gamehub_analytics') || { pageViews: {}, toolUsage: {}, gamePlays: {}, totalEvents: 0 };
        analytics.totalEvents = (analytics.totalEvents || 0) + 1;
        const dimKey = (raw) => String(raw || 'unknown').slice(0, 80).replace(/[^\w\-./?#=:]/g, '');
        if (data.event === 'pageView') {
            const page = dimKey(data.data?.page);
            if (Object.keys(analytics.pageViews).length < MAX_DISTINCT_KEYS || analytics.pageViews[page] !== undefined) {
                analytics.pageViews[page] = (analytics.pageViews[page] || 0) + 1;
            }
        } else if (data.event === 'toolUse') {
            const tool = dimKey(data.data?.tool);
            if (Object.keys(analytics.toolUsage).length < MAX_DISTINCT_KEYS || analytics.toolUsage[tool] !== undefined) {
                analytics.toolUsage[tool] = (analytics.toolUsage[tool] || 0) + 1;
            }
        } else if (data.event === 'gamePlay') {
            const game = dimKey(data.data?.game);
            if (Object.keys(analytics.gamePlays).length < MAX_DISTINCT_KEYS || analytics.gamePlays[game] !== undefined) {
                analytics.gamePlays[game] = (analytics.gamePlays[game] || 0) + 1;
            }
        }
        await setJSON('gamehub_analytics', analytics);
        return respond(res, 200, { success: true });
    }

    respond(res, 405, { error: 'Method not allowed' });
}

// === Game of the Week ===
async function handleGOTW(req, res, url) {
    if (req.method === 'GET') {
        const gotw = await getJSON('gamehub_gotw');
        return respond(res, 200, gotw || { active: false });
    }

    if (req.method === 'POST') {
        const user = getUserFromCookies(req);
        if (!user || !ADMIN_IDS.includes(String(user.id))) return respond(res, 403, { error: 'Not authorized' });
        const data = await parseBody(req);
        const gotw = {
            active: true,
            title: String(data.title || '').slice(0, 100),
            description: String(data.description || '').slice(0, 500),
            link: safeServerUrl(data.link).slice(0, 200),
            image: safeServerUrl(data.image).slice(0, 200),
            setBy: user.displayName || user.name,
            setAt: Date.now()
        };
        await setJSON('gamehub_gotw', gotw);
        return respond(res, 200, { success: true, gotw });
    }

    respond(res, 405, { error: 'Method not allowed' });
}

// === Game Jams ===
async function handleGameJams(req, res, url) {
    if (req.method === 'GET') {
        const jams = await getJSON('gamehub_jams') || [];
        return respond(res, 200, jams);
    }
    const user = getUserFromCookies(req);
    if (!user) return respond(res, 401, { error: 'Not logged in' });
    const data = await parseBody(req);
    const action = url.searchParams.get('action');
    if (req.method === 'POST') {
        const jams = await getJSON('gamehub_jams') || [];
        if (action === 'create') {
            if (!ADMIN_IDS.includes(String(user.id))) return respond(res, 403, { error: 'Not authorized' });
            jams.push({
                id: Date.now().toString(), title: String(data.title || '').slice(0, 100),
                description: String(data.description || '').slice(0, 1000), theme: String(data.theme || '').slice(0, 50),
                startDate: data.startDate, endDate: data.endDate, submissions: [], createdAt: Date.now()
            });
            await setJSON('gamehub_jams', jams);
            return respond(res, 200, { success: true });
        }
        if (action === 'submit') {
            const jam = jams.find(j => j.id === data.jamId);
            if (!jam) return respond(res, 404, { error: 'Jam not found' });
            const uid = String(user.id);
            if (jam.submissions.find(s => s.userId === uid)) return respond(res, 400, { error: 'Already submitted' });
            const submitLink = safeServerUrl(data.link);
            if (!submitLink) return respond(res, 400, { error: 'A valid http(s) link is required' });
            jam.submissions.push({
                id: Date.now().toString(), userId: uid, userName: user.displayName || user.name,
                title: String(data.title || '').slice(0, 100), link: submitLink.slice(0, 200),
                description: String(data.description || '').slice(0, 500), votes: 0, votedBy: [], createdAt: Date.now()
            });
            await setJSON('gamehub_jams', jams);
            return respond(res, 200, { success: true });
        }
        if (action === 'vote') {
            const jam = jams.find(j => j.id === data.jamId);
            if (!jam) return respond(res, 404, { error: 'Jam not found' });
            const sub = jam.submissions.find(s => s.id === data.submissionId);
            if (!sub) return respond(res, 404, { error: 'Submission not found' });
            const uid = String(user.id);
            if (!sub.votedBy) sub.votedBy = [];
            if (sub.votedBy.includes(uid)) sub.votedBy = sub.votedBy.filter(id => id !== uid);
            else sub.votedBy.push(uid);
            sub.votes = sub.votedBy.length;
            await setJSON('gamehub_jams', jams);
            return respond(res, 200, { success: true, votes: sub.votes });
        }
        return respond(res, 400, { error: 'Unknown action' });
    }
    respond(res, 405, { error: 'Method not allowed' });
}

