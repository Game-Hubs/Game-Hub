const { getUserFromCookies, rateLimit, ADMIN_IDS, GROUP_ID } = require('./_helpers');
const { createClient } = require('redis');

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
    let body = '';
    await new Promise(r => { req.on('data', c => body += c); req.on('end', r); });
    return JSON.parse(body);
}

// === Achievement Definitions ===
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

// === Route Handler ===
function getRoute(req) {
    // Use x-matched-path header set by Vercel rewrites, or fall back to URL
    const matched = req.headers['x-matched-path'] || '';
    const url = new URL(req.url, `http://${req.headers.host}`);
    const route = url.searchParams.get('route');
    if (route) return route;
    if (matched.includes('/api/profile') || matched.includes('/api/profiles')) return 'profiles';
    if (matched.includes('/api/leaderboard')) return 'leaderboards';
    if (matched.includes('/api/comment')) return 'comments';
    if (matched.includes('/api/achievement')) return 'achievements';
    if (matched.includes('/api/shared-scripts')) return 'shared-scripts';
    if (matched.includes('/api/qa')) return 'qa';
    if (matched.includes('/api/portfolio')) return 'portfolios';
    if (matched.includes('/api/mentor')) return 'mentors';
    if (matched.includes('/api/showcase')) return 'showcase';
    if (matched.includes('/api/group-info')) return 'group-info';
    if (matched.includes('/api/group-rank')) return 'group-rank';
    const path = url.pathname;
    if (path.includes('/api/profile')) return 'profiles';
    if (path.includes('/api/leaderboard')) return 'leaderboards';
    if (path.includes('/api/comment')) return 'comments';
    if (path.includes('/api/achievement')) return 'achievements';
    if (path.includes('/api/shared-scripts')) return 'shared-scripts';
    if (path.includes('/api/qa')) return 'qa';
    if (path.includes('/api/portfolio')) return 'portfolios';
    if (path.includes('/api/mentor')) return 'mentors';
    if (path.includes('/api/showcase')) return 'showcase';
    if (path.includes('/api/group-info')) return 'group-info';
    if (path.includes('/api/group-rank')) return 'group-rank';
    return null;
}

module.exports = async function handler(req, res) {
    if (rateLimit(req, res)) return;

    const url = new URL(req.url, `http://${req.headers.host}`);
    const route = getRoute(req);

    if (route === 'profiles') return handleProfiles(req, res, url);
    if (route === 'leaderboards') return handleLeaderboards(req, res, url);
    if (route === 'comments') return handleComments(req, res, url);
    if (route === 'achievements') return handleAchievements(req, res, url);
    if (route === 'shared-scripts') return handleSharedScripts(req, res, url);
    if (route === 'qa') return handleQA(req, res, url);
    if (route === 'portfolios') return handlePortfolios(req, res, url);
    if (route === 'mentors') return handleMentors(req, res, url);
    if (route === 'showcase') return handleShowcase(req, res, url);
    if (route === 'group-info') return handleGroupInfo(req, res);
    if (route === 'group-rank') return handleGroupRank(req, res, url);

    respond(res, 400, { error: 'Unknown route' });
};

// === Roblox group proxy ===
async function handleGroupInfo(req, res) {
    try {
        const r = await fetch(`https://groups.roblox.com/v1/groups/${GROUP_ID}`);
        if (!r.ok) return respond(res, r.status, { error: 'Roblox API error' });
        const data = await r.json();
        return respond(res, 200, { memberCount: data.memberCount });
    } catch (err) {
        console.error('Group info error:', err);
        return respond(res, 500, { error: 'Failed to fetch group info' });
    }
}

async function handleGroupRank(req, res, url) {
    const userId = url.searchParams.get('userId');
    if (!userId || !/^\d+$/.test(userId)) return respond(res, 400, { error: 'Invalid userId' });
    try {
        const r = await fetch(`https://groups.roblox.com/v2/users/${userId}/groups/roles`);
        if (!r.ok) return respond(res, r.status, { error: 'Roblox API error' });
        const data = await r.json();
        const m = data.data?.find(e => String(e.group.id) === GROUP_ID);
        if (m) return respond(res, 200, { inGroup: true, role: m.role.name, rank: m.role.rank });
        return respond(res, 200, { inGroup: false });
    } catch (err) {
        console.error('Group rank error:', err);
        return respond(res, 500, { error: 'Failed to fetch group rank' });
    }
}

// === Profiles ===
async function handleProfiles(req, res, url) {
    const userId = url.searchParams.get('userId');

    if (req.method === 'GET') {
        const profiles = await getJSON('gamehub_profiles') || {};
        if (userId) {
            const profile = profiles[userId];
            return respond(res, 200, profile ? { found: true, ...profile } : { found: false });
        }
        return respond(res, 200, { found: false });
    }

    if (req.method === 'POST') {
        const user = getUserFromCookies(req);
        if (!user) return respond(res, 401, { error: 'Not logged in' });
        const data = await parseBody(req);
        const profiles = await getJSON('gamehub_profiles') || {};
        const existing = profiles[user.id] || {};
        profiles[user.id] = {
            ...existing, userId: user.id, username: user.name,
            displayName: user.displayName, picture: user.picture,
            bio: String(data.bio || existing.bio || '').slice(0, 300),
            favoriteGame: String(data.favoriteGame || existing.favoriteGame || '').slice(0, 50),
            updatedAt: Date.now(), createdAt: existing.createdAt || Date.now()
        };
        await setJSON('gamehub_profiles', profiles);
        return respond(res, 200, { success: true, profile: profiles[user.id] });
    }

    respond(res, 405, { error: 'Method not allowed' });
}

// === Leaderboards ===
async function handleLeaderboards(req, res, url) {
    const gameId = url.searchParams.get('gameId');

    if (req.method === 'GET') {
        if (!gameId) return respond(res, 200, []);
        const board = await getJSON('gamehub_lb_' + gameId) || [];
        return respond(res, 200, board.slice(0, 50));
    }

    if (req.method === 'POST') {
        const user = getUserFromCookies(req);
        if (!user) return respond(res, 401, { error: 'Not logged in' });
        const data = await parseBody(req);
        if (!data.gameId || typeof data.score !== 'number') return respond(res, 400, { error: 'gameId and score required' });
        const board = await getJSON('gamehub_lb_' + data.gameId) || [];
        const existing = board.find(e => e.userId === String(user.id));
        if (existing) {
            if (data.score > existing.score) { existing.score = data.score; existing.date = Date.now(); }
        } else {
            board.push({ userId: String(user.id), userName: user.displayName || user.name, score: data.score, date: Date.now() });
        }
        board.sort((a, b) => b.score - a.score);
        if (board.length > 100) board.length = 100;
        await setJSON('gamehub_lb_' + data.gameId, board);
        return respond(res, 200, { success: true });
    }

    respond(res, 405, { error: 'Method not allowed' });
}

// === Comments ===
async function handleComments(req, res, url) {
    const target = url.searchParams.get('target');

    if (req.method === 'GET') {
        if (!target) return respond(res, 200, []);
        const comments = await getJSON('gamehub_comments_' + target) || [];
        return respond(res, 200, comments);
    }

    const user = getUserFromCookies(req);
    if (!user) return respond(res, 401, { error: 'Not logged in' });
    const data = await parseBody(req);

    if (req.method === 'POST') {
        if (!data.target || !data.text) return respond(res, 400, { error: 'target and text required' });
        const comments = await getJSON('gamehub_comments_' + data.target) || [];
        const comment = {
            id: Date.now().toString(), userId: String(user.id),
            userName: user.displayName || user.name, userPicture: user.picture,
            text: String(data.text).slice(0, 1000), createdAt: Date.now()
        };
        comments.push(comment);
        await setJSON('gamehub_comments_' + data.target, comments);
        return respond(res, 200, { success: true, comment });
    }

    if (req.method === 'DELETE') {
        if (!data.target || !data.commentId) return respond(res, 400, { error: 'target and commentId required' });
        const comments = await getJSON('gamehub_comments_' + data.target) || [];
        const comment = comments.find(c => c.id === data.commentId);
        if (!comment) return respond(res, 404, { error: 'Not found' });
        if (comment.userId !== String(user.id) && !ADMIN_IDS.includes(String(user.id))) return respond(res, 403, { error: 'Not authorized' });
        await setJSON('gamehub_comments_' + data.target, comments.filter(c => c.id !== data.commentId));
        return respond(res, 200, { success: true });
    }

    respond(res, 405, { error: 'Method not allowed' });
}

// Server-side achievement verification.
// Counts data the user has actually produced — never trusts the client.
async function verifyAchievement(id, userId) {
    const uid = String(userId);
    if (id === 'first_idea' || id === 'five_ideas') {
        const ideas = await getJSON('gamehub_ideas') || [];
        const mine = ideas.filter(i => String(i.userId) === uid).length;
        return id === 'first_idea' ? mine >= 1 : mine >= 5;
    }
    if (id === 'profile_setup') {
        const profiles = await getJSON('gamehub_profiles') || {};
        const p = profiles[uid];
        return !!(p && (p.bio || p.about || p.skills?.length));
    }
    if (id === 'high_scorer') {
        // Scan a few common leaderboard keys; if user is on any, allow.
        // Adjust gameIds when more games are added.
        for (const gid of ['drone-wars', 'maze-runner']) {
            const board = await getJSON('gamehub_lb_' + gid) || [];
            if (board.some(e => String(e.userId) === uid)) return true;
        }
        return false;
    }
    // For comment counts, vote, gameplay, tool usage — we don't have an
    // authoritative server-side counter yet. Refuse rather than trust the client.
    // Add proper triggers in handleComments / handleLeaderboards before re-enabling.
    return false;
}

// === Achievements ===
async function handleAchievements(req, res, url) {
    const user = getUserFromCookies(req);

    if (req.method === 'GET') {
        const earned = user ? (await getJSON('gamehub_ach_' + user.id) || []) : [];
        return respond(res, 200, { defs: ACHIEVEMENT_DEFS, earned });
    }

    if (req.method === 'POST') {
        if (!user) return respond(res, 401, { error: 'Not logged in' });
        const data = await parseBody(req);
        const def = ACHIEVEMENT_DEFS.find(a => a.id === data.achievementId);
        if (!def) return respond(res, 400, { error: 'Invalid achievement' });
        const userId = String(user.id);

        // Server-side verification: actually check the user earned this.
        const verified = await verifyAchievement(data.achievementId, userId);
        if (!verified) return respond(res, 403, { error: 'Not eligible for this achievement' });

        const earned = await getJSON('gamehub_ach_' + userId) || [];
        if (!earned.includes(data.achievementId)) {
            earned.push(data.achievementId);
            await setJSON('gamehub_ach_' + userId, earned);
            const notifs = await getJSON('gamehub_notif_' + userId) || [];
            notifs.push({ id: Date.now().toString() + '_a', type: 'achievement', message: `Achievement unlocked: ${def.icon} ${def.name}`, read: false, createdAt: Date.now() });
            await setJSON('gamehub_notif_' + userId, notifs.slice(-100));
        }
        return respond(res, 200, { success: true, earned });
    }

    respond(res, 405, { error: 'Method not allowed' });
}

// === Shared Scripts (Community Code Sharing) ===
async function handleSharedScripts(req, res, url) {
    if (req.method === 'GET') {
        const scripts = await getJSON('gamehub_shared_scripts') || [];
        return respond(res, 200, scripts);
    }

    const user = getUserFromCookies(req);
    if (!user) return respond(res, 401, { error: 'Not logged in' });
    const data = await parseBody(req);

    if (req.method === 'POST') {
        const action = url.searchParams.get('action');
        if (action === 'vote') {
            const scripts = await getJSON('gamehub_shared_scripts') || [];
            const script = scripts.find(s => s.id === data.id);
            if (!script) return respond(res, 404, { error: 'Not found' });
            if (!script.votedBy) script.votedBy = [];
            const userId = String(user.id);
            if (script.votedBy.includes(userId)) {
                script.votedBy = script.votedBy.filter(id => id !== userId);
            } else {
                script.votedBy.push(userId);
            }
            script.votes = script.votedBy.length;
            await setJSON('gamehub_shared_scripts', scripts);
            return respond(res, 200, { success: true, votes: script.votes });
        }
        const title = String(data.title || '').trim().slice(0, 100);
        const description = String(data.description || '').trim().slice(0, 500);
        const code = String(data.code || '').trim().slice(0, 10000);
        const category = String(data.category || 'general').slice(0, 30);
        if (!title || !code) return respond(res, 400, { error: 'Title and code required' });
        const scripts = await getJSON('gamehub_shared_scripts') || [];
        if (scripts.filter(s => s.authorId === String(user.id)).length >= 20) {
            return respond(res, 400, { error: 'Max 20 scripts per user' });
        }
        scripts.push({
            id: Date.now().toString(), title, description, code, category,
            authorId: String(user.id), authorName: user.displayName || user.name,
            votes: 0, votedBy: [], createdAt: Date.now()
        });
        await setJSON('gamehub_shared_scripts', scripts);
        return respond(res, 200, { success: true });
    }

    if (req.method === 'DELETE') {
        const scripts = await getJSON('gamehub_shared_scripts') || [];
        const script = scripts.find(s => s.id === data.id);
        if (!script) return respond(res, 404, { error: 'Not found' });
        if (script.authorId !== String(user.id) && !ADMIN_IDS.includes(String(user.id))) return respond(res, 403, { error: 'Not authorized' });
        await setJSON('gamehub_shared_scripts', scripts.filter(s => s.id !== data.id));
        return respond(res, 200, { success: true });
    }

    respond(res, 405, { error: 'Method not allowed' });
}

// === Q&A Help Board ===
async function handleQA(req, res, url) {
    if (req.method === 'GET') {
        const questions = await getJSON('gamehub_qa') || [];
        return respond(res, 200, questions);
    }

    const user = getUserFromCookies(req);
    if (!user) return respond(res, 401, { error: 'Not logged in' });
    const data = await parseBody(req);
    const action = url.searchParams.get('action');

    if (req.method === 'POST') {
        const questions = await getJSON('gamehub_qa') || [];
        if (action === 'ask') {
            const title = String(data.title || '').trim().slice(0, 150);
            const body = String(data.body || '').trim().slice(0, 3000);
            const tags = (data.tags || []).slice(0, 5).map(t => String(t).slice(0, 30));
            if (!title) return respond(res, 400, { error: 'Title required' });
            if (questions.filter(q => q.authorId === String(user.id)).length >= 20) {
                return respond(res, 400, { error: 'Max 20 questions per user' });
            }
            const channel = String(data.channel || 'general').slice(0, 20);
            questions.push({
                id: Date.now().toString(), title, body, tags, channel,
                authorId: String(user.id), authorName: user.displayName || user.name,
                answers: [], solved: false, solvedAnswerId: null,
                votes: 0, votedBy: [], createdAt: Date.now()
            });
            await setJSON('gamehub_qa', questions);
            return respond(res, 200, { success: true });
        }
        if (action === 'answer') {
            const question = questions.find(q => q.id === data.questionId);
            if (!question) return respond(res, 404, { error: 'Question not found' });
            const text = String(data.text || '').trim().slice(0, 3000);
            if (!text) return respond(res, 400, { error: 'Answer text required' });
            question.answers.push({
                id: Date.now().toString(), text,
                authorId: String(user.id), authorName: user.displayName || user.name,
                votes: 0, votedBy: [], createdAt: Date.now()
            });
            await setJSON('gamehub_qa', questions);
            return respond(res, 200, { success: true });
        }
        if (action === 'vote') {
            const question = questions.find(q => q.id === data.questionId);
            if (!question) return respond(res, 404, { error: 'Not found' });
            const userId = String(user.id);
            if (data.answerId) {
                const answer = question.answers.find(a => a.id === data.answerId);
                if (answer) {
                    if (!answer.votedBy) answer.votedBy = [];
                    if (answer.votedBy.includes(userId)) answer.votedBy = answer.votedBy.filter(id => id !== userId);
                    else answer.votedBy.push(userId);
                    answer.votes = answer.votedBy.length;
                }
            } else {
                if (!question.votedBy) question.votedBy = [];
                if (question.votedBy.includes(userId)) question.votedBy = question.votedBy.filter(id => id !== userId);
                else question.votedBy.push(userId);
                question.votes = question.votedBy.length;
            }
            await setJSON('gamehub_qa', questions);
            return respond(res, 200, { success: true });
        }
        if (action === 'solve') {
            const question = questions.find(q => q.id === data.questionId);
            if (!question) return respond(res, 404, { error: 'Not found' });
            if (question.authorId !== String(user.id) && !ADMIN_IDS.includes(String(user.id))) {
                return respond(res, 403, { error: 'Only the author can mark as solved' });
            }
            question.solved = true;
            question.solvedAnswerId = data.answerId || null;
            await setJSON('gamehub_qa', questions);
            return respond(res, 200, { success: true });
        }
        return respond(res, 400, { error: 'Unknown action' });
    }

    if (req.method === 'DELETE') {
        const questions = await getJSON('gamehub_qa') || [];
        const question = questions.find(q => q.id === data.id);
        if (!question) return respond(res, 404, { error: 'Not found' });
        if (question.authorId !== String(user.id) && !ADMIN_IDS.includes(String(user.id))) return respond(res, 403, { error: 'Not authorized' });
        await setJSON('gamehub_qa', questions.filter(q => q.id !== data.id));
        return respond(res, 200, { success: true });
    }

    respond(res, 405, { error: 'Method not allowed' });
}

// === Portfolios ===
async function handlePortfolios(req, res, url) {
    const userId = url.searchParams.get('userId');
    if (req.method === 'GET') {
        if (userId) {
            const p = await getJSON('gamehub_portfolio_' + userId);
            return respond(res, 200, p || { found: false });
        }
        const all = await getJSON('gamehub_portfolio_list') || [];
        return respond(res, 200, all);
    }
    const user = getUserFromCookies(req);
    if (!user) return respond(res, 401, { error: 'Not logged in' });
    if (req.method === 'POST') {
        const data = await parseBody(req);
        const uid = String(user.id);
        const portfolio = {
            userId: uid, username: user.name, displayName: user.displayName, picture: user.picture,
            bio: String(data.bio || '').slice(0, 500), skills: (data.skills || []).slice(0, 10).map(s => String(s).slice(0, 30)),
            games: (data.games || []).slice(0, 10).map(g => ({ title: String(g.title || '').slice(0, 60), link: String(g.link || '').slice(0, 200), desc: String(g.desc || '').slice(0, 150) })),
            socials: { discord: String((data.socials || {}).discord || '').slice(0, 50), devforum: String((data.socials || {}).devforum || '').slice(0, 100) },
            updatedAt: Date.now()
        };
        await setJSON('gamehub_portfolio_' + uid, { found: true, ...portfolio });
        const list = await getJSON('gamehub_portfolio_list') || [];
        const idx = list.findIndex(p => p.userId === uid);
        const summary = { userId: uid, displayName: user.displayName, picture: user.picture, bio: portfolio.bio.slice(0, 100), skills: portfolio.skills.slice(0, 3) };
        if (idx >= 0) list[idx] = summary; else list.push(summary);
        await setJSON('gamehub_portfolio_list', list);
        return respond(res, 200, { success: true });
    }
    respond(res, 405, { error: 'Method not allowed' });
}

// === Mentors ===
async function handleMentors(req, res, url) {
    if (req.method === 'GET') {
        const mentors = await getJSON('gamehub_mentors') || [];
        return respond(res, 200, mentors);
    }
    const user = getUserFromCookies(req);
    if (!user) return respond(res, 401, { error: 'Not logged in' });
    const data = await parseBody(req);
    const action = url.searchParams.get('action');
    if (req.method === 'POST') {
        const mentors = await getJSON('gamehub_mentors') || [];
        if (action === 'register') {
            const uid = String(user.id);
            if (mentors.find(m => m.userId === uid)) return respond(res, 400, { error: 'Already registered' });
            mentors.push({
                userId: uid, displayName: user.displayName, picture: user.picture,
                specialties: (data.specialties || []).slice(0, 5).map(s => String(s).slice(0, 30)),
                bio: String(data.bio || '').slice(0, 300), available: true, createdAt: Date.now()
            });
            await setJSON('gamehub_mentors', mentors);
            return respond(res, 200, { success: true });
        }
        if (action === 'toggle') {
            const m = mentors.find(m => m.userId === String(user.id));
            if (m) { m.available = !m.available; await setJSON('gamehub_mentors', mentors); }
            return respond(res, 200, { success: true });
        }
        if (action === 'remove') {
            await setJSON('gamehub_mentors', mentors.filter(m => m.userId !== String(user.id)));
            return respond(res, 200, { success: true });
        }
        return respond(res, 400, { error: 'Unknown action' });
    }
    respond(res, 405, { error: 'Method not allowed' });
}

// === Badge Showcase (public achievements leaderboard) ===
async function handleShowcase(req, res, url) {
    if (req.method !== 'GET') return respond(res, 405, { error: 'Method not allowed' });
    const showcase = await getJSON('gamehub_showcase') || [];
    return respond(res, 200, { defs: ACHIEVEMENT_DEFS, users: showcase });
}
