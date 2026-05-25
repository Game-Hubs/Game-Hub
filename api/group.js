// Consolidated Roblox group proxy.
// /api/group-info             → { memberCount }
// /api/group-rank/:userId     → { inGroup, role?, rank? }
const { GROUP_ID, rateLimit } = require('./_helpers');

function send(res, status, body) {
    res.statusCode = status;
    res.setHeader('Content-Type', 'application/json');
    res.end(JSON.stringify(body));
}

async function groupInfo(res) {
    try {
        const r = await fetch(`https://groups.roblox.com/v1/groups/${GROUP_ID}`);
        if (!r.ok) return send(res, r.status, { error: 'Roblox API error' });
        const data = await r.json();
        return send(res, 200, { memberCount: data.memberCount });
    } catch (err) {
        console.error('Group info error:', err);
        return send(res, 500, { error: 'Failed to fetch group info' });
    }
}

async function groupRank(res, userId) {
    try {
        const r = await fetch(`https://groups.roblox.com/v2/users/${userId}/groups/roles`);
        if (!r.ok) return send(res, r.status, { error: 'Roblox API error' });
        const data = await r.json();
        const m = data.data?.find(e => String(e.group.id) === GROUP_ID);
        if (m) return send(res, 200, { inGroup: true, role: m.role.name, rank: m.role.rank });
        return send(res, 200, { inGroup: false });
    } catch (err) {
        console.error('Group rank error:', err);
        return send(res, 500, { error: 'Failed to fetch group rank' });
    }
}

module.exports = async function handler(req, res) {
    if (rateLimit(req, res)) return;

    const matched = req.headers['x-matched-path'] || '';
    const url = new URL(req.url, `http://${req.headers.host}`);
    const path = matched || url.pathname;

    if (path.includes('/api/group-info')) return groupInfo(res);

    if (path.includes('/api/group-rank')) {
        const parts = url.pathname.split('/');
        const userId = parts[parts.length - 1];
        if (!/^\d+$/.test(userId)) return send(res, 400, { error: 'Invalid userId' });
        return groupRank(res, userId);
    }

    return send(res, 404, { error: 'Not found' });
};
