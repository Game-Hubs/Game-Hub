const { API_KEYS, getUserFromCookies, rateLimit } = require('./_helpers');

module.exports = async function handler(req, res) {
    if (rateLimit(req, res)) return;
    const user = getUserFromCookies(req);
    if (!user) {
        res.statusCode = 401;
        res.setHeader('Content-Type', 'application/json');
        return res.end(JSON.stringify({ error: 'Not logged in' }));
    }

    const url = new URL(req.url, `http://${req.headers.host}`);
    const parts = url.pathname.split('/');
    const universeId = parts[parts.length - 1];

    const apiKey = API_KEYS[universeId];
    if (!apiKey) {
        res.statusCode = 400;
        res.setHeader('Content-Type', 'application/json');
        return res.end(JSON.stringify({ error: 'Game not supported' }));
    }

    const datastoreName = 'PlayerData_v1';
    const entryKey = `Player_${user.id}`;

    try {
        const dsUrl = `https://apis.roblox.com/datastores/v1/universes/${universeId}/standard-datastores/datastore/entries/entry?datastoreName=${encodeURIComponent(datastoreName)}&entryKey=${encodeURIComponent(entryKey)}`;
        const dsRes = await fetch(dsUrl, {
            headers: { 'x-api-key': apiKey }
        });

        res.setHeader('Content-Type', 'application/json');

        if (dsRes.status === 404) {
            return res.end(JSON.stringify({ found: false, message: 'No data yet — play the game first!' }));
        }
        if (!dsRes.ok) {
            const text = await dsRes.text();
            console.error('DataStore API error:', dsRes.status, text);
            res.statusCode = dsRes.status;
            return res.end(JSON.stringify({ error: 'Failed to fetch data' }));
        }

        const data = await dsRes.json();
        // Spread player-stored fields first, then OVERRIDE the envelope so
        // attacker-stored values can't masquerade as server status.
        return res.end(JSON.stringify({ ...data, found: true, message: undefined }));
    } catch (err) {
        console.error('DataStore fetch error:', err);
        res.statusCode = 500;
        res.setHeader('Content-Type', 'application/json');
        return res.end(JSON.stringify({ error: 'Server error' }));
    }
};
