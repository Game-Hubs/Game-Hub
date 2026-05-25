const { getUserFromCookies, rateLimit, ADMIN_IDS, parseBody } = require('./_helpers');

async function readBody(req, res) {
    try { return await parseBody(req, 102400); }
    catch (e) {
        res.statusCode = e.message === 'Payload too large' ? 413 : 400;
        res.setHeader('Content-Type', 'application/json');
        res.end(JSON.stringify({ error: e.message }));
        return null;
    }
}
const { createClient } = require('redis');

const IDEAS_KEY = 'gamehub_ideas';
const MAX_IDEAS = 100;

let redisClient = null;

async function getRedis() {
    if (redisClient && redisClient.isOpen) return redisClient;
    const url = process.env.STORAGE_URL || process.env.KV_URL || process.env.REDIS_URL;
    if (!url) return null;
    redisClient = createClient({ url });
    await redisClient.connect();
    return redisClient;
}

async function getIdeas() {
    const redis = await getRedis();
    if (!redis) return [];
    const data = await redis.get(IDEAS_KEY);
    return data ? JSON.parse(data) : [];
}

async function setIdeas(ideas) {
    const redis = await getRedis();
    if (!redis) return;
    await redis.set(IDEAS_KEY, JSON.stringify(ideas));
}

function getVisitorId(req) {
    const ip = req.headers['x-forwarded-for'] || req.headers['x-real-ip'] || 'unknown';
    return 'visitor_' + Buffer.from(ip).toString('base64').slice(0, 12);
}

module.exports = async function handler(req, res) {
    if (rateLimit(req, res)) return;

    const url = new URL(req.url, `http://${req.headers.host}`);
    const action = url.searchParams.get('action');

    // GET — anyone can read
    if (req.method === 'GET') {
        const ideas = await getIdeas();
        res.setHeader('Content-Type', 'application/json');
        return res.end(JSON.stringify(ideas));
    }

    const user = getUserFromCookies(req);
    const visitorId = user ? String(user.id) : getVisitorId(req);

    if (req.method === 'POST') {
        const data = await readBody(req, res);
        if (data === null) return;
        let ideas = await getIdeas();

        // Submit — requires login
        if (action === 'submit') {
            if (!user) {
                res.statusCode = 401;
                res.setHeader('Content-Type', 'application/json');
                return res.end(JSON.stringify({ error: 'Login required to submit ideas' }));
            }
            const title = String(data.title || '').trim().slice(0, 80);
            const description = String(data.description || '').trim().slice(0, 500);
            const authorName = user.displayName || user.name || 'Unknown';
            const type = data.type === 'suggestion' ? 'suggestion' : 'game-idea';
            const game = String(data.game || '').slice(0, 50);

            if (!title) {
                res.statusCode = 400;
                res.setHeader('Content-Type', 'application/json');
                return res.end(JSON.stringify({ error: 'Title is required' }));
            }

            // Max 10 per visitor
            if (ideas.filter(i => i.authorId === visitorId).length >= 10) {
                res.statusCode = 400;
                res.setHeader('Content-Type', 'application/json');
                return res.end(JSON.stringify({ error: 'Max 10 ideas reached' }));
            }

            if (ideas.length >= MAX_IDEAS) {
                ideas.sort((a, b) => a.votes - b.votes);
                ideas.shift();
            }

            ideas.push({
                id: Date.now().toString(),
                title, description, type,
                game: type === 'suggestion' ? game : '',
                authorId: visitorId,
                authorName,
                votes: 0, votedBy: [],
                createdAt: Date.now(),
                status: 'open',
            });

            await setIdeas(ideas);
            res.setHeader('Content-Type', 'application/json');
            return res.end(JSON.stringify({ success: true, id: data.id }));
        }

        // Vote
        if (action === 'vote') {
            const idea = ideas.find(i => i.id === data.id);
            if (!idea) {
                res.statusCode = 404;
                res.setHeader('Content-Type', 'application/json');
                return res.end(JSON.stringify({ error: 'Not found' }));
            }

            if (!idea.votedBy) idea.votedBy = [];
            if (!idea.downvotedBy) idea.downvotedBy = [];
            const dir = data.direction || 'up';

            if (dir === 'up') {
                // Remove downvote if exists
                idea.downvotedBy = idea.downvotedBy.filter(id => id !== visitorId);
                // Toggle upvote
                if (idea.votedBy.includes(visitorId)) {
                    idea.votedBy = idea.votedBy.filter(id => id !== visitorId);
                } else {
                    idea.votedBy.push(visitorId);
                }
            } else {
                // Remove upvote if exists
                idea.votedBy = idea.votedBy.filter(id => id !== visitorId);
                // Toggle downvote
                if (idea.downvotedBy.includes(visitorId)) {
                    idea.downvotedBy = idea.downvotedBy.filter(id => id !== visitorId);
                } else {
                    idea.downvotedBy.push(visitorId);
                }
            }

            idea.votes = idea.votedBy.length - idea.downvotedBy.length;

            await setIdeas(ideas);
            res.setHeader('Content-Type', 'application/json');
            return res.end(JSON.stringify({ success: true, votes: idea.votes }));
        }

        // Admin: set status
        if (action === 'status' && user && ADMIN_IDS.includes(String(user.id))) {
            const idea = ideas.find(i => i.id === data.id);
            if (idea) {
                const validStatuses = ['open', 'planned', 'in-progress', 'done', 'declined'];
                idea.status = validStatuses.includes(data.status) ? data.status : 'open';
                await setIdeas(ideas);
            }
            res.setHeader('Content-Type', 'application/json');
            return res.end(JSON.stringify({ success: true }));
        }

        // Admin: toggle pin
        if (action === 'pin' && user && ADMIN_IDS.includes(String(user.id))) {
            const idea = ideas.find(i => i.id === data.id);
            if (idea) {
                idea.pinned = !idea.pinned;
                await setIdeas(ideas);
            }
            res.setHeader('Content-Type', 'application/json');
            return res.end(JSON.stringify({ success: true, pinned: idea ? idea.pinned : false }));
        }

        res.statusCode = 400;
        res.setHeader('Content-Type', 'application/json');
        return res.end(JSON.stringify({ error: 'Unknown action' }));
    }

    // DELETE — admin or author
    if (req.method === 'DELETE') {
        const data = await readBody(req, res);
        if (data === null) return;
        let ideas = await getIdeas();

        const isAdm = user && ADMIN_IDS.includes(String(user.id));
        const idea = ideas.find(i => i.id === data.id);
        if (idea && (isAdm || idea.authorId === visitorId)) {
            ideas = ideas.filter(i => i.id !== data.id);
            await setIdeas(ideas);
            res.setHeader('Content-Type', 'application/json');
            return res.end(JSON.stringify({ success: true }));
        }
        res.statusCode = 403;
        res.setHeader('Content-Type', 'application/json');
        return res.end(JSON.stringify({ error: 'Not authorized' }));
    }

    res.statusCode = 405;
    res.end('Method not allowed');
};
