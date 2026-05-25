const { getUserFromCookies, rateLimit, ADMIN_IDS, parseBody } = require('./_helpers');
const DOC_BODY_MAX = 512 * 1024; // 512KB — rich-text docs can be large
const { createClient } = require('redis');
const DOCS_KEY = 'gamehub_documents';

let redisClient = null;

async function getRedis() {
    if (redisClient && redisClient.isOpen) return redisClient;
    const url = process.env.STORAGE_URL || process.env.KV_URL || process.env.REDIS_URL;
    if (!url) return null;
    redisClient = createClient({ url });
    await redisClient.connect();
    return redisClient;
}

async function getDocs() {
    const redis = await getRedis();
    if (!redis) return [];
    const data = await redis.get(DOCS_KEY);
    return data ? JSON.parse(data) : [];
}

async function setDocs(docs) {
    const redis = await getRedis();
    if (!redis) return;
    await redis.set(DOCS_KEY, JSON.stringify(docs));
}

module.exports = async function handler(req, res) {
    if (rateLimit(req, res)) return;

    // GET — anyone can read docs
    if (req.method === 'GET') {
        const docs = await getDocs();
        res.setHeader('Content-Type', 'application/json');
        return res.end(JSON.stringify(docs));
    }

    // POST/DELETE — admin only
    const user = getUserFromCookies(req);
    if (!user || !ADMIN_IDS.includes(String(user.id))) {
        res.statusCode = 403;
        res.setHeader('Content-Type', 'application/json');
        return res.end(JSON.stringify({ error: 'Not authorized' }));
    }

    let data;
    try { data = await parseBody(req, DOC_BODY_MAX); }
    catch (e) {
        res.statusCode = e.message === 'Payload too large' ? 413 : 400;
        res.setHeader('Content-Type', 'application/json');
        return res.end(JSON.stringify({ error: e.message }));
    }

    let docs = await getDocs();

    if (req.method === 'POST') {
        const now = Date.now();
        const title = String(data.title || '').slice(0, 200);
        const content = String(data.content || '').slice(0, DOC_BODY_MAX);
        if (data.id) {
            docs = docs.map(d => d.id === data.id ? { ...d, title, content, updatedAt: now } : d);
        } else {
            docs.push({
                id: Date.now().toString(),
                title,
                content,
                createdAt: now,
                updatedAt: now
            });
        }
        await setDocs(docs);
        res.setHeader('Content-Type', 'application/json');
        return res.end(JSON.stringify({ success: true, docs }));
    }

    if (req.method === 'DELETE') {
        docs = docs.filter(d => d.id !== data.id);
        await setDocs(docs);
        res.setHeader('Content-Type', 'application/json');
        return res.end(JSON.stringify({ success: true, docs }));
    }

    res.statusCode = 405;
    res.end('Method not allowed');
};
