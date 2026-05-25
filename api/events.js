const { getUserFromCookies, rateLimit, ADMIN_IDS, parseBody } = require('./_helpers');
const { createClient } = require('redis');
const EVENTS_KEY = 'gamehub_events';

let redisClient = null;

async function getRedis() {
    if (redisClient && redisClient.isOpen) return redisClient;
    const url = process.env.STORAGE_URL || process.env.KV_URL || process.env.REDIS_URL;
    if (!url) return null;
    redisClient = createClient({ url });
    await redisClient.connect();
    return redisClient;
}

async function getEvents() {
    const redis = await getRedis();
    if (!redis) return [];
    const data = await redis.get(EVENTS_KEY);
    return data ? JSON.parse(data) : [];
}

async function setEvents(events) {
    const redis = await getRedis();
    if (!redis) return;
    await redis.set(EVENTS_KEY, JSON.stringify(events));
}

module.exports = async function handler(req, res) {
    if (rateLimit(req, res)) return;
    // GET — anyone can read events
    if (req.method === 'GET') {
        const events = await getEvents();
        res.setHeader('Content-Type', 'application/json');
        return res.end(JSON.stringify(events));
    }

    // POST/DELETE — admin only
    const user = getUserFromCookies(req);
    if (!user || !ADMIN_IDS.includes(String(user.id))) {
        res.statusCode = 403;
        res.setHeader('Content-Type', 'application/json');
        return res.end(JSON.stringify({ error: 'Not authorized' }));
    }

    let data;
    try { data = await parseBody(req, 102400); }
    catch (e) {
        res.statusCode = e.message === 'Payload too large' ? 413 : 400;
        res.setHeader('Content-Type', 'application/json');
        return res.end(JSON.stringify({ error: e.message }));
    }

    let events = await getEvents();

    if (req.method === 'POST') {
        // Allowlist fields to prevent admin spread overwriting internal/unintended fields
        const cleaned = {
            title: String(data.title || '').slice(0, 200),
            date: String(data.date || '').slice(0, 50),
            game: String(data.game || '').slice(0, 50),
            description: String(data.description || '').slice(0, 1000)
        };
        if (data.id) {
            events = events.map(e => e.id === data.id ? { ...e, ...cleaned } : e);
        } else {
            cleaned.id = Date.now().toString();
            events.push(cleaned);
        }
        await setEvents(events);
        res.setHeader('Content-Type', 'application/json');
        return res.end(JSON.stringify({ success: true, events }));
    }

    if (req.method === 'DELETE') {
        events = events.filter(e => e.id !== data.id);
        await setEvents(events);
        res.setHeader('Content-Type', 'application/json');
        return res.end(JSON.stringify({ success: true, events }));
    }

    res.statusCode = 405;
    res.end('Method not allowed');
};
