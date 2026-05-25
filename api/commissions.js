const { getUserFromCookies, rateLimit, ADMIN_IDS, parseBody } = require('./_helpers');
const { createClient } = require('redis');

const COMMISSIONS_KEY = 'gamehub_commissions';
const MAX_COMMISSIONS = 200;

let redisClient = null;

async function getRedis() {
    if (redisClient && redisClient.isOpen) return redisClient;
    const url = process.env.STORAGE_URL || process.env.KV_URL || process.env.REDIS_URL;
    if (!url) return null;
    redisClient = createClient({ url });
    await redisClient.connect();
    return redisClient;
}

async function getCommissions() {
    const redis = await getRedis();
    if (!redis) return [];
    const data = await redis.get(COMMISSIONS_KEY);
    return data ? JSON.parse(data) : [];
}

async function setCommissions(commissions) {
    const redis = await getRedis();
    if (!redis) return;
    await redis.set(COMMISSIONS_KEY, JSON.stringify(commissions));
}

module.exports = async function handler(req, res) {
    if (rateLimit(req, res)) return;

    const url = new URL(req.url, `http://${req.headers.host}`);
    const action = url.searchParams.get('action');

    // GET — anyone can read
    if (req.method === 'GET') {
        const commissions = await getCommissions();
        res.setHeader('Content-Type', 'application/json');
        return res.end(JSON.stringify(commissions));
    }

    const user = getUserFromCookies(req);
    if (!user) {
        res.statusCode = 401;
        res.setHeader('Content-Type', 'application/json');
        return res.end(JSON.stringify({ error: 'Not logged in' }));
    }
    const userId = String(user.id);

    if (req.method === 'POST') {
        let data;
        try { data = await parseBody(req); } catch (e) {
            res.statusCode = e.message === 'Payload too large' ? 413 : 400;
            res.setHeader('Content-Type', 'application/json');
            return res.end(JSON.stringify({ error: e.message }));
        }
        let commissions = await getCommissions();

        if (action === 'submit') {
            const title = String(data.title || '').trim().slice(0, 100);
            const description = String(data.description || '').trim().slice(0, 1000);
            if (!title) {
                res.statusCode = 400;
                res.setHeader('Content-Type', 'application/json');
                return res.end(JSON.stringify({ error: 'Title required' }));
            }
            if (!description) {
                res.statusCode = 400;
                res.setHeader('Content-Type', 'application/json');
                return res.end(JSON.stringify({ error: 'Description required' }));
            }
            if (commissions.filter(c => c.authorId === userId).length >= 20) {
                res.statusCode = 400;
                res.setHeader('Content-Type', 'application/json');
                return res.end(JSON.stringify({ error: 'Max 20 commissions' }));
            }
            if (commissions.length >= MAX_COMMISSIONS) {
                // Remove oldest closed commissions first
                const closedIdx = commissions.findIndex(c => c.status === 'closed' || c.status === 'completed');
                if (closedIdx >= 0) commissions.splice(closedIdx, 1);
                else commissions.shift();
            }

            const validCategories = ['building', 'scripting', 'ui-design', 'modeling', 'animation', 'vfx', 'other'];
            const category = validCategories.includes(data.category) ? data.category : 'other';
            const budget = Math.max(0, Math.min(10000000, parseInt(data.budget) || 0));
            const validPayTypes = ['fixed', 'negotiable', 'percentage'];
            const payType = validPayTypes.includes(data.payType) ? data.payType : 'fixed';

            commissions.push({
                id: Date.now().toString(), title, description, category, budget, payType,
                authorId: userId, authorName: user.displayName || user.name || 'Unknown',
                applicants: [], status: 'open', createdAt: Date.now()
            });

            await setCommissions(commissions);
            res.setHeader('Content-Type', 'application/json');
            return res.end(JSON.stringify({ success: true }));
        }

        if (action === 'apply') {
            const comm = commissions.find(c => c.id === data.id);
            if (!comm) {
                res.statusCode = 404;
                res.setHeader('Content-Type', 'application/json');
                return res.end(JSON.stringify({ error: 'Not found' }));
            }
            if (comm.authorId === userId) {
                res.statusCode = 400;
                res.setHeader('Content-Type', 'application/json');
                return res.end(JSON.stringify({ error: 'Cannot apply to your own commission' }));
            }
            if (comm.status !== 'open') {
                res.statusCode = 400;
                res.setHeader('Content-Type', 'application/json');
                return res.end(JSON.stringify({ error: 'Commission is not open' }));
            }
            if (!comm.applicants) comm.applicants = [];
            if (comm.applicants.some(a => a.userId === userId)) {
                res.statusCode = 400;
                res.setHeader('Content-Type', 'application/json');
                return res.end(JSON.stringify({ error: 'Already applied' }));
            }
            comm.applicants.push({
                userId, userName: user.displayName || user.name || 'Unknown',
                message: String(data.message || '').trim().slice(0, 200),
                appliedAt: Date.now()
            });

            await setCommissions(commissions);
            res.setHeader('Content-Type', 'application/json');
            return res.end(JSON.stringify({ success: true }));
        }

        if (action === 'status') {
            const comm = commissions.find(c => c.id === data.id);
            if (!comm) {
                res.statusCode = 404;
                res.setHeader('Content-Type', 'application/json');
                return res.end(JSON.stringify({ error: 'Not found' }));
            }
            const isAdm = ADMIN_IDS.includes(userId);
            if (comm.authorId !== userId && !isAdm) {
                res.statusCode = 403;
                res.setHeader('Content-Type', 'application/json');
                return res.end(JSON.stringify({ error: 'Not authorized' }));
            }
            const validStatuses = ['open', 'in-progress', 'completed', 'closed'];
            comm.status = validStatuses.includes(data.status) ? data.status : 'open';

            await setCommissions(commissions);
            res.setHeader('Content-Type', 'application/json');
            return res.end(JSON.stringify({ success: true }));
        }

        res.statusCode = 400;
        res.setHeader('Content-Type', 'application/json');
        return res.end(JSON.stringify({ error: 'Unknown action' }));
    }

    if (req.method === 'DELETE') {
        let data;
        try { data = await parseBody(req); } catch (e) {
            res.statusCode = 400;
            res.setHeader('Content-Type', 'application/json');
            return res.end(JSON.stringify({ error: e.message }));
        }
        let commissions = await getCommissions();

        const isAdm = ADMIN_IDS.includes(userId);
        const comm = commissions.find(c => c.id === data.id);
        if (!comm) {
            res.statusCode = 404;
            res.setHeader('Content-Type', 'application/json');
            return res.end(JSON.stringify({ error: 'Not found' }));
        }
        if (comm.authorId !== userId && !isAdm) {
            res.statusCode = 403;
            res.setHeader('Content-Type', 'application/json');
            return res.end(JSON.stringify({ error: 'Not authorized' }));
        }
        commissions = commissions.filter(c => c.id !== data.id);
        await setCommissions(commissions);
        res.setHeader('Content-Type', 'application/json');
        return res.end(JSON.stringify({ success: true }));
    }

    res.statusCode = 405;
    res.end('Method not allowed');
};
